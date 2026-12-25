import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { integrateImpactDebris, sampleImpactDebris, sampleImpactDebrisBody } from "./mercuryImpactDebrisFlight";

describe("debris flight after the saved collision", () => {
  it("continues a fast fragment outwards in a moving remnant's gravity and stops an incoming track at contact", () => {
    const flight = integrateImpactDebris({
      bodies: [{ position: [0, 0, 0], velocity: [0.1, 0, 0], mass: 0.05, radius: 0.4 }],
      positions: new Float64Array([0.9, 0, 0, -0.9, 0, 0]),
      velocities: new Float64Array([8, 0, 0, 1.5, 0, 0]),
      heat: new Float32Array([0.65, 0.5]),
    });
    const positions = new Float32Array(6);
    const activity = new Float32Array(2);
    sampleImpactDebris(flight, 0, positions, activity);
    expect(positions[0]).toBeCloseTo(0.9, 6);
    expect(positions[3]).toBeCloseTo(-0.9, 6);
    expect([...activity]).toEqual([1, 1]);

    sampleImpactDebris(flight, 1, positions, activity);
    expect(positions[0]).toBeGreaterThan(16);
    expect(positions[0]).toBeLessThan(16.9);
    expect(positions[3]).toBeLessThan(-0.35);
    expect(positions[3]).toBeGreaterThan(-0.4);
    expect([...activity]).toEqual([1, 0]);
  });

  it("keeps a bound fragment moving and removes fallen debris during the longer cooling shot", () => {
    const flight = integrateImpactDebris(
      {
        bodies: [{ position: [0, 0, 0], velocity: [0, 0, 0], mass: 0.8, radius: 0.96 }],
        positions: new Float64Array([1.4, 0, 0, -1.26, 0, 0]),
        velocities: new Float64Array([0, 3.38, 0, 0.45, 0, 0]),
        heat: new Float32Array([0.6, 0.5]),
      },
      6,
    );
    const positions = new Float32Array(6);
    const activity = new Float32Array(2);
    sampleImpactDebris(flight, 2 / 6, positions, activity);
    const earlier = positions.slice(0, 3);
    expect([...activity]).toEqual([1, 0]);
    sampleImpactDebris(flight, 3 / 6, positions, activity);
    const displacement = Math.hypot(...earlier.map((value, i) => value - positions[i]));
    expect(displacement).toBeGreaterThan(1);
    expect(Math.hypot(...positions.slice(0, 3))).toBeCloseTo(1.4, 1);
    expect([...activity]).toEqual([1, 0]);
  });

  it("adds the mass and momentum of returning ejecta to the remnant it strikes", () => {
    const flight = integrateImpactDebris({
      bodies: [
        { position: [0, 0, 0], velocity: [0.1, 0, 0], mass: 0.1, radius: 0.35 },
        { position: [4, 0, 0], velocity: [0, 0, 0], mass: 0.08, radius: 0.25 },
      ],
      positions: new Float64Array([-0.53, 0, 0, 4.65, 0, 0]),
      velocities: new Float64Array([2.5, 0, 0, -1.6, 0, 0]),
      heat: new Float32Array(2),
      particleMass: new Float64Array([0.002, 0.004]),
    }, 0.35);
    const accretion = flight.accretion!;
    expect([...accretion.capturedBy]).toEqual([0, 1]);
    expect(accretion.finalMass[0]).toBeCloseTo(0.102, 12);
    expect(accretion.finalMass[1]).toBeCloseTo(0.084, 12);
    const initialMomentum = 0.1 * 0.1 + 0.002 * 2.5 - 0.004 * 1.6;
    const finalMomentum = accretion.finalVelocity[0] * accretion.finalMass[0] +
      accretion.finalVelocity[3] * accretion.finalMass[1];
    expect(finalMomentum).toBeCloseTo(initialMomentum, 12);
    const position = new Vector3();
    expect(sampleImpactDebrisBody(flight, 0, 0, position)).toBe(true);
    expect(position.x).toBe(0);
    sampleImpactDebrisBody(flight, 1, 0, position);
    expect(position.x).toBeGreaterThan(0.035);
  });

  it("keeps fragment velocity continuous across samples and does not overshoot a turn", () => {
    const flight = {
      frames: new Float32Array([0, 0, 0, 1, 0, 0, 4, 0, 0, 2, 0, 0]),
      stop: new Float32Array([Infinity]),
      heat: new Float32Array(1),
      bodies: [],
      steps: 3,
    };
    const positions = new Float32Array(3);
    const activity = new Float32Array(1);
    const sample = (step: number) => {
      sampleImpactDebris(flight, step / flight.steps, positions, activity);
      return positions[0];
    };
    const epsilon = 0.0005;
    expect(sample(1)).toBe(1);
    expect((sample(1) - sample(1 - epsilon)) / epsilon).toBeCloseTo(
      (sample(1 + epsilon) - sample(1)) / epsilon,
      2,
    );
    expect(sample(2)).toBe(4);
    expect(sample(2 - epsilon)).toBeLessThanOrEqual(4);
    expect(sample(2 + epsilon)).toBeLessThanOrEqual(4);
  });
});
