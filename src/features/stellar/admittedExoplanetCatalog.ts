import {
  validateCelestialSystemTopology,
  type CelestialSystemTopology,
  type SystemOrbitRelation,
  type SystemTopologyNode,
  type SystemTopologyValue,
} from "../celestial/celestialSystemTopology";
import { EXOPLANET_CELESTIAL_TOPOLOGY_REGISTRY } from "./exoplanetHostCatalog";
import { EXOPLANET_HOSTS_BY_SYSTEM_ID } from "./exoplanetHostCatalog";
import type { AdmittedExoplanet, ExoplanetValueBasis } from "./exoplanetImportPolicy";
import { NASA_EXOPLANET_ADMISSION_REPORT } from "./nasaExoplanetCatalog";
import { PUBLISHED_EXOPLANET_ORBIT_ORIENTATIONS_BY_EXTERNAL_ID } from "./publishedExoplanetOrbitOrientations";
import { GAIA14_ANCHOR, GAIA14_PLANET, GAIA14_SOURCE } from "./gaia14";
import { ALL_KNOWN_EXOPLANETS_BY_ID, type ExoplanetObject } from "./stellarSystemCatalog";

export interface AdmittedExoplanetCatalogRecord extends ExoplanetObject {
  externalId: string;
  visualizationBasis: ExoplanetValueBasis;
  radiusBasis: ExoplanetValueBasis;
  semimajorAxisBasis: ExoplanetValueBasis;
  orbitalPeriodBasis: ExoplanetValueBasis;
  eccentricityBasis: ExoplanetValueBasis;
  phaseBasis: "illustrative";
  orbitCentreId: string;
  orbitCentreBasis: ExoplanetValueBasis;
}

export const ADMITTED_EXOPLANET_CATALOG: readonly AdmittedExoplanetCatalogRecord[] =
  NASA_EXOPLANET_ADMISSION_REPORT.additions.map(materializeCatalogRecord);

export const ADMITTED_EXOPLANETS_BY_ID = new Map(
  ADMITTED_EXOPLANET_CATALOG.map((planet) => [planet.id, planet]),
);

export const ADMITTED_EXOPLANETS_BY_EXTERNAL_ID = new Map(
  ADMITTED_EXOPLANET_CATALOG.map((planet) => [planet.externalId, planet]),
);

export const ADMITTED_EXOPLANETS_BY_SYSTEM_ID = new Map<
  string,
  readonly AdmittedExoplanetCatalogRecord[]
>();
for (const planet of ADMITTED_EXOPLANET_CATALOG) {
  ADMITTED_EXOPLANETS_BY_SYSTEM_ID.set(planet.systemId, [
    ...(ADMITTED_EXOPLANETS_BY_SYSTEM_ID.get(planet.systemId) ?? []),
    planet,
  ]);
}

export const ADMITTED_EXOPLANET_CATALOG_SUMMARY = Object.freeze({
  planets: ADMITTED_EXOPLANET_CATALOG.length,
  systems: ADMITTED_EXOPLANETS_BY_SYSTEM_ID.size,
  basis: countBasis(ADMITTED_EXOPLANET_CATALOG.map(({ visualizationBasis }) => visualizationBasis)),
});

/**
 * Compiles only the requested host system. Loading the optional catalogue does
 * not allocate meshes or clone thousands of system graphs.
 */
export function getAdmittedExoplanetSystemTopology(
  systemId: string,
): CelestialSystemTopology | undefined {
  const planets = ADMITTED_EXOPLANETS_BY_SYSTEM_ID.get(systemId);
  const base = EXOPLANET_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.get(systemId);
  if (!planets || !base) return undefined;
  return extendHostTopology(base, planets);
}

export function validateAdmittedExoplanetSystemTopology(systemId: string) {
  const topology = getAdmittedExoplanetSystemTopology(systemId);
  return topology ? validateCelestialSystemTopology(topology) : [];
}

function materializeCatalogRecord(planet: AdmittedExoplanet): AdmittedExoplanetCatalogRecord {
  const host =
    EXOPLANET_HOSTS_BY_SYSTEM_ID.get(planet.systemId)?.find(
      (candidate) => (candidate.objectId ?? candidate.id) === planet.hostObjectId,
    ) ?? EXOPLANET_HOSTS_BY_SYSTEM_ID.get(planet.systemId)?.[0];
  return Object.freeze({
    id: catalogObjectId(planet.externalId),
    externalId: planet.externalId,
    name: planet.name,
    aliases: [],
    systemId: planet.systemId,
    hostName: host?.name ?? planet.hostObjectId,
    sourceUrl: planet.source.sourceUrl,
    radiusEarth: planet.radiusEarth,
    massEarth: planet.massEarth,
    semimajorAxisAu: planet.semimajorAxisAu,
    orbitalPeriodDays: planet.orbitalPeriodDays,
    eccentricity: planet.eccentricity,
    phaseRadians: planet.phaseRadians,
    color: catalogDisplayColor(planet.radiusEarth),
    summary: `A confirmed exoplanet from ${planet.source.catalog}.`,
    visualizationBasis: planet.visualizationBasis,
    radiusBasis: planet.radiusBasis,
    massBasis: planet.massEarth === null ? undefined : ("real" as const),
    semimajorAxisBasis: planet.semimajorAxisBasis,
    orbitalPeriodBasis: planet.orbitalPeriodBasis,
    eccentricityBasis: planet.eccentricityBasis,
    phaseBasis: planet.phaseBasis,
    orbitCentreId: planet.orbitCentreId,
    orbitCentreKind: planet.orbitCentreKind,
    orbitCentreBasis: planet.orbitCentreBasis,
  });
}

function extendHostTopology(
  base: CelestialSystemTopology,
  planets: readonly AdmittedExoplanetCatalogRecord[],
): CelestialSystemTopology {
  const nodes: SystemTopologyNode[] = [...base.nodes];
  const orbits: SystemOrbitRelation[] = [...base.orbits];
  let rootNodeId = base.rootNodeId;
  let generatedBarycentreId: string | undefined;

  for (const planet of planets) {
    const centreId = resolveLocalCentreId(planet, nodes);
    let localCentreId = centreId;
    if (localCentreId === undefined && planet.orbitCentreKind === "system-barycentre") {
      generatedBarycentreId ??= uniqueNodeId(nodes, "imported-system-barycentre");
      if (!nodes.some(({ id }) => id === generatedBarycentreId)) {
        nodes.push({
          id: generatedBarycentreId,
          kind: "barycentre",
          name: `${base.name} system barycentre`,
          role: "system",
        });
        orbits.push({
          id: `${base.rootNodeId}-around-${generatedBarycentreId}`,
          orbiterId: base.rootNodeId,
          centreId: generatedBarycentreId,
          binding: "unknown",
          basis: "illustrative",
          geometry: { kind: "unknown" },
          sourceId: planet.sourceUrl,
        });
        rootNodeId = generatedBarycentreId;
      }
      localCentreId = generatedBarycentreId;
    }
    if (localCentreId === undefined) {
      throw new Error(
        `Cannot resolve ${planet.orbitCentreKind ?? "unknown"} centre ${planet.orbitCentreId} in ${base.id}.`,
      );
    }

    nodes.push({
      id: planet.id,
      kind: "body",
      name: planet.name,
      bodyKind: "planet",
      objectId: planet.id,
    });
    orbits.push(planetOrbit(planet, localCentreId));
  }

  return {
    ...base,
    rootNodeId,
    completeness: "partial",
    nodes,
    orbits,
  };
}

function resolveLocalCentreId(
  planet: AdmittedExoplanetCatalogRecord,
  nodes: readonly SystemTopologyNode[],
) {
  if (planet.orbitCentreKind === "system-barycentre") {
    return nodes.find(
      (node) =>
        (node.kind === "barycentre" && node.role === "system") || node.id === planet.orbitCentreId,
    )?.id;
  }
  return nodes.find(
    (node) =>
      node.id === planet.orbitCentreId ||
      (node.kind === "body" && node.objectId === planet.orbitCentreId),
  )?.id;
}

function planetOrbit(
  planet: AdmittedExoplanetCatalogRecord,
  centreId: string,
): SystemOrbitRelation {
  const orientation = PUBLISHED_EXOPLANET_ORBIT_ORIENTATIONS_BY_EXTERNAL_ID.get(planet.externalId);
  const value = (
    rawValue: number,
    basis: ExoplanetValueBasis,
    sourceId = planet.sourceUrl,
  ): SystemTopologyValue<number> => ({ value: rawValue, basis, sourceId });
  return {
    id: `${planet.id}-around-${centreId}`,
    orbiterId: planet.id,
    centreId,
    binding: "bound",
    basis: planet.visualizationBasis,
    geometry: {
      kind: "keplerian",
      semimajorAxisAu: value(planet.semimajorAxisAu, planet.semimajorAxisBasis),
      orbitalPeriodDays: value(planet.orbitalPeriodDays, planet.orbitalPeriodBasis),
      eccentricity: value(planet.eccentricity, planet.eccentricityBasis),
      meanAnomalyAtEpochDegrees: value((planet.phaseRadians * 180) / Math.PI, planet.phaseBasis),
      ...(planet.name === GAIA14_PLANET
        ? {
            referenceFrame: "observer-sky" as const,
            skyAnchor: GAIA14_ANCHOR,
            inclinationDegrees: value(101.4, "real", GAIA14_SOURCE),
            longitudeAscendingNodeDegrees: value(142.3, "real", GAIA14_SOURCE),
            argumentPeriapsisDegrees: value(185, "modelled", GAIA14_SOURCE),
          }
        : {}),
      ...(orientation
        ? {
            inclinationDegrees: value(
              orientation.inclinationDegrees,
              orientation.basis,
              orientation.sourceUrl,
            ),
            longitudeAscendingNodeDegrees: value(
              orientation.longitudeAscendingNodeDegrees,
              orientation.basis,
              orientation.sourceUrl,
            ),
          }
        : {}),
    },
    sourceId: planet.sourceUrl,
  };
}

function catalogObjectId(externalId: string) {
  const id = externalId.replace(/^nea:pscomppars:/, "nea:planet:");
  if (ALL_KNOWN_EXOPLANETS_BY_ID.has(id)) {
    throw new Error(`Imported exoplanet ID collides with an active object: ${id}`);
  }
  return id;
}

function uniqueNodeId(nodes: readonly SystemTopologyNode[], preferred: string) {
  const existing = new Set(nodes.map(({ id }) => id));
  if (!existing.has(preferred)) return preferred;
  let suffix = 2;
  while (existing.has(`${preferred}-${suffix}`)) suffix += 1;
  return `${preferred}-${suffix}`;
}

function catalogDisplayColor(radiusEarth: number) {
  if (radiusEarth < 1.6) return "#8fa5a0";
  if (radiusEarth < 4) return "#8fa0b5";
  if (radiusEarth < 9) return "#b89d7d";
  return "#c5a16f";
}

function countBasis(values: readonly ExoplanetValueBasis[]) {
  const counts: Partial<Record<ExoplanetValueBasis, number>> = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}
