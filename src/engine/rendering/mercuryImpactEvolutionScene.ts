import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  Line,
  LineDashedMaterial,
  Mesh,
  Points,
  Quaternion,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from "three";

import {
  impactEvolutionSeeds,
  planetEvolutionState,
  remnantVolumeMorph,
} from "../../features/solar/mercuryImpactEvolution";
import {
  DEBRIS_FLIGHT_HOURS,
  impactDebrisSeeds,
  integrateImpactDebris,
  sampleImpactDebris,
  sampleImpactDebrisBody,
  type ImpactDebrisFlight,
} from "../../features/solar/mercuryImpactDebrisFlight";
import type {
  ImpactParticleFocus,
  MercuryImpactRun,
} from "../../features/solar/mercuryImpactPhysics";
import { SOLAR_OBJECTS_BY_ID } from "../../features/solar/solarCatalog";
import { SOLAR_VISUALS } from "../../features/solar/solarVisualCatalog";
import { impactDensityGrid, impactParticleVolumes } from "./mercuryImpactDensityField";
import { createImpactDebrisMaterial } from "./mercuryImpactDebrisMaterials";
import type { ImpactDensityRequest, ImpactDensityResponse } from "./mercuryImpactDensityWorker";
import { createImpactEvolutionMaterial } from "./mercuryImpactMaterials";
import { recenterDebrisClump, splitRemnantSurface } from "./mercuryImpactRemnantGeometry";

const BODIES = ["venus", "mercury"] as const;
const EARTH_RADIUS_KM = SOLAR_OBJECTS_BY_ID.get("earth")!.physicalRadiusKm!;

function assignSurface(
  geometry: BufferGeometry,
  data: ReturnType<typeof splitRemnantSurface>[number],
) {
  geometry.setAttribute("position", new BufferAttribute(data.positions, 3));
  geometry.setAttribute("normal", new BufferAttribute(data.normals, 3));
  geometry.setAttribute("surfaceState", new BufferAttribute(data.state, 3));
}

export interface ImpactRadiusComparison {
  name: string;
  computedKm: number;
  observedKm: number;
}

export class MercuryImpactEvolutionScene {
  readonly root = new Group();
  readonly focus = new Vector3();
  readonly halfExtent = new Vector3();
  private readonly sphere = new SphereGeometry(1, 96, 64);
  private readonly circle = new BufferGeometry().setFromPoints(
    Array.from({ length: 129 }, (_, i) => {
      const theta = ((i % 128) / 128) * Math.PI * 2;
      return new Vector3(Math.cos(theta), Math.sin(theta), 0);
    }),
  );
  private readonly debris = new Points(new BufferGeometry(), createImpactDebrisMaterial());
  private readonly bodies;
  private readonly fragments: Array<
    NonNullable<ReturnType<typeof recenterDebrisClump>> & {
      mesh: Mesh<BufferGeometry, ReturnType<typeof createImpactEvolutionMaterial>>;
    }
  > = [];
  private readonly worker: Worker | undefined;
  private disposed = false;
  private remaining = BODIES.length + 1;
  private flight: ImpactDebrisFlight | undefined;
  private clumpFlight: ImpactDebrisFlight | undefined;
  private clumpPositions = new Float32Array();
  private clumpActivity = new Float32Array();

  constructor(
    run: MercuryImpactRun,
    private readonly invalidate: () => void,
    private readonly onRadii: (radii: ImpactRadiusComparison[]) => void,
    private readonly flightHours = DEBRIS_FLIGHT_HOURS,
  ) {
    this.root.visible = false;
    this.debris.frustumCulled = false;
    this.debris.visible = false;
    this.root.add(this.debris);
    const seeds = impactEvolutionSeeds(run);
    try {
      this.worker = new Worker(new URL("./mercuryImpactDensityWorker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      this.worker = undefined;
    }
    this.worker?.addEventListener("message", this.receive);
    this.worker?.addEventListener("error", () => this.worker?.terminate());
    const loader = new TextureLoader();
    const deep = run.metadata.version === 5;
    this.bodies = BODIES.map((id, i) => {
      const { positions, heat, material, masses, warmth } = seeds[i];
      const volumes = impactParticleVolumes(masses, material, true);
      const modernRadius = SOLAR_OBJECTS_BY_ID.get(id)!.physicalRadiusKm! / EARTH_RADIUS_KM;
      const initialRadius = Math.cbrt(
        (volumes.reduce((sum, volume) => sum + volume, 0) * 0.75) / Math.PI,
      );
      const texture = loader.load(SOLAR_VISUALS[id].surface!.textureUrl, () => {
        if (this.disposed) return;
        for (const mesh of [density, planet]) mesh.material.uniforms.mapReady.value = 1;
        this.invalidate();
      });
      texture.colorSpace = SRGBColorSpace;
      texture.wrapS = RepeatWrapping;
      const density = new Mesh(
        new BufferGeometry(),
        createImpactEvolutionMaterial(texture, i === 0, true, deep),
      );
      const planet = new Mesh(this.sphere, createImpactEvolutionMaterial(texture, i === 0, false, deep));
      density.userData.impactRemnant = planet.userData.impactRemnant = i;
      const guide = new Line(
        this.circle,
        new LineDashedMaterial({
          color: i === 0 ? 0xf0cd91 : 0x9bd5ed,
          dashSize: 0.036,
          gapSize: 0.024,
          transparent: true,
          opacity: 0,
          depthTest: false,
          depthWrite: false,
        }),
      );
      guide.scale.setScalar(modernRadius);
      guide.computeLineDistances();
      guide.visible = false;
      guide.renderOrder = 20;
      density.frustumCulled = false;
      density.material.uniforms.initialRadius.value = initialRadius;
      planet.material.uniforms.sourceWarmth.value = warmth;
      this.root.add(density, planet, guide);
      this.worker?.postMessage({
        kind: "initialize",
        materials: material,
        volumes,
        ...impactDensityGrid(run.metadata),
      } satisfies ImpactDensityRequest);
      this.worker?.postMessage({
        kind: "frame",
        id: i,
        positions,
        heat,
      } satisfies ImpactDensityRequest);
      return {
        density,
        planet,
        guide,
        texture,
        initialRadius,
        modernRadius,
        seed: seeds[i],
        morph: undefined as ReturnType<typeof remnantVolumeMorph> | undefined,
      };
    });
    this.worker?.postMessage({
      kind: "debris",
      durationHours: this.flightHours,
      seeds: impactDebrisSeeds(
        run,
        this.bodies.map(({ initialRadius }) => initialRadius),
      ),
    } satisfies ImpactDensityRequest);
  }

  update(
    progress: number,
    focus: ImpactParticleFocus,
    observations: number,
    flightProgress?: number,
    retainFlightPositions = false,
  ) {
    this.root.visible = true;
    const flight = flightProgress === undefined ? undefined : this.flight;
    const hours = (flightProgress ?? 0) * this.flightHours;
    this.debris.visible = Boolean(flight);
    if (this.clumpFlight && flightProgress !== undefined) {
      sampleImpactDebris(this.clumpFlight, flightProgress, this.clumpPositions, this.clumpActivity);
    }
    this.fragments.forEach(({ mesh }, i) => {
      mesh.visible = Boolean(flight && this.clumpFlight && this.clumpActivity[i]);
      if (mesh.visible) mesh.position.fromArray(this.clumpPositions, i * 3);
    });
    if (flight && flightProgress !== undefined) {
      const positions = this.debris.geometry.getAttribute("position");
      const activity = this.debris.geometry.getAttribute("particleActivity");
      sampleImpactDebris(
        flight,
        flightProgress,
        positions.array as Float32Array,
        activity.array as Float32Array,
      );
      positions.needsUpdate = true;
      activity.needsUpdate = true;
    }
    this.bodies.forEach((body, i) => {
      const state = planetEvolutionState(flight && !retainFlightPositions ? 0 : progress, i === 0);
      const x = i === 0 ? -0.93 : 1.16;
      const rounding = body.morph ? state.rounding : 1;
      const sphereMix = Math.min(1, Math.max(0, (rounding - 0.88) / 0.12));
      body.planet.position.set(x, 0, 0);
      const activeFlight = retainFlightPositions ? this.flight : flight;
      const trajectory = activeFlight?.bodies[i];
      if (trajectory && activeFlight) {
        const { position, velocity } = trajectory;
        const time = retainFlightPositions && flightProgress === undefined ? this.flightHours : hours;
        if (!sampleImpactDebrisBody(activeFlight, time / this.flightHours, i, body.planet.position)) {
          body.planet.position.set(
            position[0] + velocity[0] * time,
            position[1] + velocity[1] * time,
            position[2] + velocity[2] * time,
          );
        }
      } else if (retainFlightPositions) {
        body.planet.position.fromArray(body.seed.center);
      }
      body.planet.scale.setScalar(body.morph?.sphereRadius || body.initialRadius);
      body.density.position.copy(body.planet.position);
      body.guide.position.copy(body.planet.position);
      body.guide.visible = !flight && observations > 0;
      body.guide.material.opacity = observations * 0.8;
      body.density.scale.setScalar(body.morph?.scaleAt(rounding) ?? 1);
      body.density.visible = sphereMix < 1;
      body.planet.visible = sphereMix > 0 && body.planet.scale.x > 0;
      for (const mesh of [body.density, body.planet]) {
        const { uniforms } = mesh.material;
        uniforms.rounding.value = rounding;
        uniforms.sphereMix.value = sphereMix;
        uniforms.mapMix.value = state.modernMap;
        uniforms.heat.value = state.heat;
        uniforms.crust.value = state.crust;
        uniforms.turnAngle.value = (i === 0 ? -0.34 : 1.15) + progress * (i === 0 ? -0.5 : 1.22);
      }
    });
    const selected =
      focus === "largest"
        ? this.bodies[0]
        : focus === "second" || flight
          ? this.bodies[1]
          : undefined;
    if (selected) {
      this.focus.copy(selected.planet.position);
      this.halfExtent.setScalar(
        flight
          ? Math.max(1.05, selected.planet.scale.x * 1.75)
          : Math.max(selected.planet.scale.x, selected.modernRadius) * 1.08,
      );
    } else {
      const [venus, mercury] = this.bodies;
      const venusExtent = Math.max(venus.planet.scale.x, venus.modernRadius);
      if (retainFlightPositions) {
        this.focus.copy(venus.planet.position).lerp(mercury.planet.position, 0.5);
        this.halfExtent.subVectors(venus.planet.position, mercury.planet.position)
          .multiplyScalar(0.5).set(
            Math.abs(this.halfExtent.x) + venusExtent,
            Math.abs(this.halfExtent.y) + venusExtent,
            Math.abs(this.halfExtent.z) + venusExtent,
          );
      } else {
        const left = venus.planet.position.x - venusExtent;
        const right =
          mercury.planet.position.x + Math.max(mercury.planet.scale.x, mercury.modernRadius);
        this.focus.set((left + right) * 0.5, 0, 0);
        this.halfExtent.set((right - left) * 0.5, venusExtent, venusExtent);
      }
    }
  }

  setRenderView(camera: Quaternion, pixelsPerUnit: number) {
    for (const { guide } of this.bodies) if (guide.visible) guide.quaternion.copy(camera);
    this.debris.material.uniforms.size.value = Math.min(7.5, Math.max(2.7, pixelsPerUnit * 0.078));
  }

  bodyCenter(index: 0 | 1) {
    return this.bodies[index].planet.position;
  }

  bodyDrift(index: 0 | 1, target: Vector3) {
    const { planet, seed } = this.bodies[index];
    return target.subVectors(planet.position, target.fromArray(seed.center));
  }

  debrisGeometry() {
    return this.debris.visible ? this.debris.geometry : undefined;
  }

  dispose() {
    this.disposed = true;
    this.worker?.terminate();
    this.root.removeFromParent();
    this.sphere.dispose();
    this.circle.dispose();
    this.debris.geometry.dispose();
    this.debris.material.dispose();
    for (const { density, planet, texture, guide } of this.bodies) {
      density.geometry.dispose();
      density.material.dispose();
      planet.material.dispose();
      texture.dispose();
      guide.material.dispose();
    }
    for (const { mesh } of this.fragments) mesh.geometry.dispose();
  }

  private receive = ({ data }: MessageEvent<ImpactDensityResponse>) => {
    if (data.kind === "geometry") {
      const body = this.bodies[data.id];
      const [main, ...detached] = splitRemnantSurface(data);
      assignSurface(body.density.geometry, main);
      for (const part of detached) {
        const clump = recenterDebrisClump(part, body.seed);
        if (!clump) continue;
        const mesh = new Mesh(new BufferGeometry(), body.density.material);
        assignSurface(mesh.geometry, part);
        mesh.userData.impactFragmentOrigin = data.id;
        mesh.visible = false;
        mesh.frustumCulled = false;
        this.root.add(mesh);
        this.fragments.push({ ...clump, mesh });
      }
      const morph = remnantVolumeMorph(main.positions, body.initialRadius);
      body.morph = morph.sphereRadius > 0 ? morph : undefined;
      if (this.bodies.every(({ morph }) => morph !== undefined)) {
        this.onRadii(
          this.bodies.map((item, index) => ({
            name: index === 0 ? "Venus" : "Mercury",
            computedKm: item.morph!.sphereRadius * EARTH_RADIUS_KM,
            observedKm: item.modernRadius * EARTH_RADIUS_KM,
          })),
        );
      }
    } else if (data.kind === "debris") {
      this.flight = data.flight;
      const count = data.flight.heat.length;
      const tint = new Color("#827068");
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) colors.set([tint.r, tint.g, tint.b], i * 3);
      const { geometry } = this.debris;
      geometry.setAttribute(
        "position",
        new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage),
      );
      geometry.setAttribute(
        "particleActivity",
        new BufferAttribute(new Float32Array(count), 1).setUsage(DynamicDrawUsage),
      );
      geometry.setAttribute("particleHeat", new BufferAttribute(data.flight.heat, 1));
      geometry.setAttribute("particleColor", new BufferAttribute(colors, 3));
      geometry.setAttribute(
        "particleOpacity",
        new BufferAttribute(new Float32Array(count).fill(0.82), 1),
      );
      geometry.setAttribute(
        "particleScale",
        new BufferAttribute(
          Float32Array.from({ length: count }, (_, i) => 0.44 + ((i * 0.618) % 1) ** 3),
          1,
        ),
      );
    }
    this.remaining--;
    if (this.remaining === 0) {
      this.worker?.terminate();
      if (this.flight && this.fragments.length > 0) {
        this.clumpPositions = new Float32Array(this.fragments.length * 3);
        this.clumpActivity = new Float32Array(this.fragments.length);
        this.clumpFlight = integrateImpactDebris({
          bodies: this.flight.bodies,
          positions: Float64Array.from(this.fragments.flatMap(({ position }) => position)),
          velocities: Float64Array.from(this.fragments.flatMap(({ velocity }) => velocity)),
          heat: new Float32Array(this.fragments.length),
        }, this.flightHours, this.flight.accretion);
      }
    }
    this.invalidate();
  };
}
