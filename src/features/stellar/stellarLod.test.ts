import { describe, expect, it } from "vitest";

import {
  applyStellarDetailWeight,
  getStellarLod,
  getStellarSystemGlowOpacity,
  isStellarPointInFront,
  projectedStellarDiameterPixels,
  worldSizeForScreenPixels,
} from "./stellarLod";

describe("stellar visual LOD", () => {
  it("keeps unresolved sources as points", () => {
    expect(getStellarLod(0.8)).toMatchObject({
      pointOpacity: 1,
      photosphereOpacity: 0,
      resolved: false,
    });
  });

  it("hands rendering over to the photosphere without double brightness", () => {
    const lod = getStellarLod(4.75);
    expect(lod.pointOpacity + lod.photosphereOpacity).toBeCloseTo(1, 12);
    expect(lod.pointOpacity).toBeCloseTo(0.5, 12);
    expect(lod.resolved).toBe(true);
    expect(getStellarLod(12)).toMatchObject({ pointOpacity: 0, photosphereOpacity: 1 });
  });

  it("cross-fades resolved stars back to points before the galactic level", () => {
    const resolved = getStellarLod(12);
    expect(applyStellarDetailWeight(resolved, 1)).toMatchObject({
      pointOpacity: 0,
      photosphereOpacity: 1,
      resolved: true,
    });
    expect(applyStellarDetailWeight(resolved, 0.5)).toMatchObject({
      pointOpacity: 0.5,
      photosphereOpacity: 0.5,
      resolved: true,
    });
    expect(applyStellarDetailWeight(resolved, 0)).toMatchObject({
      pointOpacity: 1,
      photosphereOpacity: 0,
      resolved: false,
    });
  });

  it("derives projected size from physical radius and camera projection", () => {
    expect(projectedStellarDiameterPixels(1, 10, 60, 1_000)).toBeCloseTo(173.205, 3);
    expect(projectedStellarDiameterPixels(1, 20, 60, 1_000)).toBeCloseTo(86.603, 3);
  });

  it("converts a screen-space marker to world units without a one-unit size spike", () => {
    const worldSize = worldSizeForScreenPixels(2.45, 62, 720, 1.5);

    expect(worldSize).toBeLessThan(0.01);
    expect(projectedStellarDiameterPixels(worldSize / 2, 2.45, 62, 720)).toBeCloseTo(1.5, 10);
  });

  it("culls billboard points before they cross the camera plane", () => {
    expect(isStellarPointInFront(-10, 0.1)).toBe(false);
    expect(isStellarPointInFront(0, 0.1)).toBe(false);
    expect(isStellarPointInFront(0.15, 0.1)).toBe(false);
    expect(isStellarPointInFront(0.21, 0.1)).toBe(true);
  });

  it("fades in the active system glow only after the resolved star becomes distant", () => {
    expect(getStellarSystemGlowOpacity(220)).toBe(0);
    expect(getStellarSystemGlowOpacity(94)).toBeCloseTo(0.5, 10);
    expect(getStellarSystemGlowOpacity(28)).toBe(1);
    expect(getStellarSystemGlowOpacity(2)).toBe(1);
  });
});
