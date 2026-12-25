import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  impactDebrisSeeds,
  integrateImpactDebris,
  sampleImpactDebris,
} from "../../features/solar/mercuryImpactDebrisFlight";
import {
  impactEvolutionSeeds,
  remnantVolumeMorph,
} from "../../features/solar/mercuryImpactEvolution";

import {
  decodeMercuryImpactRun,
  interpolateMercuryImpactPositions,
  type MercuryImpactRunMetadata,
} from "../../features/solar/mercuryImpactPhysics";
import {
  ImpactDensityField,
  impactCrustReference,
  impactDensityGrid,
  impactParticleVolumes,
  type ImpactDensityGeometry,
} from "./mercuryImpactDensityField";
import { MercuryImpactParticles } from "./mercuryImpactParticles";
import { recenterDebrisClump, splitRemnantSurface } from "./mercuryImpactRemnantGeometry";

const RADIUS = 0.43;
const PARTICLE_SPACING = 0.106;
const SMOOTHING_LENGTH = 0.135;

function spheres(
  centers: readonly number[],
  outlier = false,
  speeds?: readonly number[],
  trackMotion: boolean | "weighted" = false,
) {
  const values: number[] = [];
  const velocities: number[] = [];
  for (const [body, center] of centers.entries()) {
    for (let iz = -4; iz <= 4; iz++) {
      for (let iy = -4; iy <= 4; iy++) {
        for (let ix = -4; ix <= 4; ix++) {
          const x = ix * PARTICLE_SPACING;
          const y = iy * PARTICLE_SPACING;
          const z = iz * PARTICLE_SPACING;
          if (x * x + y * y + z * z >= RADIUS * RADIUS) continue;
          values.push(x + center + 0.021, y + 0.013, z - 0.018);
          velocities.push(speeds?.[body] ?? 0, 0, 0);
        }
      }
    }
  }
  if (outlier) {
    values.push(6.7, 2.1, 0.4);
    velocities.push(0, 0, 0);
  }
  const positions = Float32Array.from(values);
  const count = positions.length / 3;
  const particleHeat = Float32Array.from({ length: count }, (_, i) =>
    trackMotion === "weighted" ? 0.45 + 0.2 * positions[i * 3] + 0.1 * positions[i * 3 + 1] : 0.37,
  );
  const field = new ImpactDensityField(
    new Uint8Array(count),
    new Float32Array(count).fill(PARTICLE_SPACING ** 3),
    SMOOTHING_LENGTH,
    0.059,
    undefined,
    trackMotion,
  );
  const geometry = field.build({
    positions,
    heat: particleHeat,
    velocities: Float32Array.from(velocities),
  });
  field.dispose();
  return { ...geometry, particles: positions, particleHeat };
}

function topology({ positions }: ImpactDensityGeometry) {
  const vertices = new Map<string, number>();
  const edges = new Map<string, number>();
  const parents: number[] = [];
  const find = (vertex: number) => {
    while (parents[vertex] !== vertex) vertex = parents[vertex];
    return vertex;
  };
  const id = (index: number) => {
    const key = Array.from(positions.subarray(index, index + 3), (value) =>
      Math.round(value * 1e5),
    ).join(",");
    const existing = vertices.get(key);
    if (existing !== undefined) return existing;
    const fresh = parents.length;
    vertices.set(key, fresh);
    parents.push(fresh);
    return fresh;
  };
  let volume = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const a = id(i),
      b = id(i + 3),
      c = id(i + 6);
    if (a === b || b === c || c === a) continue;
    parents[find(b)] = find(a);
    parents[find(c)] = find(a);
    for (const [first, second] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const key = first < second ? `${first}/${second}` : `${second}/${first}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.subarray(i, i + 9);
    volume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  return {
    components: new Set(parents.map((_, i) => find(i))).size,
    openEdges: [...edges.values()].filter((count) => count !== 2).length,
    volume: Math.abs(volume),
  };
}

describe("particle density reconstruction", () => {
  it("extracts a closed solid across sparse-grid boundaries with a measured volume", () => {
    const geometry = spheres([0]);
    const measured = topology(geometry);
    const exact = (4 * Math.PI * RADIUS ** 3) / 3;
    expect(measured.components).toBe(1);
    expect(measured.openEdges).toBe(0);
    expect(Math.abs(measured.volume - exact) / exact).toBeLessThan(0.22);
    expect(geometry.state[0]).toBeCloseTo(0.37, 5);
  });

  it("opens a gap and closes it from particle density, leaving a lone ejectum unmeshed", () => {
    const stages = [0.365, 0.73, 0.365].map((distance) =>
      topology(spheres([-distance, distance], true)),
    );
    expect(stages.map(({ components }) => components)).toEqual([1, 2, 1]);
    expect(stages.map(({ openEdges }) => openEdges)).toEqual([0, 0, 0]);
  });

  it("advects detached surfaces independently using their local particle velocities", () => {
    const { positions, velocity } = spheres([-0.73, 0.73], false, [1.4, -1.7]);
    expect(velocity).toHaveLength(positions.length);
    let error = 0;
    for (let i = 0; i < velocity.length; i += 3) {
      const expected = positions[i] < 0 ? 1.4 : -1.7;
      error = Math.max(
        error,
        Math.abs(velocity[i] - expected),
        Math.abs(velocity[i + 1]),
        Math.abs(velocity[i + 2]),
      );
    }
    expect(error).toBeLessThan(0.001);
  });

  it("binds detached surfaces to their own SPH particles across brick boundaries", () => {
    const { positions, particles, motionBinding, motionOrigin } = spheres([-0.73, 0.73], false, undefined, true);
    expect(motionBinding).toHaveLength(positions.length);
    expect(motionOrigin).toHaveLength(positions.length);
    let error = 0;
    let crossBodyBindings = 0;
    for (let i = 0; i < positions.length; i += 3) {
      const [a, b, weight] = motionBinding!.subarray(i, i + 3);
      const first = particles[3 * a];
      const second = particles[3 * b];
      if (Math.sign(first) !== Math.sign(positions[i]) || Math.sign(second) !== Math.sign(positions[i])) {
        crossBodyBindings++;
      }
      error = Math.max(error, Math.abs(motionOrigin![i] - (first * (1 - weight) + second * weight)));
    }
    expect(crossBodyBindings).toBe(0);
    expect(error).toBeLessThan(1e-6);
  });

  it("uses the same weighted particle sample for transport, rest position and heat", () => {
    const { positions, particles, particleHeat, motionBinding, motionOrigin, motionSecondary } = spheres(
      [-0.73, 0.73], false, undefined, "weighted",
    );
    expect(motionOrigin).toHaveLength(positions.length / 3 * 4);
    let maxRestError = 0;
    let maxHeatError = 0;
    let averaged = 0;
    let foreign = 0;
    for (let vertex = 0; vertex < positions.length / 3; vertex++) {
      const start = vertex * 3;
      const [a, b, weight] = motionBinding!.subarray(start, start + 3);
      const [c, d, secondaryWeight, secondaryShare] = motionSecondary!.subarray(vertex * 4, vertex * 4 + 4);
      if (secondaryShare > 0) averaged++;
      for (const index of [a, b, c, d]) {
        if (Math.sign(particles[index * 3]) !== Math.sign(positions[start])) foreign++;
      }
      for (let axis = 0; axis < 3; axis++) {
        const primary = particles[a * 3 + axis] * (1 - weight) + particles[b * 3 + axis] * weight;
        const secondary = particles[c * 3 + axis] * (1 - secondaryWeight) + particles[d * 3 + axis] * secondaryWeight;
        const rest = primary * (1 - secondaryShare) + secondary * secondaryShare;
        maxRestError = Math.max(maxRestError, Math.abs(rest - motionOrigin![vertex * 4 + axis]));
      }
      const primaryHeat = particleHeat[a] * (1 - weight) + particleHeat[b] * weight;
      const secondaryHeat = particleHeat[c] * (1 - secondaryWeight) + particleHeat[d] * secondaryWeight;
      const heat = primaryHeat * (1 - secondaryShare) + secondaryHeat * secondaryShare;
      maxHeatError = Math.max(maxHeatError, Math.abs(heat - motionOrigin![vertex * 4 + 3]));
    }
    expect(averaged).toBeGreaterThan(positions.length / 6);
    expect(foreign).toBe(0);
    expect(maxRestError).toBeLessThan(1e-6);
    expect(maxHeatError).toBeLessThan(1e-6);
  });

  it("reconstructs two incoming protoplanets and one remnant in the computed merger", () => {
    const root = new URL("../../../public/assets/mercury-impact/", import.meta.url);
    const metadata = JSON.parse(
      readFileSync(new URL("merger.json", root), "utf8"),
    ) as MercuryImpactRunMetadata;
    const bytes = Uint8Array.from(readFileSync(new URL("merger.bin", root)));
    const run = decodeMercuryImpactRun(metadata, bytes.buffer);
    const masses = run.masses!;
    const positions = new Float32Array(masses.length * 3);
    const heat = new Float32Array(masses.length);
    const field = new ImpactDensityField(
      run.material,
      impactParticleVolumes(masses, run.material),
      metadata.smoothingLengthKm / 6371,
    );
    const stages = [0, 1].map((progress) => {
      interpolateMercuryImpactPositions(run, progress, positions, heat);
      return topology(field.build({ positions, heat }));
    });
    field.dispose();
    expect(stages.map(({ components }) => components)).toEqual([2, 1]);
    expect(stages.map(({ openEdges }) => openEdges)).toEqual([0, 0]);

    const bound = metadata.massEarthByFateAndMaterial[0];
    expect(masses.reduce((sum, mass) => sum + mass, 0)).toBeCloseTo(0.4, 7);
    expect(bound.reduce((sum, mass) => sum + mass, 0)).toBeGreaterThan(0.39);
    expect(bound[1]).toBeCloseTo(0.06, 8);
    expect(bound[3]).toBeCloseTo(0.06, 8);
    expect(metadata.maxRelativeEnergyDrift).toBeLessThan(1e-4);
    expect(metadata.relativeMomentumDrift).toBeLessThan(1e-8);
  });

  it("maps the original crust of each body to its own skin in the three-layer replay", () => {
    const root = new URL("../../../public/assets/mercury-impact/", import.meta.url);
    const metadata = JSON.parse(
      readFileSync(new URL("layered.json", root), "utf8"),
    ) as MercuryImpactRunMetadata;
    const bytes = Uint8Array.from(readFileSync(new URL("layered.bin", root)));
    const run = decodeMercuryImpactRun(metadata, bytes.buffer);
    const masses = run.masses!;
    const positions = new Float32Array(masses.length * 3);
    const heat = new Float32Array(masses.length);
    const field = new ImpactDensityField(
      run.material,
      impactParticleVolumes(masses, run.material, true),
      metadata.smoothingLengthKm / 6371,
      undefined,
      impactCrustReference(run.positions, run.material, masses),
    );
    interpolateMercuryImpactPositions(run, 0, positions, heat);
    const initial = field.build({ positions, heat });
    field.dispose();
    expect(topology(initial).components).toBe(2);
    const skin = initial.skin!;
    const skinned = [0, 0];
    const total = [0, 0];
    for (let vertex = 0; vertex < initial.positions.length / 3; vertex++) {
      const origin = initial.positions[vertex * 3] < 0 ? 0 : 1;
      total[origin]++;
      const coverage = initial.state[vertex * 3 + 2];
      if (coverage <= 0.06) continue;
      expect(skin[vertex * 4 + 3]).toBeCloseTo(origin, 3);
      if (coverage > 0.25) skinned[origin]++;
    }
    expect(skinned[0]).toBeGreaterThan(total[0] / 2);
    expect(skinned[1]).toBeGreaterThan(total[1] / 2);

    const particles = new MercuryImpactParticles(run);
    particles.setDisplay("density");
    particles.update(0);
    const approach = particles.densityFrame()?.approach;
    expect(approach?.amount).toBe(1);
    expect(approach?.venus.radius).toBeGreaterThan(approach!.mercury.radius);
    expect(approach!.venus.center.distanceTo(approach!.mercury.center)).toBeGreaterThan(
      approach!.venus.radius + approach!.mercury.radius,
    );
    particles.update(0.1);
    expect(particles.densityFrame()?.approach).toBeUndefined();
    particles.dispose();
  });

  it("resolves more triangles without changing the bulk volume of the deep-run approach", () => {
    const root = new URL("../../../public/assets/mercury-impact/", import.meta.url);
    const metadata = JSON.parse(readFileSync(new URL("layered-deep.json", root), "utf8")) as MercuryImpactRunMetadata;
    const run = decodeMercuryImpactRun(
      metadata,
      Uint8Array.from(readFileSync(new URL("layered-deep.bin", root))).buffer,
    );
    const volumes = impactParticleVolumes(run.masses!, run.material, true);
    const positions = new Float32Array(run.material.length * 3);
    const heat = new Float32Array(run.material.length);
    const { smoothingLength, gridSpacing } = impactDensityGrid(metadata);
    interpolateMercuryImpactPositions(run, 0, positions, heat);
    const stages = [0.47 * smoothingLength, gridSpacing].map((spacing) => {
      // The remnant/fine field must preserve composition without approach UVs.
      const field = new ImpactDensityField(run.material, volumes, smoothingLength, spacing);
      const geometry = field.build({ positions, heat });
      field.dispose();
      expect(geometry.skin).toBeUndefined();
      expect(geometry.state.some((value, index) => index % 3 === 2 && value > 0.8)).toBe(true);
      return { ...topology(geometry), triangles: geometry.positions.length / 9 };
    });
    expect(stages.map(({ components }) => components)).toEqual([2, 2]);
    expect(stages[1].triangles).toBeGreaterThan(stages[0].triangles * 1.4);
    expect(stages[1].volume / stages[0].volume).toBeCloseTo(1, 1);
  });

  it("keeps the large detached drop out of the measured radius and gives it an independent path", () => {
    const root = new URL("../../../public/assets/mercury-impact/", import.meta.url);
    const metadata = JSON.parse(
      readFileSync(new URL("layered-size-trial.json", root), "utf8"),
    ) as MercuryImpactRunMetadata;
    const bytes = Uint8Array.from(readFileSync(new URL("layered-size-trial.bin", root)));
    const run = decodeMercuryImpactRun(metadata, bytes.buffer);
    expect(metadata.impactSpeedEscape).toBe(2.95);
    const mercury = impactEvolutionSeeds(run)[1];
    const field = new ImpactDensityField(
      mercury.material,
      impactParticleVolumes(mercury.masses, mercury.material, true),
      metadata.smoothingLengthKm / 6371,
    );
    const [main, drop] = splitRemnantSurface(
      field.build({ positions: mercury.positions, heat: mercury.heat }),
    );
    field.dispose();
    expect(Math.round(remnantVolumeMorph(main.positions, 1).sphereRadius * 6371)).toBe(2526);
    const clump = recenterDebrisClump(drop, mercury)!;
    const { bodies } = impactDebrisSeeds(run, [1, 0.42]);
    const relativeSpeed = Math.hypot(...clump.velocity.map((v, i) => v - bodies[1].velocity[i]));
    expect((relativeSpeed * 6371) / 3600).toBeGreaterThan(1.5);
    const flight = integrateImpactDebris({
      bodies,
      positions: Float64Array.from(clump.position),
      velocities: Float64Array.from(clump.velocity),
      heat: new Float32Array(1),
    });
    const positions = new Float32Array(3);
    const activity = new Float32Array(1);
    sampleImpactDebris(flight, 0.05, positions, activity);
    const motionRelativeToMercury = Math.hypot(
      ...Array.from(
        positions,
        (value, axis) => value - clump.position[axis] - bodies[1].velocity[axis] * 0.1,
      ),
    );
    expect(motionRelativeToMercury).toBeGreaterThan(0.06);
  });
});
