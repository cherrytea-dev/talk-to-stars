import { describe, expect, it } from "vitest";
import { getCrabSupernovaFlash } from "./crabSupernovaFlash";

describe("Crab supernova flash", () => {
  it("rises from darkness to a bounded peak and fades continuously without a second flash", () => {
    let previous = 0;
    for (let day = 0; day <= 5; day += 0.1) {
      const { intensity } = getCrabSupernovaFlash(day);
      expect(intensity).toBeGreaterThanOrEqual(previous);
      expect(intensity).toBeLessThanOrEqual(1);
      previous = intensity;
    }
    expect(getCrabSupernovaFlash(0).intensity).toBe(0);
    expect(getCrabSupernovaFlash(5).intensity).toBe(1);
    previous = 1;
    for (let day = 5; day <= 800; day += 0.25) {
      const { intensity } = getCrabSupernovaFlash(day);
      expect(intensity).toBeLessThanOrEqual(previous);
      expect(intensity).toBeGreaterThanOrEqual(0);
      previous = intensity;
    }
    expect(getCrabSupernovaFlash(23).intensity).toBeGreaterThan(0.6);
    expect(getCrabSupernovaFlash(650).intensity).toBeLessThan(0.0001);
    expect(getCrabSupernovaFlash(730).intensity).toBe(0);
  });

  it("reproduces seeks and keeps optical footprints independent from the growing remnant", () => {
    const peak = getCrabSupernovaFlash(5);
    getCrabSupernovaFlash(600);
    expect(getCrabSupernovaFlash(5)).toEqual(peak);
    expect(getCrabSupernovaFlash(0).fieldGlare).toBe(0);
    expect(peak.fieldGlare).toBeGreaterThan(0.6);
    expect(getCrabSupernovaFlash(7).fieldGlare).toBeLessThan(peak.fieldGlare);
    expect(getCrabSupernovaFlash(8).fieldGlare).toBe(0);
    expect(peak.coreSizeField).toBeGreaterThan(0);
    expect(peak.haloSizeField).toBeGreaterThan(peak.coreSizeField);
    expect(getCrabSupernovaFlash(600).coreSizeField).toBe(peak.coreSizeField);
  });
});
