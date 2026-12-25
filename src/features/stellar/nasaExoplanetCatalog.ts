import { GAIA14_PLANET, GAIA14_TOTAL_MASS } from "./gaia14";
import snapshotJson from "./data/nasaExoplanetCatalog.snapshot.json";

import {
  EXOPLANET_SNAPSHOT_SCHEMA_VERSION,
  evaluateExoplanetSnapshot,
  type ExoplanetAdmissionContext,
  type ExoplanetCatalogSnapshot,
  type ExoplanetRejectionReason,
} from "./exoplanetImportPolicy";
import {
  EXOPLANET_HOST_CATALOG,
  EXOPLANET_HOSTS_BY_NAME,
  EXOPLANET_CELESTIAL_TOPOLOGY_REGISTRY,
} from "./exoplanetHostCatalog";
import {
  nasaExoplanetExternalId,
  normalizeNasaPsCompParsRow,
  type NasaPsCompParsRow,
} from "./nasaExoplanetNormalizer";
import { ALL_KNOWN_EXOPLANETS } from "./stellarSystemCatalog";
import { multipleTopologyCentreKey } from "./exoplanetMultipleTopologyCatalog";

export const NASA_EXOPLANET_SOURCE_SNAPSHOT_SCHEMA_VERSION = 1;

export interface NasaExoplanetSourceSnapshot {
  schemaVersion: typeof NASA_EXOPLANET_SOURCE_SNAPSHOT_SCHEMA_VERSION;
  retrievedAt: string;
  sourceRevision: string;
  sourceUrl: string;
  hostSnapshotRevision: string;
  cohort: {
    pinnedPlanets: number;
    sourcePlanets: number;
    deferredNewPlanets: readonly { name: string; hostName: string }[];
  };
  columns: readonly string[];
  rows: readonly (readonly (string | number | null)[])[];
}

export const NASA_EXOPLANET_SOURCE_SNAPSHOT =
  snapshotJson as unknown as NasaExoplanetSourceSnapshot;

const candidates = NASA_EXOPLANET_SOURCE_SNAPSHOT.rows.map((values) => {
  const row = decodeRow(NASA_EXOPLANET_SOURCE_SNAPSHOT.columns, values);
  if (row.pl_name === GAIA14_PLANET) {
    // PSCompPars quotes the reflex a_p. Let the model derive the relative orbit.
    row.pl_orbsmax = null;
    row.st_mass = GAIA14_TOTAL_MASS;
  }
  const hostName = requiredText(row.hostname, "hostname");
  const host = EXOPLANET_HOSTS_BY_NAME.get(hostName);
  const resolvedCentre = getResolvedMultipleCentre(host);
  return normalizeNasaPsCompParsRow(row, {
    matchedHostObjectId: host?.id ?? null,
    matchedOrbitCentreId: resolvedCentre?.key ?? host?.systemId ?? null,
    matchedOrbitCentreKind: resolvedCentre?.kind,
    sourceUrl: NASA_EXOPLANET_SOURCE_SNAPSHOT.sourceUrl,
  });
});

export const NASA_EXOPLANET_CATALOG_SNAPSHOT: ExoplanetCatalogSnapshot = {
  schemaVersion: EXOPLANET_SNAPSHOT_SCHEMA_VERSION,
  retrievedAt: NASA_EXOPLANET_SOURCE_SNAPSHOT.retrievedAt,
  sourceRevision: NASA_EXOPLANET_SOURCE_SNAPSHOT.sourceRevision,
  candidates,
};

export const NASA_EXOPLANET_ADMISSION_CONTEXT = createAdmissionContext();
export const NASA_EXOPLANET_ADMISSION_REPORT = evaluateExoplanetSnapshot(
  NASA_EXOPLANET_CATALOG_SNAPSHOT,
  NASA_EXOPLANET_ADMISSION_CONTEXT,
);

export const NASA_EXOPLANET_ADMISSION_SUMMARY = Object.freeze({
  sourcePlanets: NASA_EXOPLANET_SOURCE_SNAPSHOT.cohort.sourcePlanets,
  pinnedPlanets: NASA_EXOPLANET_CATALOG_SNAPSHOT.candidates.length,
  deferredNewPlanets: NASA_EXOPLANET_SOURCE_SNAPSHOT.cohort.deferredNewPlanets.length,
  additions: NASA_EXOPLANET_ADMISSION_REPORT.additions.length,
  rejected: NASA_EXOPLANET_ADMISSION_REPORT.rejected.length,
  rejectionReasons: countRejectionReasons(),
  visualizationBasis: countValues(
    NASA_EXOPLANET_ADMISSION_REPORT.additions.map((planet) => planet.visualizationBasis),
  ),
});

function createAdmissionContext(): ExoplanetAdmissionContext {
  const eligibleHosts = EXOPLANET_HOST_CATALOG.filter(
    (host) => host.capabilities.automaticPlanetImportEligible,
  );
  return {
    existingExternalIds: new Set(
      ALL_KNOWN_EXOPLANETS.filter((planet) => !planet.fictional).map((planet) =>
        nasaExoplanetExternalId(planet.name),
      ),
    ),
    hostsByObjectId: new Map(
      eligibleHosts.map((host) => [
        host.id,
        {
          objectId: host.objectId ?? host.id,
          systemId: host.systemId,
          nature: host.hostNature,
        },
      ]),
    ),
    orbitCentresByObjectId: new Map(
      eligibleHosts.flatMap((host) => {
        const resolvedCentre = getResolvedMultipleCentre(host);
        return [
          [
            host.systemId,
            {
              objectId: host.systemId,
              systemId: host.systemId,
              kind: "system-barycentre" as const,
            },
          ],
          ...(resolvedCentre
            ? [
                [
                  resolvedCentre.key,
                  {
                    objectId: resolvedCentre.nodeId,
                    systemId: host.systemId,
                    kind: resolvedCentre.kind,
                  },
                ] as const,
              ]
            : []),
        ] as const;
      }),
    ),
  };
}

function getResolvedMultipleCentre(host: (typeof EXOPLANET_HOST_CATALOG)[number] | undefined) {
  const centre = host?.multipleTopology?.resolvedPlanetCentre;
  if (!host || !centre?.nodeId || centre.kind === "unknown") return undefined;
  if (host.usesCuratedSystem) {
    // The curated graph uses canonical object IDs rather than MSC node IDs.
    // A resolved circumstellar host must not fall back to the whole triple's barycentre.
    const node = EXOPLANET_CELESTIAL_TOPOLOGY_REGISTRY.systemsById
      .get(host.systemId)
      ?.nodes.find(
        (candidate) => candidate.kind === "body" && candidate.objectId === host.objectId,
      );
    return centre.kind === "stellar-component" &&
      !host.hasCircumbinaryPlanet &&
      host.objectId &&
      node
      ? { key: host.objectId, nodeId: node.id, kind: "stellar-component" as const }
      : undefined;
  }
  return {
    key: multipleTopologyCentreKey(host.systemId, centre.nodeId),
    nodeId: centre.nodeId,
    kind: centre.kind,
  };
}

function decodeRow(columns: readonly string[], values: readonly (string | number | null)[]) {
  return Object.fromEntries(
    columns.map((column, index) => [column, values[index] ?? null]),
  ) as NasaPsCompParsRow;
}

function requiredText(value: unknown, column: string) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`NASA exoplanet snapshot row is missing ${column}.`);
  }
  return value;
}

function countRejectionReasons() {
  const counts = new Map<ExoplanetRejectionReason, number>();
  for (const rejection of NASA_EXOPLANET_ADMISSION_REPORT.rejected) {
    for (const reason of rejection.reasons) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  return Object.fromEntries([...counts].sort(([left], [right]) => left.localeCompare(right)));
}

function countValues(values: readonly string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return Object.fromEntries([...counts].sort(([left], [right]) => left.localeCompare(right)));
}
