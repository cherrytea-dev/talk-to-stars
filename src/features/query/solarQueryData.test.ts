import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SOLAR_OBJECTS } from "../solar/solarCatalog";
import { EXOPLANET_QUERY_DATASET_ID, QUERY_DATASET_ID, validateQueryDataset } from "./queryDataset";
import { executeQuery, planetCountQuery } from "./queryEngine";
import { createSolarQueryData, withSolarQueryData } from "./solarQueryData";

const legacy = JSON.parse(
  readFileSync(
    new URL("../../../public/catalog/query/exoplanets-v1.json", import.meta.url),
    "utf8",
  ),
);
const current = JSON.parse(
  readFileSync(
    new URL("../../../public/catalog/query/planetary-systems-v1.json", import.meta.url),
    "utf8",
  ),
);

describe("Solar System query source", () => {
  it("counts eight canonical planets, excluding moons, dwarf planets and display radii", () => {
    const solar = createSolarQueryData(SOLAR_OBJECTS, "fixture:solar");
    expect(solar.system).toEqual({
      id: "sun",
      name: "Solar System",
      navigable: true,
      catalogued_confirmed_planet_count: 8,
    });
    expect(solar.planets.map((planet) => planet.id).sort()).toEqual(
      ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"].sort(),
    );
    expect(solar.planets.find((planet) => planet.id === "earth")?.radius_earth).toBe(1);
    expect(solar.source.earthRadiusKm).toBe(6371);
    expect(solar.planets.find((planet) => planet.id === "jupiter")?.radius_earth).toBe(
      SOLAR_OBJECTS.find((object) => object.id === "jupiter")!.physicalRadiusKm / 6371,
    );
  });

  it("returns Solar System and KOI-351 for eight planets, preserving the old exoplanet-only result", async () => {
    validateQueryDataset(current);
    validateQueryDataset(legacy);
    const result = await executeQuery(planetCountQuery(8), current);
    expect(result.rows.map((row) => row.id)).toEqual(["nea:system:koi-351", "sun"]);
    expect(result.totalMatched).toBe(2);
    expect("pinnedPlanets" in result.sources && result.sources.pinnedPlanets).toBe(6488);
    expect("localSolar" in result.sources && result.sources.localSolar?.planetCount).toBe(8);
    expect(current.planets).toHaveLength(6496);
    const old = await executeQuery(
      {
        ...planetCountQuery(8),
        scope: {
          mode: "local-only",
          datasets: [EXOPLANET_QUERY_DATASET_ID],
          snapshotId: legacy.snapshotId,
        },
      },
      legacy,
    );
    expect(old.totalMatched).toBe(1);
    expect(legacy.snapshotId).toBe(
      "nea-confirmed-exoplanets@sha256:95721205cdfd0ca170388aeb9b3622cb7ec30acfdf336f7c9cd4be1ceafba23b",
    );
    await expect(executeQuery(planetCountQuery(8), legacy)).rejects.toMatchObject({
      code: "DATASET_UNAVAILABLE",
    });
    expect((await executeQuery(planetCountQuery(4), current)).totalMatched).toBe(82);
    expect((await executeQuery(planetCountQuery(5, "gte"), current)).totalMatched).toBe(45);
  });

  it("rejects duplicate joins and invalid per-source totals", () => {
    const joined = withSolarQueryData(legacy, createSolarQueryData(SOLAR_OBJECTS, "fixture:solar"));
    expect(joined.datasetId).toBe(QUERY_DATASET_ID);
    expect(legacy.sources.localSolar).toBeUndefined();
    expect(() =>
      withSolarQueryData(joined, createSolarQueryData(SOLAR_OBJECTS, "fixture:solar")),
    ).toThrow("joined once");
    expect(() =>
      validateQueryDataset({
        ...current,
        sources: {
          ...current.sources,
          localSolar: { ...current.sources.localSolar, planetCount: 9 },
        },
      }),
    ).toThrow();
  });
});
