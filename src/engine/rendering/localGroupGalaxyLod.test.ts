import { describe, expect, it } from "vitest";

import { getLocalGroupGalaxyLod } from "./localGroupGalaxyLod";

const BASE = {
  physicalDiameter: 708,
  distance: 459_000,
  verticalFieldOfViewDegrees: 75,
  viewportHeightPixels: 1_000,
  selected: false,
  representation: "published-half-light-model" as const,
};

describe("Local Group galaxy LOD", () => {
  it("preserves the published half-light diameter in Scientific mode", () => {
    const lod = getLocalGroupGalaxyLod({ ...BASE, visualMode: false });
    expect(lod.displayedDiameter).toBe(708);
    expect(lod.usesVisualSizeProxy).toBe(false);
    expect(lod.symbolicMarker).toBe(false);
    expect(lod.brightnessMultiplier).toBe(1);
  });

  it("adds a bounded readability proxy only in Visual mode", () => {
    const lod = getLocalGroupGalaxyLod({ ...BASE, visualMode: true });
    const displayedPixels =
      lod.projectedPhysicalDiameterPixels * (lod.displayedDiameter / BASE.physicalDiameter);
    expect(displayedPixels).toBeGreaterThanOrEqual(9.9);
    expect(lod.displayedDiameter / BASE.physicalDiameter).toBeLessThanOrEqual(16);
    expect(lod.usesVisualSizeProxy).toBe(true);
    expect(lod.brightnessMultiplier).toBeGreaterThan(1);
  });

  it("keeps missing geometry symbolic in both display modes", () => {
    for (const visualMode of [false, true]) {
      const lod = getLocalGroupGalaxyLod({
        ...BASE,
        physicalDiameter: 0,
        representation: "catalogue-marker",
        visualMode,
      });
      expect(lod.projectedPhysicalDiameterPixels).toBe(0);
      expect(lod.symbolicMarker).toBe(true);
      expect(lod.usesVisualSizeProxy).toBe(false);
      expect(lod.displayedDiameter).toBeGreaterThan(0);
    }
  });
});
