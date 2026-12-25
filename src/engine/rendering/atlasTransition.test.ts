import { describe, expect, it } from "vitest";

import {
  ATLAS_BLEND_END_DISTANCE,
  ATLAS_BLEND_START_DISTANCE,
  atlasBlendForDistance,
  dampAtlasBlend,
  dampAtlasTransition,
  getAtlasSkyOpacities,
  mix,
} from "./atlasTransition";

describe("atlas transition", () => {
  it("keeps the endpoints stable and blends monotonically in log distance", () => {
    expect(atlasBlendForDistance(0)).toBe(0);
    expect(atlasBlendForDistance(ATLAS_BLEND_START_DISTANCE)).toBe(0);
    expect(atlasBlendForDistance(ATLAS_BLEND_END_DISTANCE)).toBe(1);

    const samples = [180_000, 270_000, 450_000, 800_000, 1_500_000, 3_000_000].map((distance) =>
      atlasBlendForDistance(distance),
    );
    expect(samples).toEqual([...samples].sort((left, right) => left - right));
    expect(samples[2]).toBeGreaterThan(0);
    expect(samples[4]).toBeLessThan(1);
  });

  it("uses the geometric midpoint for a half-progress log-distance blend", () => {
    const midpoint = Math.sqrt(ATLAS_BLEND_START_DISTANCE * ATLAS_BLEND_END_DISTANCE);
    expect(atlasBlendForDistance(midpoint)).toBeCloseTo(0.5, 10);
  });

  it("damps without overshoot and converges independently of frame subdivision", () => {
    const oneStep = dampAtlasBlend(0, 1, 1);
    let manySteps = 0;
    for (let index = 0; index < 60; index += 1) {
      manySteps = dampAtlasBlend(manySteps, 1, 1 / 60);
    }

    expect(oneStep).toBeGreaterThan(0);
    expect(oneStep).toBeLessThan(1);
    expect(manySteps).toBeCloseTo(oneStep, 10);
  });

  it("damps every boundary through the shared transition contract", () => {
    const next = dampAtlasTransition(
      {
        from: "stellar",
        to: "galactic",
        progress: 0,
        fromWeight: 1,
        toWeight: 0,
      },
      1,
      0.22,
    );

    expect(next.from).toBe("stellar");
    expect(next.to).toBe("galactic");
    expect(next.progress).toBeCloseTo(dampAtlasBlend(0, 1, 0.22), 12);
    expect(next.progress).toBeGreaterThan(0);
    expect(next.progress).toBeLessThan(1);
    expect(next.fromWeight + next.toWeight).toBeCloseTo(1, 10);
  });

  it("clamps display interpolation", () => {
    expect(mix(1, 0.28, -1)).toBe(1);
    expect(mix(1, 0.28, 0.5)).toBeCloseTo(0.64, 10);
    expect(mix(1, 0.28, 2)).toBeCloseTo(0.28, 10);
  });

  it("cross-fades the Gaia sky into the deep L4/L5 background", () => {
    expect(getAtlasSkyOpacities(true, 0, 0)).toEqual({ gaiaSky: 1, deepSpace: 0 });
    expect(getAtlasSkyOpacities(true, 1, 0)).toEqual({ gaiaSky: 0.62, deepSpace: 0 });

    const overlap = getAtlasSkyOpacities(true, 1, 0.5);
    expect(overlap.gaiaSky).toBeCloseTo(0.31, 10);
    expect(overlap.deepSpace).toBeCloseTo(0.5, 10);

    expect(getAtlasSkyOpacities(true, 1, 1)).toEqual({ gaiaSky: 0, deepSpace: 1 });
    expect(getAtlasSkyOpacities(false, 1, 1)).toEqual({ gaiaSky: 0, deepSpace: 0.78 });
  });
});
