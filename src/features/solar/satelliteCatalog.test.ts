import { describe, expect, it } from "vitest";

import { calculateSolarPositions } from "./jplApproximate";
import { SIMPLIFIED_ORBITS } from "./minorOrbitCatalog";
import { SOLAR_OBJECTS_BY_ID } from "./solarCatalog";
import {
  classifySatelliteClasses,
  getSatelliteSystemRecords,
  IMPORTED_SATELLITE_OBJECTS,
  isCatalogPointSatellite,
  isMajorSatellite,
  isMinorSatellite,
  isSmallBodyInspectionSatellite,
  PLANETARY_SATELLITE_COUNTS,
  SATELLITE_CATALOG_BY_ID,
  SATELLITE_CATALOG_RECORDS,
  SATELLITE_ORBITS,
} from "./satelliteCatalog";

describe("satellite catalog", () => {
  it("pins the complete planetary-satellite snapshot", () => {
    expect(PLANETARY_SATELLITE_COUNTS).toEqual({
      earth: 1,
      mars: 2,
      jupiter: 115,
      saturn: 293,
      uranus: 29,
      neptune: 16,
      pluto: 5,
    });
    expect(SATELLITE_CATALOG_RECORDS).toHaveLength(468);
    expect(getSatelliteSystemRecords("saturn")).toHaveLength(293);
  });

  it("keeps every satellite addressable while separating resolved and batched renderers", () => {
    const ids = SATELLITE_CATALOG_RECORDS.map((record) => record.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(SATELLITE_CATALOG_RECORDS.every((record) => record.systemId === "sun")).toBe(true);
    expect(SATELLITE_CATALOG_BY_ID.get("titan")?.renderTier).toBe("resolved");
    expect(isCatalogPointSatellite("s-2004-s7")).toBe(true);
    expect(isCatalogPointSatellite("titan")).toBe(false);
    expect(IMPORTED_SATELLITE_OBJECTS.every((object) => SOLAR_OBJECTS_BY_ID.has(object.id))).toBe(
      true,
    );
  });

  it("classifies major moons from physical size with a small-system fallback", () => {
    expect(isMajorSatellite("moon")).toBe(true);
    expect(isMajorSatellite("titan")).toBe(true);
    expect(isMajorSatellite("phoebe")).toBe(true);
    expect(isMajorSatellite("phobos")).toBe(true);
    expect(isMajorSatellite("deimos")).toBe(true);
    expect(isMajorSatellite("mk-2")).toBe(true);
    expect(isMajorSatellite("xiangliu")).toBe(true);

    expect(isMinorSatellite("amalthea")).toBe(true);
    expect(isMinorSatellite("pan")).toBe(true);
    expect(isMinorSatellite("nix")).toBe(true);
    expect(isMinorSatellite("namaka")).toBe(true);
    expect(isMinorSatellite("thiazzi")).toBe(true);

    expect(isSmallBodyInspectionSatellite("pan")).toBe(true);
    expect(isSmallBodyInspectionSatellite("s-2004-s7")).toBe(true);
    expect(isSmallBodyInspectionSatellite("titan")).toBe(false);
  });

  it("reuses the same classifier for future planetary systems", () => {
    const classes = new Map(
      classifySatelliteClasses([
        { id: "alpha", systemId: "future", parentId: "planet-a", physicalRadiusKm: 40 },
        { id: "beta", systemId: "future", parentId: "planet-a", physicalRadiusKm: 12 },
        { id: "gamma", systemId: "future", parentId: "planet-a", physicalRadiusKm: 2 },
        { id: "delta", systemId: "future", parentId: "planet-b", physicalRadiusKm: 140 },
        { id: "unknown", systemId: "future", parentId: "planet-b" },
      ]).map((record) => [record.id, record.moonClass]),
    );

    expect(classes).toEqual(
      new Map([
        ["alpha", "major"],
        ["beta", "major"],
        ["gamma", "minor"],
        ["delta", "major"],
        ["unknown", "minor"],
      ]),
    );
  });

  it("includes satellites of dwarf planets and large trans-Neptunian bodies", () => {
    expect(SATELLITE_CATALOG_BY_ID.get("hiiaka")?.parentId).toBe("haumea");
    expect(SATELLITE_CATALOG_BY_ID.get("mk-2")?.parentId).toBe("makemake");
    expect(SATELLITE_CATALOG_BY_ID.get("dysnomia")?.parentId).toBe("eris");
    expect(SATELLITE_CATALOG_BY_ID.get("xiangliu")?.parentId).toBe("gonggong");
    expect(SATELLITE_CATALOG_BY_ID.get("weywot")?.parentId).toBe("quaoar");
    expect(SATELLITE_CATALOG_BY_ID.get("vanth")?.parentId).toBe("orcus");
  });

  it("keeps Haumea's published satellite planes mutually inclined by about 13.4 degrees", () => {
    const hiiaka = SATELLITE_CATALOG_BY_ID.get("hiiaka")?.orbit;
    const namaka = SATELLITE_CATALOG_BY_ID.get("namaka")?.orbit;

    expect(hiiaka).toBeDefined();
    expect(namaka).toBeDefined();
    expect(hiiaka?.ascendingNodeDegrees).toBeCloseTo(206.766, 3);
    expect(namaka?.ascendingNodeDegrees).toBeCloseTo(205.016, 3);
    expect(mutualInclinationDegrees(hiiaka!, namaka!)).toBeCloseTo(13.43, 2);
  });

  it("uses each compact trans-Neptunian system's published reference frame", () => {
    expect(SATELLITE_CATALOG_BY_ID.get("dysnomia")?.orbit).toMatchObject({
      inclinationDegrees: 61.1,
      ascendingNodeDegrees: 139.6,
      referenceFrame: "ecliptic",
    });
    expect(SATELLITE_CATALOG_BY_ID.get("xiangliu")?.orbit).toMatchObject({
      inclinationDegrees: 83.08,
      ascendingNodeDegrees: 31.99,
      referenceFrame: "equatorial",
      framePoleRaDegrees: 0,
      framePoleDecDegrees: 90,
    });
    expect(SATELLITE_CATALOG_BY_ID.get("weywot")?.orbit).toMatchObject({
      inclinationDegrees: 14,
      ascendingNodeDegrees: 1,
      referenceFrame: "ecliptic",
    });
    expect(SATELLITE_CATALOG_BY_ID.get("vanth")?.orbit).toMatchObject({
      inclinationDegrees: 105.03,
      ascendingNodeDegrees: 53.49,
      referenceFrame: "equatorial",
      framePoleRaDegrees: 0,
      framePoleDecDegrees: 90,
    });
    expect(SATELLITE_CATALOG_BY_ID.get("mk-2")?.orbitQuality).toBe("display-reconstruction");
  });

  it("does not let legacy simplified geometry shadow JPL satellite elements", () => {
    const overlaps = Object.keys(SIMPLIFIED_ORBITS)
      .filter((id) => SATELLITE_ORBITS[id])
      .sort();

    expect(overlaps).toEqual(["charon", "hydra", "kerberos", "nix", "styx"]);
  });

  it("produces finite positions for the full snapshot", () => {
    const positions = calculateSolarPositions(new Date("2026-11-09T00:00:00Z"));
    for (const record of SATELLITE_CATALOG_RECORDS) {
      const position = positions.get(record.id);
      expect(position, record.id).toBeDefined();
      expect(position?.every(Number.isFinite), record.id).toBe(true);
    }
  });
});

function mutualInclinationDegrees(
  left: { inclinationDegrees: number; ascendingNodeDegrees: number },
  right: { inclinationDegrees: number; ascendingNodeDegrees: number },
) {
  const radians = Math.PI / 180;
  const leftInclination = left.inclinationDegrees * radians;
  const rightInclination = right.inclinationDegrees * radians;
  const nodeDifference = (left.ascendingNodeDegrees - right.ascendingNodeDegrees) * radians;
  const cosine =
    Math.cos(leftInclination) * Math.cos(rightInclination) +
    Math.sin(leftInclination) * Math.sin(rightInclination) * Math.cos(nodeDifference);
  return (Math.acos(Math.max(-1, Math.min(1, cosine))) / Math.PI) * 180;
}
