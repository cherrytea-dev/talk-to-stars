import { describe, expect, it } from "vitest";

import { RichCatalogueCrowdingGrid } from "./richCatalogueCrowding";

describe("rich catalogue crowding grid", () => {
  it("subtracts an isolated star's own density", () => {
    const grid = new RichCatalogueCrowdingGrid(32);
    grid.reset(640, 480);
    grid.add(123.4, 210.8, 0.75);

    expect(grid.sampleNeighbours(123.4, 210.8, 0.75)).toBeCloseTo(0, 6);
  });

  it("reports neighbouring energy without a hard cell-boundary step", () => {
    const left = new RichCatalogueCrowdingGrid(32);
    left.reset(640, 480);
    left.add(31.9, 120, 1);
    left.add(38, 120, 1);

    const right = new RichCatalogueCrowdingGrid(32);
    right.reset(640, 480);
    right.add(32.1, 120, 1);
    right.add(38.2, 120, 1);

    const beforeBoundary = left.sampleNeighbours(31.9, 120, 1);
    const afterBoundary = right.sampleNeighbours(32.1, 120, 1);
    expect(beforeBoundary).toBeGreaterThan(0);
    expect(afterBoundary).toBeGreaterThan(0);
    expect(Math.abs(beforeBoundary - afterBoundary)).toBeLessThan(0.02);
  });
});
