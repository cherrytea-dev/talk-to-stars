import { SCIENTIFIC_QUERY_CONTRACT_VERSION } from "./scientificQueryContract";

export const EXOPLANET_QUERY_DATASET_ID = "nea-confirmed-exoplanets";
export const QUERY_DATASET_ID = "atlas-planetary-systems";
export type QueryDatasetId = typeof QUERY_DATASET_ID | typeof EXOPLANET_QUERY_DATASET_ID;
export const QUERY_DATASET_SCHEMA_VERSION = 1;

export interface SystemQueryRow {
  id: string;
  name: string;
  catalogued_confirmed_planet_count: number | null;
  navigable: boolean;
}

export interface PlanetQueryRow {
  id: string;
  system_id: string | null;
  radius_earth: number | null;
}

export interface QueryDataset {
  schemaVersion: 1;
  datasetId: QueryDatasetId;
  snapshotId: string;
  sources: {
    retrievedAt: string;
    planetRevision: string;
    hostRevision: string;
    mappingRevision: string;
    contractVersion: number;
    pinnedPlanets: number;
    deferredPlanets: number;
    unresolvedSystems: number;
    localSolar?: {
      revision: string;
      planetCount: number;
      earthRadiusKm: number;
      sourceUrl: string;
    };
  };
  systems: SystemQueryRow[];
  planets: PlanetQueryRow[];
}

export function createQueryDataset(
  audit: {
    systems: {
      id: string;
      hostNames: readonly string[];
      cataloguedConfirmedPlanetCount: number | null;
      navigable: boolean;
    }[];
    planets: { id: string; systemId: string | null; radiusEarth: number | null }[];
  },
  sources: QueryDataset["sources"],
  snapshotId: string,
  datasetId: QueryDatasetId = QUERY_DATASET_ID,
): QueryDataset {
  return {
    schemaVersion: QUERY_DATASET_SCHEMA_VERSION,
    datasetId,
    snapshotId,
    sources,
    systems: audit.systems.map((system) => ({
      id: system.id,
      name: system.hostNames.join(" / "),
      catalogued_confirmed_planet_count: system.cataloguedConfirmedPlanetCount,
      navigable: system.navigable,
    })),
    planets: audit.planets.map((planet) => ({
      id: planet.id,
      system_id: planet.systemId,
      radius_earth: planet.radiusEarth,
    })),
  };
}

export function validateQueryDataset(value: unknown): asserts value is QueryDataset {
  if (!value || typeof value !== "object") throw new Error("Invalid query dataset.");
  const data = value as QueryDataset;
  if (
    data.schemaVersion !== QUERY_DATASET_SCHEMA_VERSION ||
    ![QUERY_DATASET_ID, EXOPLANET_QUERY_DATASET_ID].includes(data.datasetId) ||
    typeof data.snapshotId !== "string" ||
    !data.snapshotId ||
    !Array.isArray(data.systems) ||
    !Array.isArray(data.planets) ||
    data.systems.length > 100_000 ||
    data.planets.length > 100_000
  )
    throw new Error("Unsupported query dataset schema or size.");
  const sources = data.sources;
  if (
    !sources ||
    ![
      sources.retrievedAt,
      sources.planetRevision,
      sources.hostRevision,
      sources.mappingRevision,
    ].every((entry) => typeof entry === "string" && entry.length > 0) ||
    ![
      sources.contractVersion,
      sources.pinnedPlanets,
      sources.deferredPlanets,
      sources.unresolvedSystems,
    ].every((entry) => Number.isSafeInteger(entry) && entry >= 0) ||
    sources.pinnedPlanets + (sources.localSolar?.planetCount ?? 0) !== data.planets.length ||
    sources.contractVersion !== SCIENTIFIC_QUERY_CONTRACT_VERSION ||
    sources.unresolvedSystems !==
      data.systems.filter((row) => row?.catalogued_confirmed_planet_count === null).length
  )
    throw new Error("Invalid query source metadata.");
  if (
    sources.localSolar &&
    (data.datasetId !== QUERY_DATASET_ID ||
      typeof sources.localSolar.revision !== "string" ||
      !sources.localSolar.revision ||
      !Number.isSafeInteger(sources.localSolar.planetCount) ||
      sources.localSolar.planetCount < 0 ||
      !Number.isFinite(sources.localSolar.earthRadiusKm) ||
      sources.localSolar.earthRadiusKm <= 0 ||
      typeof sources.localSolar.sourceUrl !== "string" ||
      !sources.localSolar.sourceUrl ||
      data.planets.filter((planet) => planet.system_id === "sun").length !==
        sources.localSolar.planetCount)
  )
    throw new Error("Invalid local Solar System source metadata.");
  const systemIds = new Set<string>();
  for (const row of data.systems) {
    if (
      !row ||
      typeof row.id !== "string" ||
      !row.id ||
      systemIds.has(row.id) ||
      typeof row.name !== "string" ||
      typeof row.navigable !== "boolean" ||
      !(
        row.catalogued_confirmed_planet_count === null ||
        (Number.isSafeInteger(row.catalogued_confirmed_planet_count) &&
          row.catalogued_confirmed_planet_count >= 0)
      )
    )
      throw new Error("Invalid or duplicate query system.");
    systemIds.add(row.id);
  }
  const planetIds = new Set<string>();
  const counts = new Map<string, number>();
  for (const row of data.planets) {
    if (
      !row ||
      typeof row.id !== "string" ||
      !row.id ||
      planetIds.has(row.id) ||
      !(row.system_id === null || systemIds.has(row.system_id)) ||
      !(
        row.radius_earth === null ||
        (typeof row.radius_earth === "number" &&
          Number.isFinite(row.radius_earth) &&
          row.radius_earth > 0)
      )
    )
      throw new Error("Invalid or duplicate query planet.");
    planetIds.add(row.id);
    if (row.system_id !== null) counts.set(row.system_id, (counts.get(row.system_id) ?? 0) + 1);
  }
  for (const row of data.systems)
    if (
      row.catalogued_confirmed_planet_count !== null &&
      row.catalogued_confirmed_planet_count !== (counts.get(row.id) ?? 0)
    )
      throw new Error("Query pack system count disagrees with its distinct planets.");
}
