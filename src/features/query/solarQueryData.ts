import type { CatalogObject } from "../../catalog/types";
import {
  EXOPLANET_QUERY_DATASET_ID,
  QUERY_DATASET_ID,
  type QueryDataset,
  type SystemQueryRow,
  type PlanetQueryRow,
} from "./queryDataset";

export function createSolarQueryData(objects: readonly CatalogObject[], revision: string) {
  const earth = objects.find((object) => object.id === "earth" && object.type === "planet");
  if (!earth || !(earth.physicalRadiusKm > 0))
    throw new Error("Solar query data requires Earth's physical radius.");
  const planets: PlanetQueryRow[] = objects
    .filter((object) => object.type === "planet")
    .map((object) => {
      if (!(object.physicalRadiusKm > 0))
        throw new Error("Solar query planets require physical radii.");
      return {
        id: object.id,
        system_id: "sun",
        radius_earth: object.physicalRadiusKm / earth.physicalRadiusKm,
      };
    });
  const system: SystemQueryRow = {
    id: "sun",
    name: "Solar System",
    catalogued_confirmed_planet_count: planets.length,
    navigable: true,
  };
  return {
    system,
    planets,
    source: {
      revision,
      planetCount: planets.length,
      earthRadiusKm: earth.physicalRadiusKm,
      sourceUrl: "https://science.nasa.gov/solar-system/planets/",
    },
  };
}

export function withSolarQueryData(
  exoplanets: QueryDataset,
  solar: ReturnType<typeof createSolarQueryData>,
): QueryDataset {
  if (
    exoplanets.datasetId !== EXOPLANET_QUERY_DATASET_ID ||
    exoplanets.sources.localSolar ||
    exoplanets.systems.some((row) => row.id === "sun") ||
    exoplanets.planets.some((row) => solar.planets.some((planet) => planet.id === row.id))
  )
    throw new Error(
      "Solar query source must be joined once to an exoplanet-only catalogue without identity collisions.",
    );
  return {
    ...exoplanets,
    datasetId: QUERY_DATASET_ID,
    snapshotId: "pending",
    sources: { ...exoplanets.sources, localSolar: solar.source },
    systems: [...exoplanets.systems, solar.system],
    planets: [...exoplanets.planets, ...solar.planets],
  };
}
