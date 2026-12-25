import { describe, expect, it } from "vitest";

import {
  ATLAS_LABEL_HEIGHT_PX,
  getAtlasLabelWorldHeight,
  getLocalGroupLabelOpacity,
  getLocalVolumeLabelOpacity,
  getRequiredGalaxyLabelRole,
} from "./atlasLabelPolicy";

describe("atlas label policy", () => {
  it("keeps landmark labels at one screen height across distance and FOV", () => {
    for (const [distance, fov, viewportHeight] of [
      [100, 52, 720],
      [1_000_000, 95, 1_080],
    ] as const) {
      const worldHeight = getAtlasLabelWorldHeight(distance, fov, viewportHeight, "landmark");
      const verticalSpan = 2 * distance * Math.tan((fov * Math.PI) / 360);
      expect((worldHeight / verticalSpan) * viewportHeight).toBeCloseTo(
        ATLAS_LABEL_HEIGHT_PX.landmark,
      );
    }
  });

  it("keeps region labels one step above landmark labels", () => {
    expect(ATLAS_LABEL_HEIGHT_PX.region).toBeGreaterThan(ATLAS_LABEL_HEIGHT_PX.landmark);
  });

  it("shows the Local Group label throughout L6 and its incoming overlap", () => {
    expect(getLocalGroupLabelOpacity("local-volume", 0)).toBe(1);
    expect(getLocalGroupLabelOpacity("local-group", 0.5)).toBeGreaterThan(0.5);
    expect(getLocalGroupLabelOpacity("galaxy-cluster", 1)).toBe(0);
  });

  it("shows Local Volume throughout L7 and fades it in from L6", () => {
    for (const weight of [0, 0.5, 1]) {
      expect(getLocalVolumeLabelOpacity("galaxy-cluster", weight)).toBe(1);
    }
    expect(getLocalVolumeLabelOpacity("local-volume", 0)).toBe(0);
    expect(getLocalVolumeLabelOpacity("local-volume", 0.5)).toBeGreaterThan(0.5);
    expect(getLocalVolumeLabelOpacity("local-volume", 2)).toBe(1);
    expect(getLocalVolumeLabelOpacity("local-volume", -1)).toBe(0);
    expect(getLocalVolumeLabelOpacity("local-group", 1)).toBe(0);
    expect(getLocalVolumeLabelOpacity("supercluster-basin", 1)).toBe(0);
  });

  it("requires a screen-sized Milky Way landmark on L6 independently of selection or distance", () => {
    expect(getRequiredGalaxyLabelRole("milky-way", "local-volume")).toBe("landmark");
    expect(getRequiredGalaxyLabelRole("andromeda-galaxy", "local-volume")).toBeNull();
    expect(getRequiredGalaxyLabelRole("milky-way", "galaxy-cluster")).toBeNull();
    expect(getRequiredGalaxyLabelRole("milky-way", "local-group")).toBeNull();
  });
});
