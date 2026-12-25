import type { CatalogObject } from "../../catalog/types";
import {
  CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  type CelestialSystemTopology,
  type SystemBodyKind,
  type SystemOrbitGeometry,
  type SystemOrbitRelation,
  type SystemTopologyBasis,
  type SystemTopologyNode,
} from "../celestial/celestialSystemTopology";
import { createCelestialTopologyRegistry } from "../celestial/celestialTopologyRegistry";
import {
  getContainingAnchorObjectId,
  getImmediateCentreIdForObject,
} from "../celestial/celestialTopologySelectors";
import { PLUTO_BARYCENTER_ID, SIMPLIFIED_ORBITS, type SimplifiedOrbit } from "./minorOrbitCatalog";
import { SATELLITE_CATALOG_RECORDS, type SatelliteCatalogRecord } from "./satelliteCatalog";
import { SOLAR_OBJECTS, SOLAR_OBJECTS_BY_ID } from "./solarCatalog";

export const SOLAR_SYSTEM_TOPOLOGY_ID = "solar-system";
export const SOLAR_SYSTEM_SOURCE_ID = "sun";

const NON_TOPOLOGY_TYPES = new Set<CatalogObject["type"]>([
  "spacecraft",
  "derived-boundary",
  "inferred-region",
]);

const satelliteRecordsByParent = new Map<string, SatelliteCatalogRecord[]>();
for (const record of SATELLITE_CATALOG_RECORDS) {
  satelliteRecordsByParent.set(record.parentId, [
    ...(satelliteRecordsByParent.get(record.parentId) ?? []),
    record,
  ]);
}

export const SOLAR_CHILD_SYSTEM_IDS_BY_HOST_ID = new Map(
  [...satelliteRecordsByParent.keys()].map((hostId) => [hostId, solarChildSystemId(hostId)]),
);

export const SOLAR_CHILD_SYSTEM_TOPOLOGIES: readonly CelestialSystemTopology[] = [
  ...satelliteRecordsByParent.entries(),
].map(([hostId, records]) => createSatelliteSystemTopology(hostId, records));

export const SOLAR_SYSTEM_TOPOLOGY: CelestialSystemTopology = createSolarSystemTopology();

export const SOLAR_CELESTIAL_TOPOLOGIES: readonly CelestialSystemTopology[] = [
  SOLAR_SYSTEM_TOPOLOGY,
  ...SOLAR_CHILD_SYSTEM_TOPOLOGIES,
];

export const SOLAR_TOPOLOGY_REGISTRY = createCelestialTopologyRegistry(SOLAR_CELESTIAL_TOPOLOGIES);

export function getSolarTopologySystemIdForObject(objectId: string) {
  return SOLAR_TOPOLOGY_REGISTRY.systemIdsByObjectId.get(objectId);
}

export function getSolarTopologyParentId(objectId: string) {
  return getImmediateCentreIdForObject(SOLAR_TOPOLOGY_REGISTRY, objectId);
}

export function getSolarNavigationHostId(objectId: string) {
  return getContainingAnchorObjectId(SOLAR_TOPOLOGY_REGISTRY, objectId);
}

export function isSolarObjectInTopologySystem(objectId: string, hostObjectId: string) {
  return objectId === hostObjectId || getSolarNavigationHostId(objectId) === hostObjectId;
}

function createSolarSystemTopology(): CelestialSystemTopology {
  const childHosts = new Set(satelliteRecordsByParent.keys());
  const satelliteIds = new Set(SATELLITE_CATALOG_RECORDS.map(({ id }) => id));
  const nodes: SystemTopologyNode[] = [];
  const orbits: SystemOrbitRelation[] = [];

  for (const object of SOLAR_OBJECTS) {
    if (NON_TOPOLOGY_TYPES.has(object.type) || satelliteIds.has(object.id)) continue;
    if (childHosts.has(object.id)) {
      const referenceId = `${object.id}-system-ref`;
      nodes.push({
        id: referenceId,
        kind: "system-reference",
        name: `${object.name} system`,
        systemId: solarChildSystemId(object.id),
      });
      if (object.id !== "sun") orbits.push(solarOrbit(referenceId, object));
      continue;
    }
    nodes.push(bodyNode(object));
    if (object.id !== "sun") orbits.push(solarOrbit(object.id, object));
  }

  return {
    schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
    id: SOLAR_SYSTEM_TOPOLOGY_ID,
    name: "Solar System",
    rootNodeId: "sun",
    spatialAnchor: {
      address: { systemId: SOLAR_SYSTEM_TOPOLOGY_ID, nodeId: "sun" },
      basis: "real",
      sourceId: SOLAR_OBJECTS_BY_ID.get("sun")?.sources[0]?.url,
    },
    completeness: "complete",
    nodes,
    orbits,
  };
}

function createSatelliteSystemTopology(
  hostId: string,
  records: readonly SatelliteCatalogRecord[],
): CelestialSystemTopology {
  const host = requiredSolarObject(hostId);
  const id = solarChildSystemId(hostId);
  if (hostId === "pluto") return createPlutoSystemTopology(id, host, records);

  const nodes: SystemTopologyNode[] = [bodyNode(host)];
  const orbits: SystemOrbitRelation[] = [];
  for (const record of records) {
    const object = requiredSolarObject(record.id);
    nodes.push(bodyNode(object));
    orbits.push(satelliteOrbit(record.id, hostId, record));
  }
  return {
    schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
    id,
    name: `${host.name} system`,
    rootNodeId: hostId,
    spatialAnchor: {
      address: { systemId: id, nodeId: hostId },
      basis: "real",
      sourceId: host.sources[0]?.url,
    },
    completeness: "complete",
    nodes,
    orbits,
  };
}

function createPlutoSystemTopology(
  id: string,
  pluto: CatalogObject,
  records: readonly SatelliteCatalogRecord[],
): CelestialSystemTopology {
  const nodes: SystemTopologyNode[] = [
    {
      id: PLUTO_BARYCENTER_ID,
      kind: "barycentre",
      name: "Pluto–Charon barycentre",
      role: "system",
    },
    bodyNode(pluto),
  ];
  const orbits: SystemOrbitRelation[] = [
    {
      id: "pluto-around-pluto-system-barycenter",
      orbiterId: "pluto",
      centreId: PLUTO_BARYCENTER_ID,
      binding: "bound",
      basis: "real",
      geometry: geometryFromSimplifiedOrbit(SIMPLIFIED_ORBITS.charon, "modelled"),
      sourceId: pluto.sources[0]?.url,
    },
  ];
  for (const record of records) {
    nodes.push(bodyNode(requiredSolarObject(record.id)));
    const orbit = SIMPLIFIED_ORBITS[record.id] ?? record.orbit;
    orbits.push({
      id: `${record.id}-around-${PLUTO_BARYCENTER_ID}`,
      orbiterId: record.id,
      centreId: PLUTO_BARYCENTER_ID,
      binding: "bound",
      basis: "real",
      geometry: geometryFromSimplifiedOrbit(orbit, orbitBasis(record)),
      sourceId: record.source.url,
    });
  }
  return {
    schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
    id,
    name: "Pluto system",
    rootNodeId: PLUTO_BARYCENTER_ID,
    spatialAnchor: {
      address: { systemId: id, nodeId: "pluto" },
      basis: "real",
      sourceId: pluto.sources[0]?.url,
    },
    completeness: "complete",
    nodes,
    orbits,
  };
}

function solarOrbit(orbiterId: string, object: CatalogObject): SystemOrbitRelation {
  return {
    id: `${orbiterId}-around-sun`,
    orbiterId,
    centreId: "sun",
    binding: object.id === "3i-atlas" ? "unbound" : "bound",
    basis: "real",
    geometry:
      object.type === "comet"
        ? { kind: "n-body", modelId: "jpl-horizons-comet-ephemerides" }
        : geometryFromSimplifiedOrbit(SIMPLIFIED_ORBITS[object.id], "modelled"),
    sourceId: object.sources[0]?.url,
  };
}

function satelliteOrbit(
  orbiterId: string,
  centreId: string,
  record: SatelliteCatalogRecord,
): SystemOrbitRelation {
  return {
    id: `${orbiterId}-around-${centreId}`,
    orbiterId,
    centreId,
    binding: "bound",
    basis: "real",
    geometry: geometryFromSimplifiedOrbit(record.orbit, orbitBasis(record)),
    sourceId: record.source.url,
  };
}

function geometryFromSimplifiedOrbit(
  orbit: SimplifiedOrbit | undefined,
  basis: SystemTopologyBasis,
): SystemOrbitGeometry {
  if (orbit === undefined) return { kind: "unknown" };
  const value = (number: number) => ({ value: number, basis });
  return {
    kind: "keplerian",
    semimajorAxisAu: value(orbit.semimajorAxisKm / 149_597_870.7),
    orbitalPeriodDays: value(orbit.orbitalPeriodDays),
    eccentricity: value(orbit.eccentricity),
    inclinationDegrees: value(orbit.inclinationDegrees),
    longitudeAscendingNodeDegrees: value(orbit.ascendingNodeDegrees),
    argumentPeriapsisDegrees: value(orbit.argumentOfPeriapsisDegrees),
    meanAnomalyAtEpochDegrees: value(orbit.meanAnomalyDegreesAtEpoch),
    ...(orbit.epochJulianDate === undefined
      ? {}
      : { epochJulianDate: value(orbit.epochJulianDate) }),
  };
}

function orbitBasis(record: SatelliteCatalogRecord): SystemTopologyBasis {
  return record.orbitQuality === "display-reconstruction" ? "illustrative" : "modelled";
}

function bodyNode(object: CatalogObject): SystemTopologyNode {
  return {
    id: object.id,
    kind: "body",
    name: object.name,
    bodyKind: bodyKind(object),
    objectId: object.id,
  };
}

function bodyKind(object: CatalogObject): SystemBodyKind {
  if (object.type === "comet" || object.type === "asteroid" || object.type === "trans-neptunian")
    return "minor-body";
  if (object.type === "spacecraft") return "artificial-object";
  if (object.type === "derived-boundary" || object.type === "inferred-region") return "unknown";
  return object.type;
}

function requiredSolarObject(id: string) {
  const object = SOLAR_OBJECTS_BY_ID.get(id);
  if (object === undefined) throw new Error(`Solar topology references missing object ${id}.`);
  return object;
}

function solarChildSystemId(hostId: string) {
  return `${hostId}-system`;
}
