import { describe, expect, it } from "vitest";

import { buildCosmicWebMorphologyPrototype } from "./cosmicWebMorphologyPrototype";

const fixture = {
  seed: 42,
  scales: [
    {
      nucleusCount: 18,
      candidateCount: 20_000,
      filamentThreshold: 0.16,
      nodeThreshold: 0.17,
      wallThreshold: 0.04,
      wallSampleRate: 0.5,
      farRetention: 0.5,
    },
  ],
} as const;

describe("cosmic web morphology prototype", () => {
  it("keeps a dense two-scale hierarchy for visual comparison", () => {
    const prototype = buildCosmicWebMorphologyPrototype();
    const walls = prototype.wallPositions.length / 3;
    const filaments = prototype.filamentPositions.length / 3;
    const nodes = prototype.nodePositions.length / 3;

    expect(prototype.scaleCount).toBe(2);
    expect(walls + filaments + nodes).toBeGreaterThan(40_000);
    expect(filaments).toBeGreaterThan(walls);
    expect(nodes).toBeGreaterThan(5_000);
  });

  it("is deterministic and exposes walls, filaments and nodes", () => {
    const first = buildCosmicWebMorphologyPrototype(fixture);
    const second = buildCosmicWebMorphologyPrototype(fixture);

    expect(first.wallPositions).toEqual(second.wallPositions);
    expect(first.filamentPositions).toEqual(second.filamentPositions);
    expect(first.nodePositions).toEqual(second.nodePositions);
    expect(first.wallPositions.length).toBeGreaterThan(300);
    expect(first.filamentPositions.length).toBeGreaterThan(300);
    expect(first.nodePositions.length).toBeGreaterThan(30);
  });

  it("keeps every morphology sample inside the normalized light-cone volume", () => {
    const prototype = buildCosmicWebMorphologyPrototype(fixture);
    for (const positions of [
      prototype.wallPositions,
      prototype.filamentPositions,
      prototype.nodePositions,
    ]) {
      for (let index = 0; index < positions.length; index += 3) {
        expect(
          Math.hypot(positions[index], positions[index + 1], positions[index + 2]),
        ).toBeLessThan(0.986);
      }
    }
  });
});
