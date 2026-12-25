import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  LineSegments,
  MathUtils,
  Points,
  ShaderMaterial,
  Vector3,
  Vector2,
  Vector4,
} from "three";

import {
  IMPACT_FATES,
  IMPACT_MATERIALS,
  DEEP_IMPACT_LAYER_COLORS,
  LAYERED_IMPACT_MATERIALS,
  impactMaterialIsCrust,
  impactMaterialIsIron,
  impactMaterialOrigin,
  interpolateMercuryImpactPositions,
  interpolateReassemblyPositions,
  mercuryImpactProgressAt,
  mercuryImpactReplayHours,
  reassemblyInterval,
  type ImpactParticleDisplay,
  type ImpactParticleFocus,
  type MercuryImpactRun,
} from "../../features/solar/mercuryImpactPhysics";
import {
  createImpactCaptureTrailMaterial,
  createImpactDebrisMaterial,
  createImpactDustMaterial,
} from "./mercuryImpactDebrisMaterials";
import { IMPACT_CAPTURE_SITES } from "./mercuryImpactMaterials";

const CAPTURE_TRAIL_LIMIT = 48;

function visualBody() {
  return {
    center: new Vector3(),
    contactDirection: new Vector3(),
    radius: 0,
    visibility: 0,
    breakup: 0,
    heat: 0,
    cooling: 0,
    shock: 0,
    tint: new Color(),
    tintStrength: 0,
    assembly: 1,
    deformation: new Vector2(1, 1),
    captureSites: Array.from({ length: IMPACT_CAPTURE_SITES }, () => new Vector4()),
  };
}

function showImpactMaterial(display: ImpactParticleDisplay, material: number) {
  if (display === "iron") return impactMaterialIsIron(material);
  if (display === "crust") return impactMaterialIsCrust(material);
  return true;
}

export class MercuryImpactParticles {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  readonly dust: Points<BufferGeometry, ShaderMaterial>;
  readonly captureTrails = new LineSegments(
    new BufferGeometry(),
    createImpactCaptureTrailMaterial(),
  );
  readonly focus = new Vector3();
  readonly halfExtent = new Vector3();
  readonly surfaces = [visualBody(), visualBody()];
  readonly contactFlash = new Vector3();
  flashEnergy = 0;
  private readonly originRadii = [0, 0];
  private readonly originShape = [new Vector2(1, 1), new Vector2(1, 1)];
  private readonly cores = [new Vector3(), new Vector3()];
  private readonly survivorCores = [new Vector3(), new Vector3()];
  private readonly survivorCoreVelocity = new Vector3();
  private readonly endHeat: Float32Array;
  private readonly heat: BufferAttribute;
  private readonly trailPositions = new BufferAttribute(
    new Float32Array(CAPTURE_TRAIL_LIMIT * 6),
    3,
  ).setUsage(DynamicDrawUsage);
  private readonly trailBrightness = new BufferAttribute(
    new Float32Array(CAPTURE_TRAIL_LIMIT * 2),
    1,
  ).setUsage(DynamicDrawUsage);
  private readonly endPositions: Float32Array;
  private readonly activity: BufferAttribute;
  private readonly positions: Float32Array;
  private readonly color: BufferAttribute;
  private readonly opacity: BufferAttribute;
  private readonly pointScale: BufferAttribute;
  private readonly sortX: Float32Array;
  private readonly sortY: Float32Array;
  private readonly sortZ: Float32Array;
  private display: ImpactParticleDisplay = "surface";
  private follow: ImpactParticleFocus = "all";
  private hours = 0;
  private readonly velocities: Float32Array;

  constructor(private readonly run: MercuryImpactRun, private readonly smoothMotion = false) {
    const n = run.metadata.particleCount;
    this.velocities = new Float32Array(n * 3);
    this.positions = new Float32Array(n * 3);
    this.sortX = new Float32Array(n);
    this.sortY = new Float32Array(n);
    this.sortZ = new Float32Array(n);
    this.endPositions = new Float32Array(n * 3);
    this.endHeat = new Float32Array(n);
    interpolateMercuryImpactPositions(run, 1, this.endPositions, this.endHeat);
    this.color = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage);
    this.opacity = new BufferAttribute(new Float32Array(n), 1).setUsage(DynamicDrawUsage);
    this.pointScale = new BufferAttribute(new Float32Array(n), 1).setUsage(DynamicDrawUsage);
    this.activity = new BufferAttribute(new Float32Array(n), 1).setUsage(DynamicDrawUsage);
    this.heat = new BufferAttribute(new Float32Array(n), 1).setUsage(DynamicDrawUsage);
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new BufferAttribute(this.positions, 3).setUsage(DynamicDrawUsage),
    );
    geometry.setAttribute("particleColor", this.color);
    geometry.setAttribute("particleOpacity", this.opacity);
    geometry.setAttribute("particleScale", this.pointScale);
    geometry.setAttribute("particleActivity", this.activity);
    geometry.setAttribute("particleHeat", this.heat);
    this.points = new Points(geometry, createImpactDebrisMaterial());
    this.points.frustumCulled = false;
    this.dust = new Points(geometry, createImpactDustMaterial());
    this.dust.frustumCulled = false;
    this.dust.renderOrder = 2;
    this.captureTrails.geometry.setAttribute("position", this.trailPositions);
    this.captureTrails.geometry.setAttribute("brightness", this.trailBrightness);
    this.captureTrails.frustumCulled = false;
    this.captureTrails.renderOrder = 3;
    this.setDisplay("surface");
    this.measurePreImpactBodies();
  }

  private measurePreImpactBodies() {
    interpolateMercuryImpactPositions(this.run, 0, this.positions);
    this.fitOriginCenters();
    const radii: number[][] = [[], []];
    this.run.material.forEach((material, i) => {
      const origin = impactMaterialOrigin(material);
      const { x, y, z } = this.surfaces[origin].center;
      radii[origin].push(
        Math.hypot(
          this.positions[i * 3] - x,
          this.positions[i * 3 + 1] - y,
          this.positions[i * 3 + 2] - z,
        ),
      );
    });
    radii.forEach((values, i) => {
      values.sort((a, b) => a - b);
      this.originRadii[i] = values[Math.floor(values.length * 0.975)] + 0.025;
    });
    interpolateMercuryImpactPositions(
      this.run,
      mercuryImpactProgressAt(this.run.metadata, 0),
      this.positions,
    );
    this.fitOriginCenters();
    this.surfaces[0].contactDirection
      .subVectors(this.surfaces[1].center, this.surfaces[0].center)
      .normalize();
    this.surfaces[1].contactDirection.copy(this.surfaces[0].contactDirection).negate();
    interpolateMercuryImpactPositions(this.run, 0, this.positions);
    this.fitOriginCenters();
    this.measureOriginShape();
    this.surfaces.forEach(({ deformation }, i) => this.originShape[i].copy(deformation));
  }

  private measureOriginShape() {
    const count = [0, 0];
    this.surfaces.forEach(({ deformation }) => deformation.set(0, 0));
    this.run.material.forEach((material, i) => {
      if (impactMaterialIsIron(material)) return;
      const origin = impactMaterialOrigin(material);
      const { center, contactDirection, deformation } = this.surfaces[origin];
      const x = this.positions[3 * i] - center.x;
      const y = this.positions[3 * i + 1] - center.y;
      const z = this.positions[3 * i + 2] - center.z;
      const distance2 = x * x + y * y + z * z;
      if (distance2 > (1.34 * this.originRadii[origin]) ** 2) return;
      const along = x * contactDirection.x + y * contactDirection.y + z * contactDirection.z;
      deformation.x += along * along;
      deformation.y += (distance2 - along * along) * 0.5;
      count[origin]++;
    });
    this.surfaces.forEach(({ deformation }, i) => {
      if (count[i] === 0) deformation.copy(this.originShape[i]);
      else
        deformation.set(
          Math.sqrt(deformation.x / count[i]),
          Math.sqrt(Math.max(0, deformation.y) / count[i]),
        );
    });
  }

  private fitOriginCenters() {
    const count = [0, 0];
    this.surfaces.forEach(({ center }) => center.set(0, 0, 0));
    this.run.material.forEach((material, i) => {
      if (!impactMaterialIsIron(material)) return;
      const origin = impactMaterialOrigin(material);
      const { center } = this.surfaces[origin];
      center.x += this.positions[i * 3];
      center.y += this.positions[i * 3 + 1];
      center.z += this.positions[i * 3 + 2];
      count[origin]++;
    });
    this.surfaces.forEach(({ center }, origin) => center.divideScalar(Math.max(1, count[origin])));
  }

  setDisplay(display: ImpactParticleDisplay) {
    this.display = display;
    const natural = display === "surface" || display === "density";
    const materialPalette =
      this.run.metadata.version >= 4 ? LAYERED_IMPACT_MATERIALS : IMPACT_MATERIALS;
    const palette = (display === "fate" ? IMPACT_FATES : materialPalette).map(
      ({ color }) => new Color(color),
    );
    const rock = (this.run.metadata.version === 5
      ? LAYERED_IMPACT_MATERIALS.map(({ layer }) => DEEP_IMPACT_LAYER_COLORS[layer])
      : ["#625651", "#3b3d42", "#787065", "#4b4d51", "#977860", "#8c8983"]).map(
      (color) => new Color(color),
    );
    this.points.material.uniforms.natural.value = natural ? 1 : 0;
    const lateFate = this.run.reassembly?.fate;
    const finalOffset = (lateFate?.length ?? 0) - this.run.material.length;
    this.run.material.forEach((material, i) => {
      const fate = lateFate?.[finalOffset + i] ?? this.run.fate[i];
      const tint = natural ? rock[material] : palette[display === "fate" ? fate : material];
      const variation = natural ? 0.62 + 0.71 * ((i * 0.7548776662) % 1) : 1;
      this.color.setXYZ(i, tint.r * variation, tint.g * variation, tint.b * variation);
      const iron = impactMaterialIsIron(material);
      this.opacity.setX(
        i,
        !showImpactMaterial(display, material) ? 0 : display === "fate" && fate === 2 ? 0.31 : 0.91,
      );
      const rank = (i * 0.61803398875) % 1;
      const renderScale = natural ? 0.27 + 0.95 * rank ** 2.8 : 1;
      this.pointScale.setX(i, (iron ? 1.07 : 0.92) * renderScale);
    });
    this.color.needsUpdate = true;
    this.opacity.needsUpdate = true;
    this.pointScale.needsUpdate = true;
  }

  setFocus(follow: ImpactParticleFocus) {
    if (this.follow === follow) return false;
    this.follow = follow;
    return true;
  }

  update(progress: number) {
    const hours = mercuryImpactReplayHours(this.run, progress);
    this.hours = hours;
    const heat = this.heat.array as Float32Array;
    this.flashEnergy = 0;
    this.captureTrails.geometry.setDrawRange(0, 0);
    const late = this.run.reassembly && hours > this.run.metadata.timeEndHours;
    if (late && this.run.reassembly) {
      this.updateLate(hours);
    } else {
      interpolateMercuryImpactPositions(
        this.run,
        mercuryImpactProgressAt(this.run.metadata, hours),
        this.positions,
        heat,
        this.display === "density" ? this.velocities : undefined,
        this.smoothMotion,
      );
      if (!this.run.heat) {
        heat.fill(
          0.52 *
            MathUtils.smoothstep(hours, -0.02, 0.08) *
            (1 - MathUtils.smoothstep(hours, 0.14, 0.72)),
        );
      }
      this.updateEarly(hours);
    }
    this.points.geometry.getAttribute("position").needsUpdate = true;
    this.activity.needsUpdate = true;
    this.heat.needsUpdate = true;
    this.points.visible = !late || this.follow !== "compare";
    this.dust.visible =
      this.points.visible && (this.display === "surface" || this.display === "density");
    this.captureTrails.visible = this.dust.visible && Boolean(late);
    if (late) this.frameLate();
    else if (!this.frameCore(hours)) this.frameParticles();
  }

  densityFrame() {
    if (this.display !== "density" || this.hours > this.run.metadata.timeEndHours) return;
    let approach;
    if (this.run.metadata.version >= 4 && this.hours < 0) {
      this.fitOriginCenters();
      const [venus, mercury] = this.surfaces;
      const separatedBy =
        venus.center.distanceTo(mercury.center) / (this.originRadii[0] + this.originRadii[1]);
      const amount = MathUtils.smoothstep(separatedBy, 1, 1.12);
      approach = {
        amount,
        venus: { center: venus.center, radius: this.originRadii[0] },
        mercury: { center: mercury.center, radius: this.originRadii[1] },
      };
    }
    return {
      hours: this.hours,
      positions: this.positions,
      heat: this.heat.array as Float32Array,
      velocities: this.velocities,
      approach,
    };
  }

  private updateEarly(hours: number) {
    const surfaceView = this.display === "surface";
    const bodyVisibility = this.activity.array as Float32Array;
    this.surfaces.forEach((body, origin) => {
      const start = origin === 0 ? 0.008 : -0.035;
      const end = origin === 0 ? 0.23 : 0.155;
      body.breakup = MathUtils.smoothstep(hours, start, end);
      body.visibility = surfaceView ? 1 - MathUtils.smoothstep(body.breakup, 0.8, 1) : 0;
      body.radius = this.originRadii[origin] * (1 - 0.12 * body.breakup);
      body.shock = MathUtils.smoothstep(hours, -0.065, 0.075);
      body.heat = 0.48 * body.breakup;
      body.cooling = 0;
      body.tintStrength = 0;
      body.assembly = 1;
      body.deformation.set(1, 1);
      body.captureSites.forEach((site) => site.set(0, 0, 0, 0));
    });
    if (surfaceView && hours < 0.23) {
      this.fitOriginCenters();
      this.measureOriginShape();
      this.surfaces.forEach(({ deformation }, i) => {
        deformation.set(
          MathUtils.clamp(deformation.x / this.originShape[i].x, 0.75, 1.26),
          MathUtils.clamp(deformation.y / this.originShape[i].y, 0.75, 1.26),
        );
      });
      this.flashEnergy =
        MathUtils.smoothstep(hours, -0.027, 0.037) * (1 - MathUtils.smoothstep(hours, 0.072, 0.21));
      const [target, impactor] = this.surfaces;
      this.contactFlash
        .copy(target.center)
        .lerp(impactor.center, target.radius / (target.radius + impactor.radius));
    }
    this.run.material.forEach((material, i) => {
      bodyVisibility[i] = surfaceView
        ? MathUtils.smoothstep(this.surfaces[impactMaterialOrigin(material)].breakup, 0.015, 0.83)
        : 1;
    });
  }

  private updateLate(hours: number) {
    const data = this.run.reassembly!;
    const interval = reassemblyInterval(data, hours);
    const { before, after, fraction } = interval;
    const activity = this.activity.array as Float32Array;
    interpolateReassemblyPositions(data, interval, this.positions, activity);
    const sinceHandoff = hours - this.run.metadata.timeEndHours;
    const compare = this.follow === "compare";
    const fade =
      compare || this.display === "density" ? 1 : MathUtils.smoothstep(sinceHandoff, 0.1, 4.25);
    const heat = this.heat.array as Float32Array;
    const debrisCooling = Math.exp(-sinceHandoff / 21);
    for (let i = 0; i < heat.length; i++) heat[i] = this.endHeat[i] * debrisCooling;
    this.surfaces.forEach((body, i) => {
      const a = before.bodies[i];
      const b = after.bodies[i];
      body.center.set(
        MathUtils.lerp(a.center[0], b.center[0], fraction),
        MathUtils.lerp(a.center[1], b.center[1], fraction),
        MathUtils.lerp(a.center[2], b.center[2], fraction),
      );
      body.radius = MathUtils.lerp(a.radius, b.radius, fraction);
      body.visibility = this.display === "surface" && fade > 0 ? 1 : fade;
      body.breakup = 0;
      body.shock = 0;
      body.heat = 1.32 * Math.exp(-sinceHandoff / 32);
      body.cooling = MathUtils.smoothstep(sinceHandoff, 7, 147);
      body.assembly = this.display === "surface" ? fade : 1;
      body.deformation.set(1, 1);
      body.tintStrength = 0;
      body.captureSites.forEach((site) => site.set(0, 0, 0, 0));
      if (this.display === "fate") {
        body.tint.set(IMPACT_FATES[i].color);
        body.tintStrength = 0.78;
      } else if (this.display === "iron") {
        const mass = before.massEarthByFateAndMaterial[i].map((value, material) =>
          MathUtils.lerp(value, after.massEarthByFateAndMaterial[i][material], fraction),
        );
        const ironVolume = (mass[1] + mass[3]) / 7860;
        const rockVolume = (mass[0] + mass[2]) / 2700;
        body.radius *= Math.cbrt(ironVolume / (ironVolume + rockVolume));
        body.tint.set(IMPACT_MATERIALS[i * 2 + 1].color);
        body.tintStrength = 0.86;
      }
    });
    if (fade < 1) {
      this.run.fate.forEach((fate, i) => {
        if (fate >= this.surfaces.length) return;
        activity[i] = 1 - fade;
        const remnant = this.surfaces[fate];
        const initial = data.metadata.samples[0].bodies[fate].center;
        const x = this.endPositions[3 * i] - initial[0];
        const y = this.endPositions[3 * i + 1] - initial[1];
        const z = this.endPositions[3 * i + 2] - initial[2];
        const fit = MathUtils.lerp(
          1,
          Math.min(1, remnant.radius / Math.max(0.001, Math.hypot(x, y, z))),
          fade,
        );
        this.positions[3 * i] = remnant.center.x + x * fit;
        this.positions[3 * i + 1] = remnant.center.y + y * fit;
        this.positions[3 * i + 2] = remnant.center.z + z * fit;
      });
    }
    if (this.display === "surface") this.colorAccretion(hours, heat, interval);
    if (compare) {
      this.surfaces[0].center.set(-1.28, 0, 0);
      this.surfaces[1].center.set(1.54, 0, 0);
    }
  }

  private colorAccretion(
    hours: number,
    heat: Float32Array,
    interval: ReturnType<typeof reassemblyInterval>,
  ) {
    const data = this.run.reassembly!;
    const captures = data.metadata.captures;
    if (!captures) return;
    const visible = [0, 0];
    let trails = 0;
    for (let i = captures.length - 1; i >= 0; i--) {
      const hit = captures[i];
      const age = hours - hit.hours;
      if (age < -0.45) continue;
      if (age > 1.2) break;
      const strength = MathUtils.clamp(hit.speedKmS / 11, 0.24, 1);
      if (age < 0) {
        const warmth = strength * MathUtils.smoothstep(age, -0.45, 0);
        heat[hit.particle] = Math.max(heat[hit.particle], warmth);
        if (trails >= CAPTURE_TRAIL_LIMIT || warmth < 0.12) continue;
        const { center, radius } = this.surfaces[hit.body];
        const i = hit.particle * 3;
        const x = this.positions[i],
          y = this.positions[i + 1],
          z = this.positions[i + 2];
        if (Math.hypot(x - center.x, y - center.y, z - center.z) > radius + 1.2) continue;
        const priorCenter = interval.before.bodies[hit.body].center;
        const j = interval.first * data.metadata.particleCount * 3 + i;
        const dx = x - data.positions[j] - center.x + priorCenter[0];
        const dy = y - data.positions[j + 1] - center.y + priorCenter[1];
        const dz = z - data.positions[j + 2] - center.z + priorCenter[2];
        const length = Math.hypot(dx, dy, dz);
        if (length < 0.008) continue;
        const reach = Math.min(1, (0.12 + 0.31 * warmth) / length);
        this.trailPositions.setXYZ(2 * trails, x - dx * reach, y - dy * reach, z - dz * reach);
        this.trailPositions.setXYZ(2 * trails + 1, x, y, z);
        this.trailBrightness.setX(2 * trails, 0);
        this.trailBrightness.setX(2 * trails + 1, warmth);
        trails++;
      } else if (visible[hit.body] < IMPACT_CAPTURE_SITES) {
        const site = this.surfaces[hit.body].captureSites[visible[hit.body]++];
        site.set(...hit.direction, strength * Math.exp(-age * 3.8));
      }
    }
    this.captureTrails.geometry.setDrawRange(0, 2 * trails);
    this.trailPositions.needsUpdate = true;
    this.trailBrightness.needsUpdate = true;
  }

  private frameCore(hours: number) {
    const origin = this.follow === "largest" ? 0 : this.follow === "second" ? 1 : -1;
    if (origin === -1) return false;
    if (!this.corePosition(origin, this.focus)) return false;
    const radius =
      this.originRadii[origin] *
      (1.13 +
        0.5 *
          MathUtils.smoothstep(hours, -0.06, 0.4) *
          (1 - MathUtils.smoothstep(hours, 0.68, 3.68)));
    this.halfExtent.setScalar(radius);
    return true;
  }

  corePosition(origin: 0 | 1, target: Vector3, velocity?: Vector3) {
    velocity?.set(0, 0, 0);
    if (this.hours > this.run.metadata.timeEndHours) {
      target.copy(this.surfaces[origin].center);
      return true;
    }
    const originalCenter = this.cores[origin].set(0, 0, 0);
    const retainedCenter = this.survivorCores[origin].set(0, 0, 0);
    const retainedVelocity = this.survivorCoreVelocity.set(0, 0, 0);
    let initialWeight = 0;
    let retainedWeight = 0;
    const tag = 2 * origin + 1;
    for (let i = 0; i < this.run.material.length; i++) {
      if (this.run.material[i] !== tag) continue;
      const weight = this.run.metadata.version >= 4 ? (this.run.masses?.[i] ?? 1) : 1;
      const x = this.positions[i * 3] * weight,
        y = this.positions[i * 3 + 1] * weight,
        z = this.positions[i * 3 + 2] * weight;
      originalCenter.x += x;
      originalCenter.y += y;
      originalCenter.z += z;
      initialWeight += weight;
      const vx = velocity ? this.velocities[i * 3] * weight : 0;
      const vy = velocity ? this.velocities[i * 3 + 1] * weight : 0;
      const vz = velocity ? this.velocities[i * 3 + 2] * weight : 0;
      if (velocity) velocity.set(velocity.x + vx, velocity.y + vy, velocity.z + vz);
      if (this.run.fate[i] !== origin) continue;
      retainedCenter.x += x;
      retainedCenter.y += y;
      retainedCenter.z += z;
      retainedWeight += weight;
      if (velocity) retainedVelocity.set(retainedVelocity.x + vx, retainedVelocity.y + vy, retainedVelocity.z + vz);
    }
    if (initialWeight === 0) return false;
    target.copy(originalCenter.divideScalar(initialWeight));
    velocity?.divideScalar(initialWeight);
    if (retainedWeight > 0) {
      const retained = MathUtils.smoothstep(this.hours, -0.02, 0.25);
      target.lerp(retainedCenter.divideScalar(retainedWeight), retained);
      velocity?.lerp(retainedVelocity.divideScalar(retainedWeight), retained);
    }
    return true;
  }

  private frameLate() {
    const [largest, second] = this.surfaces;
    if (this.follow === "largest" || this.follow === "second") {
      const body = this.follow === "largest" ? largest : second;
      this.focus.copy(body.center);
      this.halfExtent.setScalar(Math.max(0.55, body.radius * 1.28));
      return;
    }
    this.focus.copy(largest.center).lerp(second.center, 0.5);
    const margin = Math.max(largest.radius, second.radius);
    this.halfExtent.set(
      Math.abs(second.center.x - largest.center.x) * 0.5 + margin,
      Math.abs(second.center.y - largest.center.y) * 0.5 + margin,
      Math.abs(second.center.z - largest.center.z) * 0.5 + margin,
    );
  }

  private frameParticles() {
    const { material } = this.run;
    let count = 0;
    for (let i = 0; i < material.length; i++) {
      if (!showImpactMaterial(this.display, material[i])) continue;
      this.sortX[count] = this.positions[3 * i];
      this.sortY[count] = this.positions[3 * i + 1];
      this.sortZ[count] = this.positions[3 * i + 2];
      count++;
    }
    if (count === 0) return;

    // Frame the bulk and both concentrations of iron without chasing isolated ejecta.
    const x = this.sortX.subarray(0, count).sort();
    const y = this.sortY.subarray(0, count).sort();
    const z = this.sortZ.subarray(0, count).sort();
    const trim = Math.floor(count * 0.023);
    const first = trim,
      last = count - 1 - trim;
    this.focus.set((x[first] + x[last]) / 2, (y[first] + y[last]) / 2, (z[first] + z[last]) / 2);
    this.halfExtent.set(
      (x[last] - x[first]) / 2,
      (y[last] - y[first]) / 2,
      (z[last] - z[first]) / 2,
    );
  }

  setPixelScale(pixelsPerUnit: number, pixelRatio: number) {
    const size = MathUtils.clamp(pixelsPerUnit * 0.098, 1.7, 9.0) * pixelRatio;
    this.points.material.uniforms.size.value = size;
    this.dust.material.uniforms.size.value = size * 3.8;
  }

  dispose() {
    this.points.removeFromParent();
    this.dust.removeFromParent();
    this.points.geometry.dispose();
    this.points.material.dispose();
    this.dust.material.dispose();
    this.captureTrails.removeFromParent();
    this.captureTrails.geometry.dispose();
    this.captureTrails.material.dispose();
  }
}
