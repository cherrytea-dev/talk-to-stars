import { describe, expect, it } from "vitest";

import {
  getGalaxyDistanceLightYears,
  getGalaxyPosition,
  LOCAL_GROUP_OBJECTS,
  LOCAL_GROUP_OBJECTS_BY_ID,
} from "./localGroupCatalog";
import { PARSEC_DISPLAY_UNITS, PARSEC_LIGHT_YEARS } from "../stellar/coordinates";
import { GALACTIC_LANDMARKS_BY_ID, getGalacticLandmarkPosition } from "./galacticLandmarks";

describe("Local Group catalogue", () => {
  it("converts the Clouds' optical diameters from light-years instead of treating them as parsecs", () => {
    const milkyWay = LOCAL_GROUP_OBJECTS_BY_ID.get("milky-way")!;
    for (const [id, lightYears] of [
      ["large-magellanic-cloud", 14_000],
      ["small-magellanic-cloud", 7_000],
    ] as const) {
      const object = LOCAL_GROUP_OBJECTS_BY_ID.get(id)!;
      expect(object.majorDiameterParsecs * PARSEC_LIGHT_YEARS).toBeCloseTo(lightYears, 6);
      expect(object.majorDiameterParsecs / milkyWay.majorDiameterParsecs).toBeLessThan(0.15);
      expect(object.sources.some((source) => source.url.includes("potw2216a"))).toBe(true);
    }
  });

  it("contains unique, finite measured centres", () => {
    expect(new Set(LOCAL_GROUP_OBJECTS.map((object) => object.id)).size).toBe(
      LOCAL_GROUP_OBJECTS.length,
    );
    for (const object of LOCAL_GROUP_OBJECTS) {
      expect(getGalaxyPosition(object).toArray().every(Number.isFinite)).toBe(true);
      expect(object.distanceParsecs).toBeGreaterThan(0);
      expect(object.majorDiameterParsecs).toBeGreaterThan(object.minorDiameterParsecs);
      expect(object.sources.length).toBeGreaterThan(0);
    }
  });

  it("places Andromeda at the documented representative distance", () => {
    const andromeda = LOCAL_GROUP_OBJECTS_BY_ID.get("andromeda-galaxy");
    expect(andromeda).toBeDefined();
    expect(getGalaxyPosition(andromeda!).length()).toBeCloseTo(
      andromeda!.distanceParsecs * PARSEC_DISPLAY_UNITS,
      -2,
    );
    expect(getGalaxyDistanceLightYears(andromeda!)).toBeCloseTo(2_495_096, -2);
  });

  it("uses Sagittarius A* as the single Milky Way centre", () => {
    const milkyWay = LOCAL_GROUP_OBJECTS_BY_ID.get("milky-way");
    const sgrAStar = GALACTIC_LANDMARKS_BY_ID.get("sagittarius-a-star");
    expect(milkyWay).toBeDefined();
    expect(sgrAStar).toBeDefined();
    expect(getGalaxyPosition(milkyWay!).distanceTo(getGalacticLandmarkPosition(sgrAStar!))).toBe(0);
  });
});
