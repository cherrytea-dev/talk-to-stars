import { describe, expect, it } from "vitest";

import { GaiaScreenIndex } from "./gaiaScreenIndex";
import type { GaiaTileRecord } from "./gaiaTileCatalog";

function record(sourceId: string, magnitude: number): GaiaTileRecord {
  return [sourceId, 0, 0, 0, 0, 0, 10, 0.1, null, null, null, magnitude, 1, null, 0, 0, 1];
}

describe("GaiaScreenIndex", () => {
  it("queries only nearby screen cells and respects the pick radius", () => {
    const index = new GaiaScreenIndex(16);
    const near = record("near", 10);
    const far = record("far", 2);
    index.rebuild([
      { record: near, x: 103, y: 98 },
      { record: far, x: 180, y: 180 },
    ]);

    expect(index.pick(100, 100, 8)?.[0]).toBe("near");
    expect(index.pick(140, 140, 8)).toBeUndefined();
  });

  it("uses magnitude as the stable tie-breaker for overlapping points", () => {
    const index = new GaiaScreenIndex();
    index.rebuild([
      { record: record("faint", 15), x: 50, y: 50 },
      { record: record("bright", 4), x: 50, y: 50 },
    ]);

    expect(index.pick(50, 50)?.[0]).toBe("bright");
  });
});
