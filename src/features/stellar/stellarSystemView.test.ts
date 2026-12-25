import { describe, expect, it } from "vitest";

import {
  getStellarSystemOverviewArrivalDistance,
  getVisibleStellarComponentIds,
} from "./stellarSystemView";

describe("stellar system overview", () => {
  it("frames the full system with enough room around its outer extent", () => {
    expect(getStellarSystemOverviewArrivalDistance(176.5, 0.043)).toBeCloseTo(617.75, 5);
    expect(getStellarSystemOverviewArrivalDistance(0.06, 0.06)).toBe(2);
  });

  it("uses one stable representative for unresolved components", () => {
    const visible = getVisibleStellarComponentIds(
      [
        { id: "A", screenX: 100, screenY: 100, apparentMagnitude: 8, selected: false },
        { id: "Ba", screenX: 300, screenY: 100, apparentMagnitude: 12, selected: false },
        { id: "Bb", screenX: 301, screenY: 101, apparentMagnitude: 12, selected: false },
      ],
      12,
    );

    expect([...visible]).toEqual(["A", "Ba"]);
  });

  it("keeps a selected close component visible instead of its neighbour", () => {
    const visible = getVisibleStellarComponentIds(
      [
        { id: "Ba", screenX: 300, screenY: 100, apparentMagnitude: 10, selected: false },
        { id: "Bb", screenX: 301, screenY: 101, apparentMagnitude: 12, selected: true },
      ],
      12,
    );

    expect([...visible]).toEqual(["Bb"]);
  });
});
