import { GAIA14_HOST, gaia14Topology } from "./gaia14";
import auditSnapshotJson from "./data/exoplanetHostCrosswalk.snapshot.json";

import {
  CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  type CelestialSystemTopology,
  type SystemBodyKind,
} from "../celestial/celestialSystemTopology";
import { BASE_CELESTIAL_TOPOLOGY_REGISTRY } from "../celestial/baseCelestialTopologyRegistry";
import { BASE_CELESTIAL_SYSTEM_TOPOLOGIES } from "../celestial/baseCelestialTopologyRegistry";
import { createCelestialTopologyRegistry } from "../celestial/celestialTopologyRegistry";
import { STELLAR_OBJECTS, type StellarObject } from "./stellarCatalog";
import type { ExoplanetHostNature } from "./exoplanetImportPolicy";
import {
  EXOPLANET_MULTIPLE_TOPOLOGIES_BY_HOST_ID,
  EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT,
  type ExoplanetMultipleTopologyRecord,
} from "./exoplanetMultipleTopologyCatalog";

export const EXOPLANET_HOST_CATALOG_SCHEMA_VERSION = 1;

export type ExoplanetHostCatalogueCategory =
  | "gaia-dr3-source"
  | "non-gaia-catalogued-object"
  | "system-component-or-barycenter"
  | "unresolved";

export type ExoplanetHostCatalogueSubtype =
  | "nasa-pscomppars"
  | "multiple-positional-counterparts"
  | "gaia-dr3-no-source"
  | "microlensing-lens"
  | "cns5"
  | "optically-faint-host"
  | "nasa-alias-service"
  | "simbad-alias"
  | "gaia-external-best-neighbour"
  | "gaia-position-astrometry"
  | "multiple-gaia-counterparts"
  | "pulsar-system"
  | "crowded-field";

export interface ExoplanetHostSnapshotRecord {
  id: string;
  name: string;
  planetNames: readonly string[];
  identifiers: {
    gaiaDr3: string | null;
    gaiaDr3Basis: string | null;
    gaiaDr2: string | null;
    hip: string | null;
    hd: string | null;
    tic: string | null;
    simbadMain: string | null;
    cns5: string | null;
    gj: string | null;
  };
  catalogueClassification: {
    category: ExoplanetHostCatalogueCategory;
    subtype: ExoplanetHostCatalogueSubtype;
    confidence: "confirmed" | "high" | "unresolved";
  };
  identityBasis: string;
  localGaiaStatus: "present" | "external-only" | "not-applicable";
  hostNature: ExoplanetHostNature;
  stellarCount: number;
  hasCircumbinaryPlanet: boolean;
  astrometry: {
    raDegrees: number;
    decDegrees: number;
    distanceParsecs: number | null;
    distanceBasis: string;
    parallaxMas: number | null;
    pmRaMasYr: number | null;
    pmDecMasYr: number | null;
  };
  massSolar: number | null;
  detectionFlags: {
    microlensing: boolean;
    pulsarTiming: boolean;
    imaging: boolean;
  };
  mappingStatus: "three-dimensional" | "sky-position-only";
}

export interface ExoplanetHostCatalogSnapshot {
  schemaVersion: typeof EXOPLANET_HOST_CATALOG_SCHEMA_VERSION;
  generatedAt: string;
  sourceRevision: string;
  summary: {
    hosts: number;
    planets: number;
    gaiaDr3Identifiers: number;
    mappingStatus: Record<ExoplanetHostSnapshotRecord["mappingStatus"], number>;
    catalogueClassification: Record<ExoplanetHostCatalogueCategory, number>;
  };
  hosts: readonly ExoplanetHostSnapshotRecord[];
}

export interface ExoplanetHostCapabilities {
  hasSkyPosition: true;
  hasThreeDimensionalPosition: boolean;
  navigable: boolean;
  physicalObjectResolved: boolean;
  visualizationEligible: boolean;
  automaticPlanetImportEligible: boolean;
}

export interface ExoplanetHostCatalogRecord extends ExoplanetHostSnapshotRecord {
  aliases: readonly string[];
  objectId: string | null;
  astrometricAnchorObjectId: string | null;
  systemId: string;
  usesCuratedSystem: boolean;
  hasPublishedBinaryOrbit?: boolean;
  multipleTopology: ExoplanetMultipleTopologyRecord | null;
  capabilities: ExoplanetHostCapabilities;
}

interface ExoplanetHostAuditSnapshot {
  generatedAt: string;
  sources: { nasa: { sha256: string } };
  summary: ExoplanetHostCatalogSnapshot["summary"];
  hosts: readonly ExoplanetHostSnapshotRecord[];
}

const auditSnapshot = auditSnapshotJson as unknown as ExoplanetHostAuditSnapshot;

export const EXOPLANET_HOST_CATALOG_SNAPSHOT: ExoplanetHostCatalogSnapshot = {
  schemaVersion: EXOPLANET_HOST_CATALOG_SCHEMA_VERSION,
  generatedAt: auditSnapshot.generatedAt,
  sourceRevision: `sha256:${auditSnapshot.sources.nasa.sha256}`,
  summary: auditSnapshot.summary,
  hosts: auditSnapshot.hosts,
};

const curatedStarsBySourceId = new Map(
  STELLAR_OBJECTS.flatMap((star) => sourceIdentityKeys(star).map((key) => [key, star] as const)),
);
const gaiaHostCounts = new Map<string, number>();
for (const host of EXOPLANET_HOST_CATALOG_SNAPSHOT.hosts) {
  const gaiaId = host.identifiers.gaiaDr3;
  if (gaiaId) gaiaHostCounts.set(gaiaId, (gaiaHostCounts.get(gaiaId) ?? 0) + 1);
}

export const EXOPLANET_HOST_CATALOG: readonly ExoplanetHostCatalogRecord[] =
  EXOPLANET_HOST_CATALOG_SNAPSHOT.hosts.map(materializeHostRecord);

export const EXOPLANET_HOSTS_BY_ID = new Map(EXOPLANET_HOST_CATALOG.map((host) => [host.id, host]));

export const EXOPLANET_HOSTS_BY_NAME = new Map(
  EXOPLANET_HOST_CATALOG.map((host) => [host.name, host]),
);

export const EXOPLANET_HOSTS_BY_OBJECT_ID = new Map(
  EXOPLANET_HOST_CATALOG.flatMap((host) =>
    host.objectId === null ? [] : ([[host.objectId, host]] as const),
  ),
);

export const EXOPLANET_HOSTS_BY_SYSTEM_ID = new Map<string, ExoplanetHostCatalogRecord[]>();
for (const host of EXOPLANET_HOST_CATALOG) {
  EXOPLANET_HOSTS_BY_SYSTEM_ID.set(host.systemId, [
    ...(EXOPLANET_HOSTS_BY_SYSTEM_ID.get(host.systemId) ?? []),
    host,
  ]);
}

export const EXOPLANET_HOST_SYSTEM_TOPOLOGIES: readonly CelestialSystemTopology[] = [
  ...EXOPLANET_HOSTS_BY_SYSTEM_ID.values(),
].flatMap((hosts) =>
  hosts.some((host) => host.usesCuratedSystem) ? [] : [createHostTopology(hosts)],
);

export const EXOPLANET_CELESTIAL_TOPOLOGY_REGISTRY = createCelestialTopologyRegistry([
  ...BASE_CELESTIAL_SYSTEM_TOPOLOGIES,
  ...EXOPLANET_HOST_SYSTEM_TOPOLOGIES,
]);

export const EXOPLANET_HOST_CATALOG_SUMMARY = Object.freeze({
  hosts: EXOPLANET_HOST_CATALOG.length,
  systems: new Set(EXOPLANET_HOST_CATALOG.map((host) => host.systemId)).size,
  generatedTopologies: EXOPLANET_HOST_SYSTEM_TOPOLOGIES.length,
  threeDimensional: EXOPLANET_HOST_CATALOG.filter(
    (host) => host.capabilities.hasThreeDimensionalPosition,
  ).length,
  skyPositionOnly: EXOPLANET_HOST_CATALOG.filter(
    (host) => !host.capabilities.hasThreeDimensionalPosition,
  ).length,
  navigable: EXOPLANET_HOST_CATALOG.filter((host) => host.capabilities.navigable).length,
  visualizationEligible: EXOPLANET_HOST_CATALOG.filter(
    (host) => host.capabilities.visualizationEligible,
  ).length,
  automaticPlanetImportEligible: EXOPLANET_HOST_CATALOG.filter(
    (host) => host.capabilities.automaticPlanetImportEligible,
  ).length,
  multipleTopologies: EXOPLANET_HOST_CATALOG.filter((host) => host.multipleTopology !== null)
    .length,
  resolvedMultiplePlanetCentres: EXOPLANET_HOST_CATALOG.filter(
    (host) =>
      host.multipleTopology !== null &&
      host.multipleTopology.resolvedPlanetCentre.nodeId !== null &&
      host.multipleTopology.resolvedPlanetCentre.kind !== "unknown",
  ).length,
});

function materializeHostRecord(host: ExoplanetHostSnapshotRecord): ExoplanetHostCatalogRecord {
  const multipleTopology = EXOPLANET_MULTIPLE_TOPOLOGIES_BY_HOST_ID.get(host.id) ?? null;
  const curatedStar = findCuratedStar(host);
  const ambiguousGaiaIdentity =
    host.identifiers.gaiaDr3 !== null && (gaiaHostCounts.get(host.identifiers.gaiaDr3) ?? 0) > 1;
  const categoryHasNoBody =
    host.catalogueClassification.category === "system-component-or-barycenter" ||
    host.catalogueClassification.category === "unresolved";
  const objectId =
    ambiguousGaiaIdentity || categoryHasNoBody ? null : (curatedStar?.id ?? externalObjectId(host));
  const astrometricAnchorObjectId =
    curatedStar?.id ??
    (host.identifiers.gaiaDr3 ? `gaia-catalog-${host.identifiers.gaiaDr3}` : objectId);
  const curatedSystemId = objectId
    ? BASE_CELESTIAL_TOPOLOGY_REGISTRY.systemIdsByObjectId.get(objectId)
    : undefined;
  const systemId =
    curatedSystemId ??
    (multipleTopology
      ? multipleSystemId(multipleTopology.catalogSystemKey)
      : generatedSystemId(host.id));
  const hasThreeDimensionalPosition = host.mappingStatus === "three-dimensional";
  const microlensingLens = host.catalogueClassification.subtype === "microlensing-lens";
  const unresolved = host.catalogueClassification.category === "unresolved";

  return {
    ...host,
    aliases: runtimeAliases(host),
    objectId,
    astrometricAnchorObjectId,
    systemId,
    usesCuratedSystem: curatedSystemId !== undefined,
    hasPublishedBinaryOrbit: host.id === GAIA14_HOST,
    multipleTopology,
    capabilities: {
      hasSkyPosition: true,
      hasThreeDimensionalPosition,
      navigable: hasThreeDimensionalPosition,
      physicalObjectResolved: objectId !== null,
      visualizationEligible: hasThreeDimensionalPosition && !microlensingLens && !unresolved,
      automaticPlanetImportEligible:
        hasThreeDimensionalPosition && objectId !== null && !microlensingLens && !unresolved,
    },
  };
}

function createHostTopology(hosts: readonly ExoplanetHostCatalogRecord[]): CelestialSystemTopology {
  const host = hosts[0];
  if (host.id === GAIA14_HOST && host.objectId) return gaia14Topology(host.objectId);
  const enrichments = hosts.flatMap(({ multipleTopology }) =>
    multipleTopology ? [multipleTopology] : [],
  );
  if (enrichments.length > 0) {
    const enrichment = enrichments[0];
    return {
      schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
      id: host.systemId,
      name: `${host.name} system`,
      rootNodeId: enrichment.rootNodeId,
      spatialAnchor: {
        address: { systemId: host.systemId, nodeId: enrichment.spatialAnchorNodeId },
        basis: "real",
        sourceId: multipleTopologySourceRevision(enrichment),
      },
      completeness: "partial",
      nodes: mergeEnrichedNodes(enrichments),
      orbits: enrichment.orbits,
    };
  }
  const rootNodeId = host.objectId === null ? "system-barycentre" : "host-object";
  return {
    schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
    id: host.systemId,
    name: `${host.name} system`,
    rootNodeId,
    spatialAnchor: {
      address: { systemId: host.systemId, nodeId: rootNodeId },
      basis: "real",
      sourceId: EXOPLANET_HOST_CATALOG_SNAPSHOT.sourceRevision,
    },
    completeness: host.catalogueClassification.category === "unresolved" ? "unresolved" : "partial",
    nodes: [
      host.objectId === null
        ? {
            id: rootNodeId,
            kind: "barycentre",
            name: `${host.name} catalogue centre`,
            role: "system",
          }
        : {
            id: rootNodeId,
            kind: "body",
            name: host.name,
            bodyKind: hostBodyKind(host),
            objectId: host.objectId,
          },
    ],
    orbits: [],
  };
}

function mergeEnrichedNodes(enrichments: readonly ExoplanetMultipleTopologyRecord[]) {
  const primary = enrichments[0];
  return primary.nodes.map((node) => {
    if (node.kind !== "body") return node;
    const candidates = enrichments.flatMap((enrichment) => {
      const candidate = enrichment.nodes.find(({ id }) => id === node.id);
      return candidate?.kind === "body" ? [candidate] : [];
    });
    return (
      candidates.find(
        ({ objectId }) =>
          objectId !== null && !objectId.startsWith("msc:") && !objectId.startsWith("wds:"),
      ) ?? node
    );
  });
}

function multipleTopologySourceRevision(enrichment: ExoplanetMultipleTopologyRecord) {
  if (enrichment.topologySource === "wds") {
    const source = EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT.sources.wds;
    return `sha256:${source.gaiaCrossReferenceSha256}`;
  }
  const source = EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT.sources.msc;
  return source.archiveSha256
    ? `sha256:${source.archiveSha256}`
    : `${source.sourceUrl}#${source.releaseDate}`;
}

function hostBodyKind(host: ExoplanetHostSnapshotRecord): SystemBodyKind {
  if (host.catalogueClassification.subtype === "pulsar-system") return "neutron-star";
  if (
    host.catalogueClassification.subtype === "microlensing-lens" ||
    host.catalogueClassification.subtype === "optically-faint-host"
  ) {
    return "unknown";
  }
  return "star";
}

function findCuratedStar(host: ExoplanetHostSnapshotRecord): StellarObject | undefined {
  const gaiaId = host.identifiers.gaiaDr3;
  if (gaiaId && (gaiaHostCounts.get(gaiaId) ?? 0) === 1) {
    const star = curatedStarsBySourceId.get(`gaia:${gaiaId}`);
    if (star) return star;
  }
  const hipId = host.identifiers.hip;
  return hipId ? curatedStarsBySourceId.get(`hip:${hipId}`) : undefined;
}

function sourceIdentityKeys(star: StellarObject) {
  if (/^\d+$/.test(star.sourceId)) return [`gaia:${star.sourceId}`];
  const hip = /^HIP-(\d+)$/.exec(star.sourceId)?.[1];
  return hip ? [`hip:${hip}`] : [];
}

function externalObjectId(host: ExoplanetHostSnapshotRecord) {
  return host.identifiers.gaiaDr3 ? `gaia-catalog-${host.identifiers.gaiaDr3}` : host.id;
}

function generatedSystemId(hostId: string) {
  return hostId.replace(/^nea:host:/, "nea:system:");
}

function multipleSystemId(catalogSystemKey: string) {
  return `wds:system:${catalogSystemKey.toLocaleLowerCase("en-US")}`;
}

function runtimeAliases(host: ExoplanetHostSnapshotRecord) {
  const aliases = [
    host.name,
    host.identifiers.gaiaDr3 ? `Gaia DR3 ${host.identifiers.gaiaDr3}` : null,
    host.identifiers.hip ? `HIP ${host.identifiers.hip}` : null,
    host.identifiers.hd ? `HD ${host.identifiers.hd}` : null,
    host.identifiers.tic ? `TIC ${host.identifiers.tic}` : null,
    host.identifiers.simbadMain,
    host.identifiers.cns5 ? `CNS5 ${host.identifiers.cns5}` : null,
    host.identifiers.gj ? `GJ ${host.identifiers.gj}` : null,
  ].filter((alias): alias is string => Boolean(alias));
  return [...new Set(aliases)];
}
