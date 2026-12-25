import { describe, expect, it } from "vitest";

import { AU_DISPLAY_UNITS, AU_KM } from "./solarUnits";
import {
  createKuiperPopulation,
  createOortPointClouds,
  ESCAPE_MISSION_SNAPSHOTS,
  getOuterLayerOpacity,
  OORT_MODEL,
  OUTER_SOLAR_OBJECTS,
  usesOuterSolarRegionRenderer,
  VOYAGER_MISSIONS,
} from "./outerSolarSystem";

describe("outer Solar System display models", () => {
  it("builds a deterministic fixed-budget Kuiper population", () => {
    const first = createKuiperPopulation(128, 42);
    const second = createKuiperPopulation(128, 42);

    expect(first).toEqual(second);
    expect(first).toHaveLength(128 * 3);
    expect(radialRangeAu(first).max).toBeGreaterThan(50);
    expect(radialRangeAu(first).max).toBeLessThan(400);
  });

  it("keeps the inferred Oort components within their disclosed broad ranges", () => {
    const clouds = createOortPointClouds(256, 256, 17);
    const inner = radialRangeAu(clouds.inner);
    const outer = radialRangeAu(clouds.outer);

    expect(inner.min).toBeGreaterThanOrEqual(OORT_MODEL.innerMinAu);
    expect(inner.max).toBeLessThanOrEqual(OORT_MODEL.innerMaxAu);
    expect(outer.min).toBeGreaterThanOrEqual(OORT_MODEL.outerMinAu);
    expect(outer.max).toBeLessThanOrEqual(OORT_MODEL.outerMaxAu);
  });

  it("navigates to the Oort Cloud as a centred probability volume, not an inner-edge pin", () => {
    const oort = OUTER_SOLAR_OBJECTS.find((object) => object.id === "oort-inner-edge");

    expect(oort?.physicalPositionKm).toEqual([0, 0, 0]);
    expect(oort?.physicalRadiusKm).toBe(OORT_MODEL.outerMaxAu * AU_KM);
    expect(oort?.overviewRadius).toBe(OORT_MODEL.outerMaxAu * AU_DISPLAY_UNITS);
  });

  it("keeps the heliopause out of the object catalogue", () => {
    expect(OUTER_SOLAR_OBJECTS.some((object) => object.id === "heliopause-nose")).toBe(false);
    expect(usesOuterSolarRegionRenderer("heliopause-nose")).toBe(false);
  });

  it("keeps the dedicated Oort renderer from becoming a body marker", () => {
    expect(usesOuterSolarRegionRenderer("oort-inner-edge")).toBe(true);
    expect(usesOuterSolarRegionRenderer("voyager-1")).toBe(false);
  });

  it("places both Voyager snapshots beyond their measured heliopause crossings", () => {
    for (const mission of VOYAGER_MISSIONS) {
      expect(mission.distanceAu).toBeGreaterThan(mission.heliopauseAu);
      expect(mission.heliopauseAu).toBeGreaterThan(mission.terminationShockAu);
    }
  });

  it("includes all five outward-bound spacecraft at plausible current distances", () => {
    expect(ESCAPE_MISSION_SNAPSHOTS.map((mission) => mission.id)).toEqual([
      "pioneer-10",
      "pioneer-11",
      "new-horizons",
    ]);

    const distanceAu = Object.fromEntries(
      ESCAPE_MISSION_SNAPSHOTS.map((mission) => [
        mission.id,
        Math.hypot(...mission.positionKm) / AU_KM,
      ]),
    );
    expect(distanceAu["pioneer-10"]).toBeCloseTo(142.2, 1);
    expect(distanceAu["pioneer-11"]).toBeCloseTo(118.2, 1);
    expect(distanceAu["new-horizons"]).toBeCloseTo(66.02, 1);
  });

  it("lets Fly to approach every spacecraft closely enough to inspect its model", () => {
    const spacecraft = OUTER_SOLAR_OBJECTS.filter((object) => object.type === "spacecraft");
    expect(spacecraft).toHaveLength(5);
    expect(spacecraft.every((object) => object.arrivalDistanceDisplayUnits === 0.22)).toBe(true);
  });

  it("only displays expensive context layers near their relevant scales", () => {
    expect(getOuterLayerOpacity("heliosphere", 1 * AU_DISPLAY_UNITS)).toBe(0);
    expect(getOuterLayerOpacity("heliosphere", 100 * AU_DISPLAY_UNITS)).toBeGreaterThan(0.9);
    expect(getOuterLayerOpacity("oort", 100 * AU_DISPLAY_UNITS)).toBe(0);
    expect(getOuterLayerOpacity("oort", 5_000 * AU_DISPLAY_UNITS)).toBeGreaterThan(0.9);
  });
});

function radialRangeAu(positions: Float32Array) {
  let min = Number.POSITIVE_INFINITY;
  let max = 0;
  for (let index = 0; index < positions.length; index += 3) {
    const radius = Math.hypot(positions[index], positions[index + 1], positions[index + 2]);
    min = Math.min(min, radius / AU_DISPLAY_UNITS);
    max = Math.max(max, radius / AU_DISPLAY_UNITS);
  }
  return { min, max };
}
