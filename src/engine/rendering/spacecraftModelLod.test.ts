import { describe, expect, it } from "vitest";

import {
  getSpacecraftMinimumDiameterPixels,
  getSpacecraftRenderRadius,
  SPACECRAFT_MODEL_LOD_DISTANCE,
  SPACECRAFT_MODEL_PREFETCH_DISTANCE,
  shouldLoadSpacecraftModel,
  shouldShowSpacecraftModel,
} from "./spacecraftModelLod";

describe("spacecraft model LOD", () => {
  it("does not enlarge the three orbital observatories as camera distance grows", () => {
    for (const id of ["iss", "hubble", "jwst"]) {
      expect(getSpacecraftMinimumDiameterPixels(id, 0, true)).toBe(0);
      expect(getSpacecraftMinimumDiameterPixels(id, SPACECRAFT_MODEL_LOD_DISTANCE, true)).toBe(0);
      expect(getSpacecraftMinimumDiameterPixels(id, SPACECRAFT_MODEL_LOD_DISTANCE * 2, false)).toBe(
        0,
      );
    }

    expect(getSpacecraftMinimumDiameterPixels("voyager-1", 0, true)).toBe(72);
    expect(
      getSpacecraftMinimumDiameterPixels("voyager-1", SPACECRAFT_MODEL_LOD_DISTANCE + 1, true),
    ).toBe(6);
  });

  it("keeps unselected BepiColombo small even within the model viewing distance", () => {
    expect(getSpacecraftMinimumDiameterPixels("bepicolombo", 100, false)).toBe(6);
    expect(getSpacecraftMinimumDiameterPixels("bepicolombo", 100, true)).toBe(72);
    expect(getSpacecraftMinimumDiameterPixels("bepicolombo", 0.1, false)).toBe(6);
  });

  it("keeps orbital observatories visible in Scientific without unbounded growth", () => {
    const closeRadius = getSpacecraftRenderRadius({
      id: "iss",
      mode: "true",
      baseRadius: 0.055 / 1_000_000,
      overviewRadius: 0.008,
      distance: 0.08,
      verticalFieldOfViewDegrees: 60,
      viewportHeightPixels: 800,
    });
    const distantRadius = getSpacecraftRenderRadius({
      id: "iss",
      mode: "true",
      baseRadius: 0.055 / 1_000_000,
      overviewRadius: 0.008,
      distance: 100,
      verticalFieldOfViewDegrees: 60,
      viewportHeightPixels: 800,
    });

    expect(closeRadius).toBeGreaterThan(0.003);
    expect(closeRadius).toBeLessThan(0.008);
    expect(distantRadius).toBe(0.008);
    expect(
      getSpacecraftRenderRadius({
        id: "iss",
        mode: "overview",
        baseRadius: 0.008,
        overviewRadius: 0.008,
        distance: 100,
        verticalFieldOfViewDegrees: 60,
        viewportHeightPixels: 800,
      }),
    ).toBe(0.008);
  });

  const nearby = {
    layerVisible: true,
    selected: false,
    distance: SPACECRAFT_MODEL_LOD_DISTANCE,
    diameterPixels: 16,
    loaded: true,
    wasVisible: false,
  };

  it("keeps a subpixel Webb marker at Earth without a request or a cached model draw", () => {
    const webb = { ...nearby, distance: 3, diameterPixels: 0.67 };
    expect(shouldLoadSpacecraftModel(webb)).toBe(false);
    expect(shouldShowSpacecraftModel({ ...webb, wasVisible: true })).toBe(false);
  });

  it("prefetches before switching and keeps the model through small camera reversals", () => {
    const approach = { ...nearby, diameterPixels: 8 };
    expect(shouldLoadSpacecraftModel(approach)).toBe(true);
    expect(shouldShowSpacecraftModel(approach)).toBe(false);
    expect(shouldShowSpacecraftModel({ ...nearby, loaded: false })).toBe(false);
    expect(shouldShowSpacecraftModel(nearby)).toBe(true);
    const retreat = { ...nearby, wasVisible: true, diameterPixels: 10 };
    expect(shouldShowSpacecraftModel(retreat)).toBe(true);
    expect(shouldShowSpacecraftModel({ ...retreat, diameterPixels: 9 })).toBe(false);
    expect(shouldShowSpacecraftModel({ ...retreat, wasVisible: false })).toBe(false);
  });

  it("preserves distance limits and prioritizes selected craft only on a visible layer", () => {
    const far = { ...nearby, distance: SPACECRAFT_MODEL_PREFETCH_DISTANCE + 1 };
    expect(shouldLoadSpacecraftModel(far)).toBe(false);
    expect(
      shouldLoadSpacecraftModel({ ...far, distance: SPACECRAFT_MODEL_PREFETCH_DISTANCE }),
    ).toBe(true);
    const target = { ...far, selected: true, diameterPixels: 1 };
    expect(shouldLoadSpacecraftModel(target)).toBe(true);
    expect(
      shouldShowSpacecraftModel({ ...target, distance: SPACECRAFT_MODEL_LOD_DISTANCE + 1 }),
    ).toBe(false);
    expect(shouldShowSpacecraftModel({ ...target, distance: 2 })).toBe(true);
    const hidden = { ...target, layerVisible: false, distance: 2 };
    expect(shouldLoadSpacecraftModel(hidden)).toBe(false);
    expect(shouldShowSpacecraftModel(hidden)).toBe(false);
  });
});
