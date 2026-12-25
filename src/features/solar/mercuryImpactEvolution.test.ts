import { readFileSync } from "node:fs";
import { IcosahedronGeometry } from "three";
import { describe, expect, it } from "vitest";

import {
  impactEvolutionSeeds,
  impactFilmShot,
  impactTimeline,
  impactTimelineAtEvolution,
  impactTimelineAtSolver,
  planetEvolutionState,
  remnantVolumeMorph,
} from "./mercuryImpactEvolution";
import {
  decodeMercuryImpactRun,
  mercuryImpactProgressAt,
  type MercuryImpactRunMetadata,
} from "./mercuryImpactPhysics";

function layeredRun() {
  const root = new URL("../../../public/assets/mercury-impact/", import.meta.url);
  const metadata = JSON.parse(
    readFileSync(new URL("layered.json", root), "utf8"),
  ) as MercuryImpactRunMetadata;
  const binary = Uint8Array.from(readFileSync(new URL("layered.bin", root)));
  return decodeMercuryImpactRun(metadata, binary.buffer);
}

describe("Mercury impact evolution timeline", () => {
  it("preserves every solver seek and holds the last frame throughout the illustrative tail", () => {
    const run = layeredRun();
    for (const hours of run.metadata.snapshotHours!) {
      const progress = mercuryImpactProgressAt(run.metadata, hours);
      const { solver, evolution } = impactTimeline(run, impactTimelineAtSolver(run, progress));
      expect(solver).toBeCloseTo(progress, 10);
      expect(evolution).toBe(0);
    }
    for (const progress of [0.01, 0.24, 0.64, 1]) {
      const { solver, evolution } = impactTimeline(run, impactTimelineAtEvolution(progress));
      expect(solver).toBe(1);
      expect(evolution).toBeCloseTo(progress, 10);
    }
  });

  it("starts with the two mass-centered bound remnants from the final solver frame", () => {
    const run = layeredRun();
    const remnants = impactEvolutionSeeds(run);
    for (const [index, remnant] of remnants.entries()) {
      const count = run.fate.filter((tag) => tag === index).length;
      const mass = run.metadata.massEarthByFateAndMaterial[index].reduce(
        (sum, value) => sum + value,
        0,
      );
      expect(remnant.material).toHaveLength(count);
      expect(remnant.mass).toBeCloseTo(mass, 7);
      expect(remnant.warmth).toBeGreaterThan(0);
      for (let axis = 0; axis < 3; axis++) {
        const moment = remnant.masses.reduce(
          (sum, weight, i) => sum + weight * remnant.positions[i * 3 + axis],
          0,
        );
        expect(moment / remnant.mass).toBeCloseTo(0, 6);
      }
    }
  });

  it("reaches the modern appearance after cooling", () => {
    for (const venus of [true, false]) {
      expect(planetEvolutionState(0, venus)).toEqual({
        rounding: 0,
        heat: 1,
        crust: 0,
        modernMap: 0,
      });
      expect(planetEvolutionState(1, venus)).toEqual({
        rounding: 1,
        heat: 0,
        crust: 1,
        modernMap: 1,
      });
    }
  });

  it("preserves mesh volume when rounding an irregular remnant", () => {
    const geometry = new IcosahedronGeometry(1, 3);
    const position = geometry.getAttribute("position");
    const stretched = new Float32Array(position.array).map(
      (value, i) => value * [1.73, 0.65, 1.09][i % 3],
    );
    const target = 0.96;
    const morph = remnantVolumeMorph(stretched, target);
    for (const mix of [0, 0.1, 0.34, 0.56, 0.78, 0.9, 1]) {
      const scaled = stretched.map((value, i) => {
        const x = i - (i % 3);
        const radius = Math.hypot(stretched[x], stretched[x + 1], stretched[x + 2]);
        return value * (1 + (target / radius - 1) * mix) * morph.scaleAt(mix);
      });
      expect(remnantVolumeMorph(scaled, target).sphereRadius).toBeCloseTo(morph.sphereRadius, 7);
    }
    geometry.dispose();
  });

  it("cuts to debris flight and then cooling while adding observations in the same final shot", () => {
    expect(impactFilmShot(0)).toMatchObject({ kind: "solver", opacity: 1 });
    expect(impactFilmShot(0.044)).toMatchObject({ kind: "solver", opacity: 0 });
    expect(impactFilmShot(0.046)).toMatchObject({ kind: "debris", opacity: 0, debris: 0 });
    expect(impactFilmShot(0.25).debris).toBeGreaterThan(0);
    expect(impactFilmShot(0.455)).toMatchObject({ kind: "debris", opacity: 0, debris: 1 });
    expect(impactFilmShot(0.465)).toMatchObject({ kind: "cooling", opacity: 0 });
    expect(impactFilmShot(0.8)).toMatchObject({ kind: "cooling", opacity: 1, observations: 0 });
    expect(impactFilmShot(1)).toMatchObject({ kind: "cooling", opacity: 1, observations: 1 });
  });

  it("advances Atlas droplets as soon as the last SPH frame is reached", () => {
    expect(impactFilmShot(0).continuousDebris).toBe(0);
    expect(impactFilmShot(0.005).continuousDebris).toBeGreaterThan(0);
    expect(impactFilmShot(0.02).continuousDebris).toBeGreaterThan(impactFilmShot(0.005).continuousDebris);
    expect(impactFilmShot(0.46).continuousDebris).toBe(1);
  });
});
