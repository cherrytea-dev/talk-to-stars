import { describe, expect, it } from "vitest";

import { AU_DISPLAY_UNITS, DISPLAY_UNIT_KM } from "../solar/solarUnits";
import { LIGHT_YEAR_KM, PARSEC_DISPLAY_UNITS } from "../stellar/coordinates";
import type { AtlasLevel } from "./atlasLevels";
import {
  getAtlasScaleFrameLadder,
  getAtlasScaleUnit,
  getDominantAtlasScaleFrameStep,
  isAtlasScaleFrameInsideObject,
} from "./atlasScaleFrame";

describe("Atlas scale-frame ladder", () => {
  it("keeps Visual labels within the KM, AU, and LY unit family", () => {
    expect(getAtlasScaleUnit("body", "overview").label).toBe("KM");
    expect(getAtlasScaleUnit("planetary", "overview").label).toBe("KM");
    expect(getAtlasScaleUnit("solar", "overview")).toEqual({
      label: "AU",
      displayUnitsPerUnit: AU_DISPLAY_UNITS,
    });
  });

  it.each<AtlasLevel>([
    "stellar",
    "galactic",
    "local-group",
    "local-volume",
    "galaxy-cluster",
    "supercluster-basin",
    "nearby-cosmic-web",
    "cosmological-survey",
    "observable-universe",
  ])("uses light years at the %s level in Visual", (level) => {
    expect(getAtlasScaleUnit(level, "overview")).toEqual({
      label: "LY",
      displayUnitsPerUnit: LIGHT_YEAR_KM / DISPLAY_UNIT_KM,
    });
  });

  it("retains conventional KPC and MPC units in Scientific mode", () => {
    expect(getAtlasScaleUnit("stellar", "true").label).toBe("PC");
    expect(getAtlasScaleUnit("galactic", "true").label).toBe("KPC");
    expect(getAtlasScaleUnit("supercluster-basin", "true").label).toBe("MPC");
  });

  it("crossfades adjacent powers of ten without adding intermediate frames", () => {
    const targetPixels = 150;
    const viewportHeight = 1_000;
    const fov = 60;
    const desiredAu = 5;
    const worldUnitsPerPixel = (desiredAu * AU_DISPLAY_UNITS) / targetPixels;
    const distance = (worldUnitsPerPixel * viewportHeight) / (2 * Math.tan((fov * Math.PI) / 360));
    const ladder = getAtlasScaleFrameLadder("solar", distance, fov, viewportHeight, "overview");

    expect(ladder.primary.value).toBe(1);
    expect(ladder.secondary.value).toBe(10);
    expect(ladder.primary.opacity).toBeGreaterThan(0);
    expect(ladder.secondary.opacity).toBeGreaterThan(0);
    expect(ladder.primary.sizeDisplayUnits).toBe(AU_DISPLAY_UNITS);
    expect(ladder.secondary.sizeDisplayUnits).toBe(10 * AU_DISPLAY_UNITS);
  });

  it("uses kilometres below 1 AU in Visual while Scientific retains AU", () => {
    const targetPixels = 150;
    const viewportHeight = 1_000;
    const fov = 60;
    const desiredSize = AU_DISPLAY_UNITS * 0.01;
    const worldUnitsPerPixel = desiredSize / targetPixels;
    const distance = (worldUnitsPerPixel * viewportHeight) / (2 * Math.tan((fov * Math.PI) / 360));
    const visual = getAtlasScaleFrameLadder("solar", distance, fov, viewportHeight, "overview");
    const scientific = getAtlasScaleFrameLadder("solar", distance, fov, viewportHeight, "true");

    expect(visual.primary.label).toBe("1M KM");
    expect(visual.secondary.label).toBe("10M KM");
    expect(scientific.primary.label).toBe("0.01 AU");
  });

  it("hands dominance to the larger frame before selecting the next bracket", () => {
    const ladder = getAtlasScaleFrameLadder(
      "stellar",
      PARSEC_DISPLAY_UNITS * 100,
      60,
      800,
      "overview",
    );
    const dominant = getDominantAtlasScaleFrameStep(ladder);

    expect([ladder.primary, ladder.secondary]).toContain(dominant);
    expect(dominant.opacity).toBeGreaterThanOrEqual(
      dominant === ladder.primary ? ladder.secondary.opacity : ladder.primary.opacity,
    );
  });

  it.each([
    [1, "1 LY", "10 LY"],
    [1_000, "1K LY", "10K LY"],
    [1_000_000, "1M LY", "10M LY"],
    [1_000_000_000, "1B LY", "10B LY"],
  ])("formats and sizes Visual frames in light years at %s LY", (value, primary, secondary) => {
    const lightYearDisplayUnits = LIGHT_YEAR_KM / DISPLAY_UNIT_KM;
    const visual = getAtlasScaleFrameLadder(
      "stellar",
      lightYearDisplayUnits * value * 2,
      60,
      150,
      "overview",
    );

    expect(visual.primary.label).toBe(primary);
    expect(visual.secondary.label).toBe(secondary);
    expect(visual.primary.sizeDisplayUnits).toBe(value * lightYearDisplayUnits);
    expect(visual.secondary.sizeDisplayUnits).toBe(value * 10 * lightYearDisplayUnits);
  });

  it("retains megaparsec frame labels and sizes in Scientific", () => {
    const scientific = getAtlasScaleFrameLadder(
      "supercluster-basin",
      PARSEC_DISPLAY_UNITS * 10_000_000,
      60,
      150,
      "true",
    );

    expect(scientific.primary.label).toBe("10 MPC");
    expect(scientific.primary.sizeDisplayUnits).toBe(10_000_000 * PARSEC_DISPLAY_UNITS);
  });

  it("identifies frames that fit completely inside a visible object", () => {
    expect(isAtlasScaleFrameInsideObject(100_000, 100_000)).toBe(true);
    expect(isAtlasScaleFrameInsideObject(1_000_000, 100_000)).toBe(false);
    expect(isAtlasScaleFrameInsideObject(100_000, 0)).toBe(false);
  });
});
