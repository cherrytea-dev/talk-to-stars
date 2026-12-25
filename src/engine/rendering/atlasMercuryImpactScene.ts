import {
  BufferAttribute,
  DataTexture,
  FloatType,
  Group,
  MathUtils,
  MeshStandardMaterial,
  Mesh,
  Quaternion,
  RGBAFormat,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  type BufferGeometry,
} from "three/webgpu";
import {
  impactFilmShot,
  impactTimeline,
  impactTimelineAtSolver,
} from "../../features/solar/mercuryImpactEvolution";
import {
  mercuryImpactReplayHours,
  mercuryImpactReplayProgress,
  type MercuryImpactRun,
} from "../../features/solar/mercuryImpactPhysics";
import {
  FORMATION_APPROACH_MS,
  FORMATION_END_MS,
  formationFilmProgress,
  type FormationBody,
  formationSolverTime,
  formationVenusSpin,
} from "../../features/replay/formationReplay";
import { DEBRIS_FLIGHT_HOURS } from "../../features/solar/mercuryImpactDebrisFlight";
import { SOLAR_VISUALS } from "../../features/solar/solarVisualCatalog";
import { SOLAR_OBJECTS_BY_ID } from "../../features/solar/solarCatalog";
import {
  atlasImpactDensityMaterial,
  atlasImpactRemnantMaterial,
  AtlasImpactDebris,
  type AtlasImpactDensityPose,
  type AtlasImpactLighting,
} from "./atlasMercuryImpactMaterials";
import { MercuryImpactDensityMesh } from "./mercuryImpactDensityMesh";
import { MercuryImpactEvolutionScene } from "./mercuryImpactEvolutionScene";
import { MercuryImpactParticles } from "./mercuryImpactParticles";

const EARTH_RADIUS_KM = SOLAR_OBJECTS_BY_ID.get("earth")!.physicalRadiusKm;
const MODERN_RADII = (["venus", "mercury"] as const).map(
  (id) => SOLAR_OBJECTS_BY_ID.get(id)!.physicalRadiusKm / EARTH_RADIUS_KM,
);
const TO_ECLIPTIC = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const FROM_ECLIPTIC = TO_ECLIPTIC.clone().invert();
const ATLAS_DEBRIS_HOURS = 6;
const IMPACT_FRAME_PADDING = 0.48;
const AFTER_IMPACT_ZOOM = 2.5;
const DENSITY_TRANSITION_MS = 60;

function densityPose(): AtlasImpactDensityPose {
  return {
    timeOffset: 0,
    venusSample: new Vector3(),
    mercurySample: new Vector3(),
    venusCorrection: new Vector3(),
    mercuryCorrection: new Vector3(),
  };
}

export function formationSeparationView(
  progress: number,
  follow: FormationBody,
  closeExtent: number,
  pairExtent: number,
) {
  const pullBack = MathUtils.smoothstep(progress, 0.37, 0.57);
  const wideExtent = closeExtent * MathUtils.lerp(1, AFTER_IMPACT_ZOOM, pullBack);
  const fits = 1 - MathUtils.smoothstep(pairExtent / wideExtent, 0.9, 1.65);
  // Hold on the selected remnant if the computed separation would make both bodies tiny.
  const pair = follow === "venus" ? pullBack * fits : 0;
  return {
    pair,
    extent: MathUtils.lerp(wideExtent, Math.max(wideExtent, pairExtent), pair),
  };
}

/** Register both meshes on the same moving centre while their surfaces overlap. */
export function alignFormationRemnant(
  core: Vector3,
  remnantCenter: Vector3,
  drift: Vector3,
  blend: number,
  remnantOffset: Vector3,
) {
  remnantOffset.subVectors(core, remnantCenter).add(drift).multiplyScalar(1 - blend);
  drift.subVectors(remnantCenter, core).add(remnantOffset);
  core.copy(remnantCenter).add(remnantOffset);
}

export function formationPlanetBlend(cooling: number) {
  // The volume-preserving density morph is spherical by this point.
  return MathUtils.smoothstep(cooling, 0.35, 0.65);
}

export function formationSurfaceBlend(progress: number, evolution: number) {
  return {
    approach: MathUtils.smoothstep(progress, 0, 0.085),
    remnant: MathUtils.smoothstep(evolution, 0.045, 0.24),
    crust: MathUtils.smoothstep(evolution, 0.10, 0.64),
  };
}

interface EncounterAppearance {
  follow: FormationBody;
  playing: boolean;
  shadows: boolean;
  mercuryRadius: number;
}

/** Illustrative orbital handoff after cooling, preserving the solver's close-range encounter. */
export function placeMercuryInAtlas(
  from: Vector3,
  destination: Vector3,
  sun: Vector3,
  amount: number,
  target: Vector3,
) {
  if (amount <= 0) return target.copy(from);
  if (amount >= 1) return target.copy(destination);
  const x = from.x - sun.x,
    z = from.z - sun.z;
  const endX = destination.x - sun.x,
    endZ = destination.z - sun.z;
  const angle = Math.atan2(z, x);
  const turn = Math.atan2(endZ, endX) - angle;
  const azimuth = angle + Math.atan2(Math.sin(turn), Math.cos(turn)) * amount;
  const radius = MathUtils.lerp(Math.hypot(x, z), Math.hypot(endX, endZ), amount);
  return target.set(
    sun.x + Math.cos(azimuth) * radius,
    MathUtils.lerp(from.y, destination.y, amount),
    sun.z + Math.sin(azimuth) * radius,
  );
}

type ImpactSourceMesh = Mesh<BufferGeometry, ShaderMaterial>;

/** Transient solar objects rendered by FlightLab alongside the existing Atlas objects. */
export class AtlasMercuryImpactScene {
  readonly root = new Group();
  readonly mercury = new Vector3();
  readonly focus = new Vector3();
  extent = 1;
  ready = false;
  private readonly matter = new Group();
  private readonly debris: AtlasImpactDebris;
  private readonly flightDebris = new AtlasImpactDebris();
  private readonly escapingIndices: number[];
  private flightAppearance?: BufferGeometry;
  private readonly incomingTexture = new TextureLoader().load(
    SOLAR_VISUALS.mercury.surface!.textureUrl,
  );
  private readonly incoming = new Mesh(
    new SphereGeometry(1, 64, 40),
    new MeshStandardMaterial({ map: this.incomingTexture, roughness: 0.9 }),
  );
  private readonly remnantMeshes = new Map<
    ImpactSourceMesh,
    ReturnType<AtlasMercuryImpactScene["addRemnant"]>
  >();
  private readonly venusCore = new Vector3();
  private readonly mercuryCore = new Vector3();
  private readonly coreAnchors = [
    { center: this.venusCore, velocity: new Vector3() },
    { center: this.mercuryCore, velocity: new Vector3() },
  ] as const;
  private readonly remnantOffsets = [new Vector3(), new Vector3()];
  private readonly planetRadii = [...MODERN_RADII];
  private readonly remnantRadii = [...MODERN_RADII];
  private orbitBlend = 0;
  private readonly lighting: AtlasImpactLighting = {
    sunDirection: new Vector3(),
    venusTurn: 0,
    shadows: true,
    debrisVisibility: 1,
    planetBlend: 0,
    remnantBlend: 0,
    solverOpacity: 0,
    crustGrowth: 0,
    coreLock: 0,
    densityBlend: 1,
    venusDrift: new Vector3(),
    mercuryDrift: new Vector3(),
  };
  private follow: FormationBody = "venus";
  private playing = false;
  private venusRadius = 1;
  private impactorRadius = 0.5;
  private readonly approachStart = new Vector3();
  private readonly approachDelta = new Vector3();
  private readonly mercuryOrbit = new Vector3();
  private readonly sun = new Vector3();
  private readonly particles: MercuryImpactParticles;
  private readonly particleMotion: DataTexture;
  private readonly particleMotionPixels: Float32Array<ArrayBuffer>;
  private readonly aftermath: MercuryImpactEvolutionScene;
  private density?: MercuryImpactDensityMesh;
  private densityMesh?: Mesh<BufferGeometry, ReturnType<typeof atlasImpactDensityMaterial>>;
  private previousDensityMesh?: Mesh<BufferGeometry, ReturnType<typeof atlasImpactDensityMaterial>>;
  private readonly densityPose = densityPose();
  private readonly previousDensityPose = densityPose();
  private densityChangedAtMs = -Infinity;
  private scale = 1;
  private timeMs = -1;
  private showingFinalSolver = false;
  private disposed = false;

  constructor(private readonly run: MercuryImpactRun) {
    const motionWidth = 256;
    const motionHeight = Math.ceil(run.metadata.particleCount / motionWidth);
    this.particleMotionPixels = new Float32Array(motionWidth * motionHeight * 4);
    this.particleMotion = new DataTexture(this.particleMotionPixels, motionWidth, motionHeight, RGBAFormat, FloatType);
    this.particleMotion.needsUpdate = true;
    this.debris = new AtlasImpactDebris(run.fate);
    this.escapingIndices = Array.from(run.fate.keys()).filter((index) => run.fate[index] === 2);
    this.incomingTexture.colorSpace = SRGBColorSpace;
    this.incoming.visible = false;
    this.matter.quaternion.copy(TO_ECLIPTIC);
    this.root.add(this.matter, this.incoming);
    this.matter.add(this.debris.mesh, this.flightDebris.mesh);
    this.particles = new MercuryImpactParticles(run, true);
    this.particles.setDisplay("density");
    this.particles.setFocus("largest");
    this.particles.update(0);
    const start = this.particles.densityFrame()?.approach;
    this.venusRadius = start?.venus.radius ?? 1;
    this.impactorRadius = start?.mercury.radius ?? 0.5;
    this.incoming.geometry.scale(this.impactorRadius, this.impactorRadius, this.impactorRadius);
    this.particles.corePosition(0, this.venusCore);
    this.particles.corePosition(1, this.mercuryCore);
    this.approachStart.subVectors(this.mercuryCore, this.venusCore);
    this.particles.update(mercuryImpactReplayProgress(run, run.metadata.timeStartHours + 0.024));
    this.particles.corePosition(0, this.venusCore);
    this.particles.corePosition(1, this.mercuryCore);
    // Extrapolate backwards along the first computed relative motion. The lead-in
    // joins the first computed snapshot without moving the target from its orbit.
    this.approachDelta
      .copy(this.approachStart)
      .sub(this.mercuryCore.sub(this.venusCore))
      .setZ(0)
      .normalize()
      .multiplyScalar(18);
    this.approachStart.applyQuaternion(TO_ECLIPTIC);
    this.approachDelta.applyQuaternion(TO_ECLIPTIC);
    this.aftermath = new MercuryImpactEvolutionScene(
      run,
      () => {
        if (!this.disposed && this.timeMs >= FORMATION_APPROACH_MS) this.updateFrame();
      },
      () => {},
      ATLAS_DEBRIS_HOURS,
    );
    try {
      this.density = new MercuryImpactDensityMesh(
        run,
        () => {
          this.syncDensityMesh();
          const openingOverlap =
            this.timeMs >= FORMATION_APPROACH_MS && this.incoming.visible;
          if (!this.disposed && (openingOverlap || this.showingFinalSolver)) this.updateFrame();
        },
        (status) => {
          if (status === "ready" || status === "error") this.ready = true;
        },
        (hours, span) => {
          // Advect the last mesh briefly while the worker builds the next one.
          // Use the saved particle velocities and cap the model-time extrapolation.
          const sample = impactTimelineAtSolver(run, mercuryImpactReplayProgress(run, hours));
          const next = formationFilmProgress(formationSolverTime(sample) + 110);
          const nextHours = mercuryImpactReplayHours(run, impactTimeline(run, next).solver);
          return Math.min(span * 5, nextHours - hours);
        },
      );
      this.densityMesh = new Mesh(
        this.density.mesh.geometry,
        atlasImpactDensityMaterial(this.density.mesh.material, this.lighting, this.densityPose, this.particleMotion),
      );
      this.densityMesh.visible = false;
      this.densityMesh.frustumCulled = false;
      this.densityMesh.renderOrder = -1;
      this.matter.add(this.densityMesh);
      this.previousDensityMesh = new Mesh(
        this.density.mesh.geometry,
        atlasImpactDensityMaterial(this.density.mesh.material, this.lighting, this.previousDensityPose, this.particleMotion, true),
      );
      this.previousDensityMesh.visible = false;
      this.previousDensityMesh.frustumCulled = false;
      this.previousDensityMesh.renderOrder = -1;
      this.matter.add(this.previousDensityMesh);
    } catch {
      this.ready = true;
    }
  }

  update(
    timeMs: number,
    venusRadius: number,
    mercuryFromVenus: Vector3,
    sunFromVenus: Vector3,
    appearance: EncounterAppearance,
  ) {
    const scale = venusRadius / MODERN_RADII[0];
    const changed =
      timeMs !== this.timeMs ||
      scale !== this.scale ||
      appearance.mercuryRadius !== this.planetRadii[1] ||
      appearance.follow !== this.follow ||
      appearance.playing !== this.playing;
    this.follow = appearance.follow;
    this.playing = appearance.playing;
    this.lighting.shadows = appearance.shadows;
    this.lighting.sunDirection.copy(sunFromVenus).normalize().applyQuaternion(FROM_ECLIPTIC);
    this.lighting.venusTurn = formationVenusSpin(timeMs);
    this.planetRadii[0] = venusRadius;
    this.planetRadii[1] = appearance.mercuryRadius;
    this.scale = scale;
    this.matter.scale.setScalar(scale);
    this.mercuryOrbit.copy(mercuryFromVenus);
    this.sun.copy(sunFromVenus);
    this.timeMs = timeMs;
    if (changed) this.updateFrame();
  }

  getPlanet(body: FormationBody) {
    if (this.lighting.planetBlend <= 0) return undefined;
    return {
      offset: body === "mercury" ? this.mercury : null,
      radius: this.remnantRadii[body === "mercury" ? 1 : 0],
      blend: this.lighting.planetBlend,
      orbitBlend: this.orbitBlend,
    };
  }

  get replacesVenus() {
    return this.timeMs >= FORMATION_APPROACH_MS && !this.incoming.visible;
  }

  get approachSurfaceOpacity() {
    return this.timeMs < FORMATION_APPROACH_MS ? 0 : this.lighting.solverOpacity;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.root.removeFromParent();
    this.incoming.geometry.dispose();
    this.incoming.material.dispose();
    this.incomingTexture.dispose();
    this.particleMotion.dispose();
    this.debris.dispose();
    this.flightDebris.dispose();
    this.densityMesh?.material.dispose();
    this.previousDensityMesh?.material.dispose();
    for (const mesh of this.remnantMeshes.values()) mesh.material.dispose();
    this.density?.dispose();
    this.particles.dispose();
    this.aftermath.dispose();
  }

  private updateFrame() {
    const progress = formationFilmProgress(this.timeMs);
    const lead = this.timeMs < FORMATION_APPROACH_MS;
    this.lighting.planetBlend = 0;
    this.lighting.remnantBlend = 0;
    this.lighting.solverOpacity = 1;
    this.lighting.coreLock = MathUtils.smoothstep(progress, 0.37, 0.43);
    this.lighting.venusDrift.set(0, 0, 0);
    this.lighting.mercuryDrift.set(0, 0, 0);
    this.debris.setBallisticHandoff(false);
    this.flightDebris.mesh.visible = false;
    this.showingFinalSolver = false;
    this.incoming.visible = lead;
    this.matter.visible = this.timeMs < FORMATION_END_MS;
    if (lead) {
      const approach = this.timeMs / FORMATION_APPROACH_MS;
      this.incoming.position
        .copy(this.approachStart)
        .addScaledVector(this.approachDelta, 1 - approach)
        .multiplyScalar(this.scale);
      this.incoming.scale.setScalar(this.scale);
      // Prepare the first SPH isosurface and both crust maps during the fly-to.
      if (!this.ready) this.useSolver(0);
      this.matter.visible = false;
      this.mercury.copy(this.incoming.position);
      this.focus.copy(this.mercury).multiplyScalar(MathUtils.smoothstep(approach, 0.225, 1) * 0.5);
      this.extent =
        MathUtils.lerp(
          9,
          (this.approachStart.length() * 0.5 + 1.12) * (1 + IMPACT_FRAME_PADDING),
          MathUtils.smoothstep(approach, 0.1625, 1),
        ) * this.scale;
      return;
    }
    const { solver, evolution } = impactTimeline(this.run, progress);
    const shot = impactFilmShot(evolution);
    const blend = formationSurfaceBlend(progress, evolution);
    this.lighting.crustGrowth = blend.crust;
    if (evolution === 0) {
      this.useSolver(solver);
      const opacity = this.densityMesh?.visible ? blend.approach : 0;
      this.lighting.solverOpacity = opacity;
      this.incoming.visible = blend.approach < 1 && opacity < 1;
      this.incoming.position.copy(this.mercury);
      this.incoming.scale.setScalar(this.scale);
    } else {
      this.showingFinalSolver = blend.remnant < 1;
      if (this.showingFinalSolver) {
        this.useSolver(solver, 1 - blend.remnant);
      } else {
        this.density?.hide();
        this.syncDensityMesh();
        this.debris.mesh.visible = false;
      }
      const solverExtent = this.extent;
      this.useAftermath(shot, blend.remnant);
      this.extent = MathUtils.lerp(solverExtent, this.extent, blend.remnant);
    }
    const pairExtent = this.mercury.length() * 0.5 + 1.12 * this.scale;
    const separation = formationSeparationView(progress, this.follow, this.extent, pairExtent);
    this.focus.lerp(this.mercury.clone().multiplyScalar(0.5), separation.pair);
    this.extent = separation.extent;
  }

  private addRemnant(source: ImpactSourceMesh) {
    const mesh = new Mesh(
      source.geometry,
      atlasImpactRemnantMaterial(
        source.material,
        Boolean(source.material.defines.REMNANT_DENSITY),
        this.lighting,
        (source.userData.impactRemnant ?? source.userData.impactFragmentOrigin) === 1,
        source.userData.impactFragmentOrigin !== undefined,
      ),
    );
    mesh.frustumCulled = false;
    this.matter.add(mesh);
    this.remnantMeshes.set(source, mesh);
    return mesh;
  }

  private syncDensityMesh() {
    const density = this.density;
    if (!density || !this.densityMesh || !this.previousDensityMesh) return;
    if (this.densityMesh.geometry !== density.mesh.geometry) this.densityChangedAtMs = this.timeMs;
    this.densityMesh.geometry = density.mesh.geometry;
    this.densityMesh.visible = density.mesh.visible;
    this.updateDensityPose(density, this.densityPose);

    const previous = density.previousGeometry;
    const blend = previous && this.playing && density.mesh.visible && !this.showingFinalSolver &&
      formationFilmProgress(this.timeMs) >= 0.26
      ? MathUtils.smoothstep(this.timeMs - this.densityChangedAtMs, 0, DENSITY_TRANSITION_MS)
      : 1;
    this.lighting.densityBlend = blend;
    this.previousDensityMesh.visible = Boolean(previous && blend < 1);
    if (previous && blend < 1) {
      this.previousDensityMesh.geometry = previous;
      this.updateDensityPose(density, this.previousDensityPose, true);
    }
  }

  private updateDensityPose(density: MercuryImpactDensityMesh, pose: AtlasImpactDensityPose, previous = false) {
    pose.timeOffset = density.timeOffset(previous);
    density.bodyAdvection(0, this.venusCore, pose.venusSample, pose.venusCorrection, previous);
    density.bodyAdvection(1, this.mercuryCore, pose.mercurySample, pose.mercuryCorrection, previous);
  }

  private useSolver(solver: number, debrisOpacity = 1) {
    const particles = this.particles;
    for (const mesh of this.remnantMeshes.values()) mesh.visible = false;
    particles.setFocus(this.follow === "mercury" ? "second" : "largest");
    particles.update(solver);
    particles.corePosition(0, this.venusCore, this.coreAnchors[0].velocity);
    particles.corePosition(1, this.mercuryCore, this.coreAnchors[1].velocity);
    const frame = particles.densityFrame();
    if (frame) {
      const { hours, approach, ...input } = frame;
      for (let i = 0, j = 0; i < input.positions.length; i += 3, j += 4) {
        this.particleMotionPixels[j] = input.positions[i];
        this.particleMotionPixels[j + 1] = input.positions[i + 1];
        this.particleMotionPixels[j + 2] = input.positions[i + 2];
      }
      this.particleMotion.needsUpdate = true;
      this.density?.update(
        hours,
        input,
        approach ?? {
          amount: 0,
          venus: { center: this.venusCore, radius: this.venusRadius },
          mercury: { center: this.mercuryCore, radius: this.impactorRadius },
        },
        this.playing,
        this.coreAnchors,
      );
    } else this.density?.hide();
    this.syncDensityMesh();
    this.debris.update(particles.points.geometry, particles.points.visible, debrisOpacity);
    this.anchorVenus();
    this.toEncounterPosition(this.mercury.copy(this.mercuryCore));
    const extent = Math.max(particles.halfExtent.x, particles.halfExtent.y, 0.85);
    const progress = formationFilmProgress(this.timeMs);
    const initialWide = MathUtils.smoothstep(progress, 0.15, 0.28);
    this.focus.copy(this.venusCore).lerp(this.mercuryCore, 0.5).lerp(particles.focus, initialWide);
    const horizontalExtent = this.venusCore.distanceTo(this.mercuryCore) * 0.5 + 1.12;
    const impactPadding =
      1 + IMPACT_FRAME_PADDING * (1 - MathUtils.smoothstep(progress, 0.4, 0.58));
    this.extent =
      MathUtils.lerp(horizontalExtent, extent, initialWide) * this.scale * impactPadding;
    this.toEncounterPosition(this.focus);
  }

  private useAftermath(shot: ReturnType<typeof impactFilmShot>, blend: number) {
    const aftermath = this.aftermath;
    this.lighting.remnantBlend = this.densityMesh?.visible ? blend : 1;
    const settling = MathUtils.smoothstep(shot.cooling, 0, 0.72);
    const hours =
      shot.kind === "cooling"
        ? MathUtils.lerp(DEBRIS_FLIGHT_HOURS, ATLAS_DEBRIS_HOURS, settling)
        : shot.continuousDebris * DEBRIS_FLIGHT_HOURS;
    aftermath.update(
      shot.cooling,
      this.follow === "mercury" ? "second" : "largest",
      shot.observations,
      settling < 1 ? hours / ATLAS_DEBRIS_HOURS : undefined,
      true,
    );
    const debris = aftermath.debrisGeometry();
    this.lighting.debrisVisibility = 1 - MathUtils.smoothstep(shot.cooling, 0.46, 0.72);
    if (debris) {
      // The ballistic buffer is ordered by the same particle IDs as the solver.
      // Give each escaping droplet one track and the same appearance on both sides of the handoff.
      if (this.flightAppearance !== debris) {
        const source = this.particles.points.geometry;
        for (const name of ["particleColor", "particleScale", "particleOpacity"]) {
          const input = source.getAttribute(name);
          const values = new Float32Array(this.escapingIndices.length * input.itemSize);
          for (const [i, id] of this.escapingIndices.entries()) {
            for (let component = 0; component < input.itemSize; component++) {
              values[i * input.itemSize + component] = input.getComponent(id, component);
            }
          }
          debris.setAttribute(name, new BufferAttribute(values, input.itemSize));
        }
        this.flightAppearance = debris;
      }
      this.debris.setBallisticHandoff(true);
      this.flightDebris.update(debris, true, this.lighting.debrisVisibility);
    }
    this.alignRemnant(0, this.venusCore, this.lighting.venusDrift, blend);
    this.alignRemnant(1, this.mercuryCore, this.lighting.mercuryDrift, blend);
    this.anchorVenus();
    this.mercury.copy(this.mercuryCore);
    this.toEncounterPosition(this.mercury);
    this.orbitBlend = MathUtils.smoothstep(shot.cooling, 0.68, 0.98);
    this.lighting.planetBlend = formationPlanetBlend(shot.cooling);
    placeMercuryInAtlas(this.mercury, this.mercuryOrbit, this.sun, this.orbitBlend, this.mercury);

    for (const mesh of this.remnantMeshes.values()) mesh.visible = false;
    for (const source of aftermath.root.children) {
      if (!(source instanceof Mesh) || !source.visible || !source.geometry.hasAttribute("position"))
        continue;
      const surface = source as ImpactSourceMesh;
      const index = surface.userData.impactRemnant;
      const sphere = !surface.material.defines.REMNANT_DENSITY;
      if (sphere && (index === 0 || index === 1)) {
        this.remnantRadii[index] = MathUtils.lerp(
          surface.scale.x * this.scale, this.planetRadii[index], shot.observations,
        );
        if (this.lighting.planetBlend === 1) continue;
      }
      const mesh = this.remnantMeshes.get(surface) ?? this.addRemnant(surface);
      mesh.position.copy(surface.position);
      if (index === 0 || index === 1) mesh.position.add(this.remnantOffsets[index]);
      mesh.scale.copy(surface.scale);
      if (sphere && (index === 0 || index === 1)) {
        // Keep a small separation above the native sphere while both surfaces are drawn.
        const lift = 1 + 0.008 * Math.sin(this.lighting.planetBlend * Math.PI * 0.5);
        mesh.scale.setScalar((this.remnantRadii[index] / this.scale) * lift);
      }
      mesh.visible = true;
    }
    if (this.follow === "mercury") this.focus.copy(this.mercury);
    else this.focus.set(0, 0, 0);
    this.extent = Math.max(aftermath.halfExtent.x, aftermath.halfExtent.y, 0.61) * this.scale;
  }

  private alignRemnant(index: 0 | 1, core: Vector3, drift: Vector3, blend: number) {
    const center = this.aftermath.bodyCenter(index);
    const offset = this.remnantOffsets[index];
    if (blend < 1) {
      this.aftermath.bodyDrift(index, drift);
      alignFormationRemnant(core, center, drift, blend, offset);
    } else {
      core.copy(center);
      offset.set(0, 0, 0);
    }
  }

  private anchorVenus() {
    this.matter.position
      .copy(this.venusCore)
      .applyQuaternion(TO_ECLIPTIC)
      .multiplyScalar(-this.scale);
  }

  private toEncounterPosition(point: Vector3) {
    return point.applyQuaternion(TO_ECLIPTIC).multiplyScalar(this.scale).add(this.matter.position);
  }
}
