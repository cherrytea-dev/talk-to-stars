import { describe, expect, it } from "vitest";

import { getLocalVolumeGalaxyLod } from "./localVolumeGalaxyLod";

const BASE_INPUT = {
  physicalFieldDiameter: 42_000,
  distance: 3_630_000,
  verticalFieldOfViewDegrees: 75,
  viewportHeightPixels: 1_000,
  absoluteBMagnitude: -20.9,
  representation: "observed-cutout" as const,
};

describe("Local Volume galaxy LOD", () => {
  it("keeps Scientific mode at the physical field size and neutral brightness", () => {
    const lod = getLocalVolumeGalaxyLod({ ...BASE_INPUT, visualMode: false });

    expect(lod.sizeMultiplier).toBe(1);
    expect(lod.brightnessMultiplier).toBe(1);
    expect(lod.opacity).toBe(0.72);
    expect(lod.usesVisualSizeProxy).toBe(false);
  });

  it("gives a distant luminous galaxy a bounded Visual footprint and brightness lift", () => {
    const lod = getLocalVolumeGalaxyLod({ ...BASE_INPUT, visualMode: true });
    const displayedPixels = lod.projectedPhysicalDiameterPixels * lod.sizeMultiplier;

    expect(displayedPixels).toBeGreaterThanOrEqual(15.5);
    expect(displayedPixels).toBeLessThanOrEqual(16.1);
    expect(lod.sizeMultiplier).toBeLessThanOrEqual(3.2);
    expect(lod.brightnessMultiplier).toBeCloseTo(1.14);
    expect(lod.opacity).toBe(1);
    expect(lod.usesVisualSizeProxy).toBe(true);
  });

  it("returns continuously to the physical plate once it is readable", () => {
    const lod = getLocalVolumeGalaxyLod({
      ...BASE_INPUT,
      distance: 250_000,
      visualMode: true,
    });

    expect(lod.projectedPhysicalDiameterPixels).toBeGreaterThan(16);
    expect(lod.sizeMultiplier).toBe(1);
    expect(lod.usesVisualSizeProxy).toBe(false);
  });

  it("caps the proxy for extremely distant fields", () => {
    const lod = getLocalVolumeGalaxyLod({
      ...BASE_INPUT,
      distance: 20_000_000,
      visualMode: true,
    });

    expect(lod.sizeMultiplier).toBe(3.2);
  });

  it("keeps records without a published extent as explicit screen-space markers", () => {
    const lod = getLocalVolumeGalaxyLod({
      ...BASE_INPUT,
      physicalFieldDiameter: 1,
      representation: "catalogue-marker",
      visualMode: false,
    });

    expect(lod.projectedPhysicalDiameterPixels).toBe(0);
    expect(lod.sizeMultiplier).toBeGreaterThan(1);
    expect(lod.opacity).toBe(0.76);
  });
});
