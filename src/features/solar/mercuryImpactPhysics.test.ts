import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  decodeMercuryImpactReassembly,
  decodeMercuryImpactRun,
  impactSnapshotInterval,
  interpolateReassemblyPositions,
  interpolateMercuryImpactPositions,
  mercuryImpactProgressAt,
  mercuryImpactReplayHours,
  mercuryImpactReplayProgress,
  mercuryImpactTimeHours,
  reassemblyInterval,
  type MercuryImpactReassemblyMetadata,
  type MercuryImpactRunMetadata,
} from "./mercuryImpactPhysics";

function getRun(name = "physical-run") {
  const metadata = JSON.parse(
    readFileSync(
      new URL(`../../../public/assets/mercury-impact/${name}.json`, import.meta.url),
      "utf8",
    ),
  ) as MercuryImpactRunMetadata;
  const snapshot = readFileSync(
    new URL(`../../../public/assets/mercury-impact/${name}.bin`, import.meta.url),
  );
  return decodeMercuryImpactRun(metadata, Uint8Array.from(snapshot).buffer);
}

function getReassembly() {
  const run = getRun();
  const metadata = JSON.parse(
    readFileSync(
      new URL("../../../public/assets/mercury-impact/reassembly.json", import.meta.url),
      "utf8",
    ),
  ) as MercuryImpactReassemblyMetadata;
  const bytes = readFileSync(
    new URL("../../../public/assets/mercury-impact/reassembly.bin", import.meta.url),
  );
  const reassembly = decodeMercuryImpactReassembly(metadata, Uint8Array.from(bytes).buffer, run);
  return { ...run, reassembly };
}

describe("Mercury impact numerical replay", () => {
  it("preserves signed 24-bit precision without shifting heat or mass data", () => {
    const metadata: MercuryImpactRunMetadata = {
      version: 5,
      particleCount: 1,
      frameCount: 2,
      positionScale: 10000,
      heatReferenceJkg: 10000,
      heatCeilingJkg: 1e7,
      timeStartHours: 0,
      timeEndHours: 8,
      impactAngleDegrees: 34,
      impactSpeedKmS: 25,
      coreMassFraction: 0.3,
      crustMassFraction: 0.1,
      smoothingLengthKm: 700,
      steps: 1,
      maxRelativeEnergyDrift: 0,
      relativeMomentumDrift: 0,
      relativeAngularMomentumDrift: 0,
      massEarthByFateAndMaterial: [[0, 0, 0, 0, 0, 0.25], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]],
      snapshotHours: [0, 8],
      fallbackReferenceHours: 0,
      newlyBoundMassEarth: [0, 0],
      newlyBoundParticles: [0, 0],
    };
    const coordinates = [-8388608, -1500000, -1, 0, 1234567, 8388607];
    const buffer = new ArrayBuffer(26);
    const writer = new DataView(buffer);
    writer.setUint8(0, 5);
    coordinates.forEach((value, i) => {
      writer.setUint16(2 + 3 * i, value & 0xffff, true);
      writer.setInt8(4 + 3 * i, value >> 16);
    });
    writer.setUint8(20, 42);
    writer.setUint8(21, 239);
    writer.setFloat32(22, 0.25, true);
    const run = decodeMercuryImpactRun(metadata, buffer);
    expect(run.positions).toEqual(Int32Array.from(coordinates));
    expect(run.heat).toEqual(Uint8Array.of(42, 239));
    expect(run.masses).toEqual(Float32Array.of(0.25));
    expect(() => decodeMercuryImpactRun(metadata, buffer.slice(0, -1))).toThrow();
  });

  it("decodes and interpolates nonuniform three-layer collision snapshots", () => {
    const run = getRun("layered");
    const { metadata, masses, material } = run;
    const { particleCount, frameCount, snapshotHours, positionScale } = metadata;
    expect(metadata.version).toBe(4);
    expect(metadata.impactAngleDegrees).toBe(34);
    expect(metadata.timeEndHours).toBe(8);
    expect(snapshotHours).toHaveLength(frameCount);
    expect(frameCount).toBeGreaterThan(300);
    const exactMass = [0.51, 0.255, 0.15, 0.075, 0.085, 0.025];
    const totals = new Float64Array(6);
    const assigned = new Float64Array(18);
    material.forEach((tag, i) => {
      totals[tag] += masses![i];
      assigned[run.fate[i] * 6 + tag] += masses![i];
    });
    exactMass.forEach((mass, i) => expect(totals[i]).toBeCloseTo(mass, 7));
    metadata.massEarthByFateAndMaterial
      .flat()
      .forEach((mass, i) => expect(assigned[i]).toBeCloseTo(mass, 7));
    expect(metadata.maxRelativeEnergyDrift).toBeLessThan(0.001);
    expect(metadata.relativeMomentumDrift).toBeLessThan(1e-8);
    expect(metadata.newlyBoundParticles!.reduce((sum, count) => sum + count, 0)).toBeGreaterThan(0);

    const position = new Float32Array(particleCount * 3);
    const velocity = new Float32Array(particleCount * 3);
    const nearContact = impactSnapshotInterval(metadata, 0.1);
    const afterward = impactSnapshotInterval(metadata, 4.5);
    expect(nearContact.span * 3600).toBeCloseTo(18, 8);
    expect(afterward.span).toBeGreaterThan(nearContact.span * 8);
    for (const { first, start, span } of [nearContact, afterward]) {
      const progress = mercuryImpactProgressAt(metadata, start + span * 0.25);
      interpolateMercuryImpactPositions(run, progress, position, undefined, velocity);
      const a = run.positions[first * position.length];
      const b = run.positions[(first + 1) * position.length];
      expect(position[0]).toBe(Math.fround((0.75 * a + 0.25 * b) / positionScale));
      expect(velocity[0] * span).toBeCloseTo((b - a) / positionScale, 7);
    }
  });

  it("uses the saved particle coordinates and interpolates between solver snapshots", () => {
    const run = getRun();
    const { frameCount, particleCount, positionScale } = run.metadata;
    const stride = particleCount * 3;
    const sample = new Float32Array(stride);

    interpolateMercuryImpactPositions(run, 0, sample);
    expect(sample[0]).toBe(run.positions[0] / positionScale);
    interpolateMercuryImpactPositions(run, 0.5 / (frameCount - 1), sample);
    expect(sample[0]).toBeCloseTo((run.positions[0] + run.positions[stride]) / (2 * positionScale));
    interpolateMercuryImpactPositions(run, 1, sample);
    expect(sample[0]).toBe(run.positions[(frameCount - 1) * stride] / positionScale);
    expect(sample.some((value, i) => value !== run.positions[i] / positionScale)).toBe(true);
    expect(
      mercuryImpactTimeHours(run.metadata, mercuryImpactProgressAt(run.metadata, 0)),
    ).toBeCloseTo(0);

    const motion = new Float32Array(stride);
    const dt = (run.metadata.timeEndHours - run.metadata.timeStartHours) / (frameCount - 1);
    for (const [progress, frame] of [
      [0, 0],
      [1, frameCount - 2],
    ]) {
      interpolateMercuryImpactPositions(run, progress, sample, undefined, motion);
      const delta = run.positions[(frame + 1) * stride] - run.positions[frame * stride];
      expect(motion[0] * dt).toBeCloseTo(delta / positionScale, 7);
    }
  });

  it("ships a higher-resolution rerun with the finer cadence and a conserved mass budget", () => {
    const run = getRun("layered-deep");
    const { particleCount, snapshotHours, positionScale } = run.metadata;
    expect(run.metadata.version).toBe(5);
    expect(positionScale).toBe(10000);
    expect(particleCount).toBe(7290);
    expect(snapshotHours).toHaveLength(665);
    for (const [hours, seconds] of [[0, 9], [1, 57.6], [5, 108]]) {
      expect(impactSnapshotInterval(run.metadata, hours).span * 3600).toBeCloseTo(seconds, 6);
    }
    const remaining = run.metadata.massEarthByFateAndMaterial.map((row) =>
      row.reduce((sum, mass) => sum + mass, 0),
    );
    expect(remaining.reduce((sum, mass) => sum + mass, 0)).toBeCloseTo(1.1, 8);
    expect(remaining[0]).toBeGreaterThan(0.7);
    expect(remaining[1]).toBeGreaterThan(0.02);
    expect(remaining[2]).toBeGreaterThan(0.1);
    expect(run.metadata.maxRelativeEnergyDrift).toBeLessThan(0.001);
    expect(run.metadata.relativeMomentumDrift).toBeLessThan(1e-8);
    expect(run.metadata.newlyBoundParticles?.every((count) => count > 0)).toBe(true);
  });

  it.each(["layered-size-trial", "layered-deep"])(
    "keeps %s ejecta velocities continuous across nonuniform SPH sample times",
    (name) => {
    const run = getRun(name);
    const { particleCount, snapshotHours, positionScale } = run.metadata;
    const position = new Float32Array(particleCount * 3);
    const previousVelocity = new Float32Array(position.length);
    const nextVelocity = new Float32Array(position.length);
    for (const hours of [0.48, 3.68, 6.98]) {
      const sample = snapshotHours!.indexOf(hours);
      expect(sample).toBeGreaterThan(0);
      const exact = mercuryImpactProgressAt(run.metadata, hours);
      interpolateMercuryImpactPositions(run, exact, position, undefined, previousVelocity, true);
      const offset = sample * position.length;
      expect(position.every((value, i) =>
        Math.abs(value - Math.fround(run.positions[offset + i] / positionScale)) < 1e-6,
      )).toBe(true);
      const before = mercuryImpactProgressAt(run.metadata, hours - 1e-8);
      const after = mercuryImpactProgressAt(run.metadata, hours + 1e-8);
      interpolateMercuryImpactPositions(run, before, position, undefined, previousVelocity, true);
      interpolateMercuryImpactPositions(run, after, position, undefined, nextVelocity, true);
      expect(previousVelocity.every((value, i) => Math.abs(value - nextVelocity[i]) < 0.01)).toBe(true);
    }
  });

  it("accounts for the initial mass of each material across the final fate bins", () => {
    const run = getRun();
    const rows = run.metadata.massEarthByFateAndMaterial;
    const expected = [0.85 * 0.7, 0.85 * 0.3, 0.25 * 0.7, 0.25 * 0.3];
    for (const [material, initialMass] of expected.entries()) {
      expect(rows.reduce((sum, group) => sum + group[material], 0)).toBeCloseTo(initialMass, 8);
    }
    run.fate.forEach((fate, particle) => {
      expect(rows[fate][run.material[particle]]).toBeGreaterThan(0);
    });
    expect(run.metadata.maxRelativeEnergyDrift).toBeLessThan(0.01);
    expect(run.metadata.relativeMomentumDrift).toBeLessThan(1e-8);
  });

  it("uses a single scrubber for the impact, handoff, first day and seventh day", () => {
    const run = getReassembly();
    const checkpoints = [-0.32, 0, 1, 3.68, 24, 168];
    let precedingProgress = -1;
    for (const hours of checkpoints) {
      const progress = mercuryImpactReplayProgress(run, hours);
      expect(progress).toBeGreaterThan(precedingProgress);
      expect(mercuryImpactReplayHours(run, progress)).toBeCloseTo(hours, 8);
      precedingProgress = progress;
    }
    expect(mercuryImpactReplayHours(run, 1)).toBeCloseTo(168);
  });

  it("preserves handoff membership and transfers debris mass into the remnants thereafter", () => {
    const run = getReassembly();
    const { reassembly } = run;
    const { metadata, fate } = reassembly;
    const n = run.metadata.particleCount;
    const last = metadata.samples.at(-1)!;
    const finalFates = fate.subarray(fate.length - n);
    expect(fate.subarray(0, n)).toEqual(run.fate);
    expect(finalFates.filter((value, i) => value !== run.fate[i])).toHaveLength(
      metadata.capturedParticles,
    );
    expect(metadata.capturedParticles).toBeGreaterThan(0);
    expect(metadata.momentumDrift).toBeLessThan(1e-8);

    const startMass = metadata.samples[0].massEarthByFateAndMaterial;
    const finalMass = last.massEarthByFateAndMaterial;
    for (let material = 0; material < 4; material++) {
      const total = (fates: typeof startMass) =>
        fates.reduce((mass, group) => mass + group[material], 0);
      expect(total(finalMass)).toBeCloseTo(total(startMass), 8);
      expect(finalMass[0][material]).toBeGreaterThanOrEqual(startMass[0][material]);
      expect(finalMass[1][material]).toBeGreaterThanOrEqual(startMass[1][material]);
    }
    const positions = new Float32Array(n * 3);
    const activity = new Float32Array(n);
    interpolateReassemblyPositions(
      reassembly,
      reassemblyInterval(reassembly, last.hours),
      positions,
      activity,
    );
    expect(activity.filter((value) => value > 0)).toHaveLength(
      finalFates.filter((value) => value === 2).length,
    );
  });

  it("carries excess internal energy into the particle replay", () => {
    const run = getRun();
    const { frameCount, particleCount } = run.metadata;
    expect(run.metadata.version).toBe(3);
    expect(particleCount).toBeGreaterThan(3738);
    expect(run.heat).toHaveLength(frameCount * particleCount);
    expect(run.masses).toHaveLength(particleCount);
    expect(run.masses?.reduce((total, mass) => total + mass, 0)).toBeCloseTo(1.1, 7);
    const positions = new Float32Array(particleCount * 3);
    const heat = new Float32Array(particleCount);
    interpolateMercuryImpactPositions(run, 0, positions, heat);
    const before = heat.reduce((max, value) => Math.max(max, value), 0);
    interpolateMercuryImpactPositions(
      run,
      mercuryImpactProgressAt(run.metadata, 0.2),
      positions,
      heat,
    );
    expect(heat.some((value) => value > before + 0.1)).toBe(true);
  });

  it("brings captured debris to the measured surface site before it disappears", () => {
    const run = getReassembly();
    const { reassembly } = run;
    const n = run.metadata.particleCount;
    const hit = reassembly.metadata.captures?.find(({ hours }) => hours > 4);
    expect(reassembly.metadata.version).toBe(2);
    if (!hit) throw new Error("Expected an accretion event after the handoff");
    expect(reassembly.captureByParticle[hit.particle]).toEqual(hit);
    const positions = new Float32Array(n * 3);
    const activity = new Float32Array(n);
    interpolateReassemblyPositions(
      reassembly,
      reassemblyInterval(reassembly, hit.hours - 0.00001),
      positions,
      activity,
    );
    expect(activity[hit.particle]).toBe(1);
    const interval = reassemblyInterval(reassembly, hit.hours);
    interpolateReassemblyPositions(reassembly, interval, positions, activity);
    expect(activity[hit.particle]).toBe(0);
    const origin = interval.before.bodies[hit.body];
    const destination = interval.after.bodies[hit.body];
    for (let axis = 0; axis < 3; axis++) {
      const center =
        origin.center[axis] + (destination.center[axis] - origin.center[axis]) * interval.fraction;
      const radius = origin.radius + (destination.radius - origin.radius) * interval.fraction;
      expect(positions[hit.particle * 3 + axis]).toBeCloseTo(
        center + hit.direction[axis] * radius,
        4,
      );
    }
  });
});
