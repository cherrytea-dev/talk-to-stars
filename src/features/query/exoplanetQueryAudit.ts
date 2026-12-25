import type { ExoplanetHostCatalogRecord } from "../stellar/exoplanetHostCatalog";
import type { NasaExoplanetSourceSnapshot } from "../stellar/nasaExoplanetCatalog";
import { nasaExoplanetExternalId } from "../stellar/nasaExoplanetNormalizer";
import {
  hasEstablishedSystemBoundary,
  SCIENTIFIC_QUERY_CONTRACT_VERSION,
  type SystemMembershipBasis,
} from "./scientificQueryContract";

/** Structural input permits fixtures without loading runtime catalogues or Three.js. */
export type QueryAuditHost = Pick<
  ExoplanetHostCatalogRecord,
  | "id"
  | "name"
  | "systemId"
  | "usesCuratedSystem"
  | "hasPublishedBinaryOrbit"
  | "stellarCount"
  | "hostNature"
> & {
  multipleTopology: Pick<
    NonNullable<ExoplanetHostCatalogRecord["multipleTopology"]>,
    "catalogSystemKey"
  > | null;
  catalogueClassification: Pick<ExoplanetHostCatalogRecord["catalogueClassification"], "category">;
  capabilities: Pick<ExoplanetHostCatalogRecord["capabilities"], "navigable">;
};

export interface QueryAuditPlanet {
  id: string;
  name: string;
  hostId: string | null;
  systemId: string | null;
  membershipBasis: SystemMembershipBasis | "missing-host";
  radiusEarth: number | null;
  /** PSCompPars composite row, not necessarily a directly observed radius. */
  radiusBasis: "source-published" | "missing" | "invalid";
  sourceRowIndices: number[];
}

export interface QueryAuditSystem {
  id: string;
  hostNames: string[];
  planetIds: string[];
  membershipBases: SystemMembershipBasis[];
  listedPlanetCount: number;
  cataloguedConfirmedPlanetCount: number | null;
  navigable: boolean;
}

export function auditExoplanetQueryData(
  source: NasaExoplanetSourceSnapshot,
  hosts: readonly QueryAuditHost[],
  hostSourceRevision: string,
) {
  if (source.schemaVersion !== 1) throw new Error("Unsupported query audit source schema.");
  if (source.hostSnapshotRevision !== hostSourceRevision) {
    throw new Error("Query audit requires the pinned host crosswalk revision.");
  }
  if (source.rows.length !== source.cohort.pinnedPlanets) {
    throw new Error("Query audit source row count differs from its pinned cohort.");
  }
  const columns = ["pl_name", "hostname", "pl_rade"] as const;
  for (const column of columns) {
    if (source.columns.filter((name) => name === column).length !== 1) {
      throw new Error(`Query audit requires exactly one ${column} column.`);
    }
  }
  const hostsByName = new Map(hosts.map((host) => [host.name, host]));
  if (hostsByName.size !== hosts.length) throw new Error("Duplicate NASA host binding.");
  const planetsById = new Map<string, QueryAuditPlanet>();
  source.rows.forEach((values, sourceRowIndex) => {
    if (values.length !== source.columns.length) {
      throw new Error(`Source row ${sourceRowIndex} has an invalid width.`);
    }
    const row = Object.fromEntries(source.columns.map((column, i) => [column, values[i]]));
    if (typeof row.pl_name !== "string" || row.pl_name.trim() === "") {
      throw new Error(`Missing planet identity in source row ${sourceRowIndex}.`);
    }
    if (typeof row.hostname !== "string" || row.hostname.trim() === "") {
      throw new Error(`Missing host identity in source row ${sourceRowIndex}.`);
    }
    // Exact native hostname binds two pinned NASA products; this is not an alias cross-match.
    const host = hostsByName.get(row.hostname);
    if (host && source.columns.includes("sy_snum") && Number(row.sy_snum) !== host.stellarCount) {
      throw new Error(`Source stellar count differs from pinned host binding: ${row.hostname}.`);
    }
    const radius = positivePublishedNumber(row.pl_rade);
    const planet: QueryAuditPlanet = {
      id: nasaExoplanetExternalId(row.pl_name),
      name: row.pl_name,
      hostId: host?.id ?? null,
      systemId: host?.systemId ?? null,
      membershipBasis: host ? membershipBasis(host) : "missing-host",
      radiusEarth: radius.value,
      radiusBasis: radius.basis,
      sourceRowIndices: [sourceRowIndex],
    };
    const previous = planetsById.get(planet.id);
    if (previous) {
      if (
        previous.systemId !== planet.systemId ||
        previous.hostId !== planet.hostId ||
        previous.radiusEarth !== planet.radiusEarth ||
        previous.radiusBasis !== planet.radiusBasis
      ) {
        throw new Error(`Conflicting source rows for ${planet.id}.`);
      }
      previous.sourceRowIndices.push(sourceRowIndex);
    } else planetsById.set(planet.id, planet);
  });

  const planets = [...planetsById.values()].sort((a, b) => a.id.localeCompare(b.id, "en"));
  const systemsById = new Map<string, QueryAuditSystem>();
  for (const host of hosts) {
    const basis = membershipBasis(host);
    const system: QueryAuditSystem = systemsById.get(host.systemId) ?? {
      id: host.systemId,
      hostNames: [],
      planetIds: [],
      membershipBases: [],
      listedPlanetCount: 0,
      cataloguedConfirmedPlanetCount: 0,
      navigable: false,
    };
    system.hostNames.push(host.name);
    if (!system.membershipBases.includes(basis)) system.membershipBases.push(basis);
    system.navigable ||= host.capabilities.navigable;
    if (!hasEstablishedSystemBoundary(basis)) system.cataloguedConfirmedPlanetCount = null;
    systemsById.set(host.systemId, system);
  }
  for (const planet of planets) {
    if (planet.systemId !== null) systemsById.get(planet.systemId)!.planetIds.push(planet.id);
  }
  const systems = [...systemsById.values()].sort((a, b) => a.id.localeCompare(b.id, "en"));
  for (const system of systems) {
    system.hostNames.sort();
    system.membershipBases.sort();
    system.listedPlanetCount = system.planetIds.length;
    if (system.cataloguedConfirmedPlanetCount !== null) {
      system.cataloguedConfirmedPlanetCount = system.listedPlanetCount;
    }
  }
  return { contractVersion: SCIENTIFIC_QUERY_CONTRACT_VERSION, planets, systems };
}

function membershipBasis(host: QueryAuditHost): SystemMembershipBasis {
  if (host.catalogueClassification.category === "unresolved") return "unresolved-host";
  if (host.usesCuratedSystem) return "curated-system";
  if (host.multipleTopology !== null || host.hasPublishedBinaryOrbit) return "catalogue-hierarchy";
  if (host.hostNature === "star" && host.stellarCount === 1) return "source-single-host";
  return "unresolved-multiple";
}

function positivePublishedNumber(raw: unknown): {
  value: number | null;
  basis: QueryAuditPlanet["radiusBasis"];
} {
  if (raw === null || raw === undefined || raw === "") return { value: null, basis: "missing" };
  const value = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(value) && value > 0
    ? { value, basis: "source-published" }
    : { value: null, basis: "invalid" };
}
