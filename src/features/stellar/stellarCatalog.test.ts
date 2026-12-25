import { describe, expect, it } from "vitest";

import {
  getEstimatedStellarRadiusDisplayUnits,
  getEstimatedStellarRadiusSolar,
  getStellarColor,
  getStellarSurfaceColor,
  remapStellarSurfaceLuminance,
  STELLAR_OBJECTS,
} from "./stellarCatalog";

describe("stellar photosphere estimates", () => {
  it("produces finite positive radii for the Gaia neighbourhood sample", () => {
    for (const object of STELLAR_OBJECTS) {
      expect(getEstimatedStellarRadiusSolar(object)).toBeGreaterThan(0);
      expect(Number.isFinite(getEstimatedStellarRadiusDisplayUnits(object))).toBe(true);
    }
  });

  it("keeps nearby red dwarfs smaller than the Sun", () => {
    const proxima = STELLAR_OBJECTS.find((object) => object.name === "Proxima Centauri")!;
    const barnard = STELLAR_OBJECTS.find((object) => object.name === "Barnard's Star")!;
    expect(getEstimatedStellarRadiusSolar(proxima)).toBeLessThan(1);
    expect(getEstimatedStellarRadiusSolar(barnard)).toBeLessThan(1);
  });

  it("lifts Visual surface colours without losing their spectral tint", () => {
    const proxima = STELLAR_OBJECTS.find((object) => object.name === "Proxima Centauri")!;
    const spectral = getStellarColor(proxima);
    const visual = getStellarSurfaceColor(proxima, true);

    expect(visual.r).toBeGreaterThanOrEqual(spectral.r);
    expect(visual.g).toBeGreaterThan(spectral.g);
    expect(visual.b).toBeGreaterThan(spectral.b);
    expect(visual.r).toBeGreaterThan(visual.b);
  });

  it("raises the texture midtones while preserving useful contrast", () => {
    expect(remapStellarSurfaceLuminance(96)).toBe(150);
    expect(remapStellarSurfaceLuminance(0)).toBeGreaterThanOrEqual(72);
    expect(remapStellarSurfaceLuminance(255)).toBeGreaterThan(240);
  });
});
