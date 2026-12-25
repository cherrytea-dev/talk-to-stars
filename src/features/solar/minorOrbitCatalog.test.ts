import { describe, expect, it } from "vitest";

import { searchNavigatorTree } from "../../catalog/navigatorTree";
import { buildNavigatorTree } from "../../catalog/navigatorTree";
import { calculateSolarPositions } from "./jplApproximate";
import {
  DWARF_PLANET_CANDIDATE_IDS,
  MINOR_SOLAR_OBJECTS,
  SIMPLIFIED_ORBITS,
} from "./minorOrbitCatalog";
import { AU_KM } from "./solarCatalog";

describe("minor Solar System catalog", () => {
  it("keeps 2026 ED138 visibly labeled as a candidate rather than a confirmed dwarf planet", () => {
    const candidate = MINOR_SOLAR_OBJECTS.find((object) => object.id === "2026-ed138");

    expect(candidate).toMatchObject({
      name: "2026 ED138",
      type: "trans-neptunian",
      status: "Derived",
    });
    expect(candidate?.summary).toContain("unconfirmed dwarf-planet candidate");
    expect(candidate?.sources.map((source) => source.label)).toContain(
      "MPC discovery circular 2026-U85",
    );
  });

  it("propagates the candidate on its published inclined outer-system orbit", () => {
    const orbit = SIMPLIFIED_ORBITS["2026-ed138"];
    const position = calculateSolarPositions(new Date("2026-11-08T00:00:00Z")).get("2026-ed138");

    expect(orbit.semimajorAxisKm / AU_KM).toBeCloseTo(43.09, 2);
    expect(orbit.eccentricity).toBeCloseTo(0.139, 3);
    expect(orbit.inclinationDegrees).toBeCloseTo(24.4, 1);
    expect(position).toBeDefined();
    expect(Math.hypot(...position!) / AU_KM).toBeGreaterThan(37);
    expect(Math.hypot(...position!) / AU_KM).toBeLessThan(50);
  });

  it("pins complete JPL ecliptic elements for the four resolved main-belt bodies", () => {
    expect(SIMPLIFIED_ORBITS.ceres).toMatchObject({
      ascendingNodeDegrees: 80.24862682043221,
      argumentOfPeriapsisDegrees: 73.29421453021587,
      meanAnomalyDegreesAtEpoch: 274.4193463761342,
      epochJulianDate: 2_461_200.5,
    });
    expect(SIMPLIFIED_ORBITS.pallas).toMatchObject({
      ascendingNodeDegrees: 172.8866193357694,
      argumentOfPeriapsisDegrees: 310.9699161652136,
    });
    expect(SIMPLIFIED_ORBITS.vesta).toMatchObject({
      ascendingNodeDegrees: 103.701293265032,
      argumentOfPeriapsisDegrees: 151.4686478221564,
    });
    expect(SIMPLIFIED_ORBITS.hygiea).toMatchObject({
      ascendingNodeDegrees: 283.1198927508594,
      argumentOfPeriapsisDegrees: 312.4242387344704,
    });
  });

  it("groups the new object with the five largest near-certain Brown candidates", () => {
    expect([...DWARF_PLANET_CANDIDATE_IDS]).toEqual([
      "gonggong",
      "quaoar",
      "sedna",
      "orcus",
      "mani",
      "2026-ed138",
    ]);

    const result = searchNavigatorTree(buildNavigatorTree("solar", "all"), "2026 ED138");

    expect(result).toHaveLength(1);
    expect(result[0].breadcrumb).toEqual(["Solar System", "Dwarf-planet candidates", "2026 ED138"]);
  });

  it("does not duplicate candidates in the generic small-body group", () => {
    const tree = buildNavigatorTree("solar", "all");
    const candidateGroup = tree[0].children.find(
      (node) => node.id === "solar:group:dwarf-planet-candidates",
    );
    const smallBodyGroup = tree[0].children.find((node) => node.id === "solar:group:small-bodies");

    expect(candidateGroup?.children.map((node) => node.label)).toEqual([
      "Gonggong",
      "Quaoar",
      "Sedna",
      "Orcus",
      "Máni",
      "2026 ED138",
    ]);
    expect(
      smallBodyGroup?.children.some(
        (node) => node.kind === "object" && DWARF_PLANET_CANDIDATE_IDS.has(node.entity.id),
      ),
    ).toBe(false);
  });
});
