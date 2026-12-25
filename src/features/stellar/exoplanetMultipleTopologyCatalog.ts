import snapshotJson from "./data/exoplanetMultipleTopology.snapshot.json";

import type { SystemOrbitRelation, SystemTopologyNode } from "../celestial/celestialSystemTopology";
import type { ExoplanetOrbitCentreKind } from "./exoplanetImportPolicy";

export const EXOPLANET_MULTIPLE_TOPOLOGY_SCHEMA_VERSION = 2;

export type ExoplanetMultipleTopologyMatchBasis =
  "gaia-dr3" | "hip" | "hd" | "identifier" | "position";

export interface ExoplanetResolvedPlanetCentre {
  kind: Exclude<ExoplanetOrbitCentreKind, "host-object" | "planet">;
  nodeId: string | null;
  basis: string;
}

export interface ExoplanetMultipleComponentProperties {
  nodeId: string;
  spectralType?: string;
  massSolar?: number;
  apparentMagnitude?: number;
  magnitudeBand?: "Gaia G" | "Johnson V";
}

export interface ExoplanetMultipleTopologyRecord {
  hostId: string;
  hostName: string;
  nasaStellarCount: number;
  circumbinary: boolean;
  topologySource: "msc" | "wds";
  wds: string;
  catalogSystemKey: string;
  grade: number | null;
  catalogStellarCount: number;
  matchBasis: ExoplanetMultipleTopologyMatchBasis;
  separationArcseconds: number;
  matchedComponent: string;
  rootNodeId: string;
  spatialAnchorNodeId: string;
  componentProperties: readonly ExoplanetMultipleComponentProperties[];
  nodes: readonly SystemTopologyNode[];
  orbits: readonly SystemOrbitRelation[];
  resolvedPlanetCentre: ExoplanetResolvedPlanetCentre;
}

export interface ExoplanetMultipleTopologySnapshot {
  schemaVersion: typeof EXOPLANET_MULTIPLE_TOPOLOGY_SCHEMA_VERSION;
  generatedAt: string;
  sources: {
    hosts: { sourceRevision: string; generatedAt: string };
    msc: {
      catalog: "Multiple Star Catalog";
      releaseDate: string;
      sourceUrl: string;
      archiveSha256: string | null;
      readmeSha256: string;
      confirmedSystems: number;
    };
    wds: {
      catalog: "Washington Double Star Catalog";
      sourceUrl: string;
      gaiaCrossReferenceUrl: string;
      catalogSha256: string;
      gaiaCrossReferenceSha256: string;
    };
  };
  summary: {
    multipleHosts: number;
    matched: number;
    unmatched: number;
    ambiguous: number;
    matchBasis: Readonly<Record<ExoplanetMultipleTopologyMatchBasis, number | undefined>>;
    orbitCentres: Readonly<Record<string, number>>;
    topologySource: Readonly<Record<"msc" | "wds", number>>;
  };
  systems: readonly ExoplanetMultipleTopologyRecord[];
  unmatched: readonly { hostId: string; hostName: string; reason: string }[];
  ambiguous: readonly {
    hostId: string;
    hostName: string;
    reason: string;
    candidates: readonly string[];
  }[];
}

export const EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT =
  snapshotJson as unknown as ExoplanetMultipleTopologySnapshot;

export const EXOPLANET_MULTIPLE_TOPOLOGIES_BY_HOST_ID = new Map(
  EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT.systems.map((system) => [
    system.hostId,
    resolveMscBinaryOrbits(system),
  ]),
);

// The MSC importer stores primary then secondary for each binary. Its two
// barycentric axes inherit the same relative-orbit orientation. For eccentric
// pairs, opposing mean anomalies do not keep the centre of mass at the focus.
function resolveMscBinaryOrbits(
  system: ExoplanetMultipleTopologyRecord,
): ExoplanetMultipleTopologyRecord {
  if (system.topologySource !== "msc") return system;
  const orbits = [...system.orbits];
  for (let i = 0; i + 1 < orbits.length; i += 2) {
    const primary = orbits[i];
    const secondary = orbits[i + 1];
    const a = primary.geometry;
    const b = secondary.geometry;
    if (
      primary.centreId !== secondary.centreId ||
      a.kind !== "keplerian" ||
      b.kind !== "keplerian" ||
      !a.eccentricity?.value ||
      a.meanAnomalyAtEpochDegrees ||
      b.meanAnomalyAtEpochDegrees
    )
      continue;
    const phase = { value: 0, basis: "illustrative" } as const;
    const periapsis = b.argumentPeriapsisDegrees;
    orbits[i] = {
      ...primary,
      geometry: {
        ...a,
        argumentPeriapsisDegrees: {
          ...periapsis,
          value: ((periapsis?.value ?? 0) + 180) % 360,
          basis: periapsis?.basis ?? "illustrative",
        },
        meanAnomalyAtEpochDegrees: phase,
      },
    };
    orbits[i + 1] = { ...secondary, geometry: { ...b, meanAnomalyAtEpochDegrees: phase } };
  }
  return { ...system, orbits };
}

export function multipleTopologyCentreKey(systemId: string, nodeId: string) {
  return `${systemId}#${nodeId}`;
}
