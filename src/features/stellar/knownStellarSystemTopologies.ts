import {
  CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  type CelestialSystemTopology,
  type SystemOrbitGeometry,
  type SystemOrbitRelation,
  type SystemTopologyNode,
  type SystemTopologyValue,
} from "../celestial/celestialSystemTopology";
import { createCelestialTopologyRegistry } from "../celestial/celestialTopologyRegistry";
import {
  AU_MIC_STAR_ID,
  AU_MIC_SYSTEM_ID,
  EPSILON_INDI_A_STAR_ID,
  EPSILON_INDI_A_SYSTEM_ID,
  EXOPLANET_PILOT_PLANETS,
  GJ_887_STAR_ID,
  GJ_887_SYSTEM_ID,
} from "./exoplanetPilotCatalog";
import {
  ALPHA_CENTAURI_A_ID,
  ALPHA_CENTAURI_B_ID,
  ALPHA_CENTAURI_SYSTEM_ID,
  KEPLER_16_A_ID,
  KEPLER_16_B_STAR_ID,
  KEPLER_16_PLANET,
  KEPLER_16_SYSTEM_ID,
  KNOWN_STELLAR_SYSTEMS_BY_ID,
  PROXIMA_CENTAURI_ID,
  TRAPPIST_PLANETS,
  TRAPPIST_STAR_ID,
  type ExoplanetObject,
} from "./stellarSystemCatalog";
import { EPSILON_INDI_BA_ID, EPSILON_INDI_BB_ID } from "./stellarCatalog";
import { EXOPLANET_MULTIPLE_TOPOLOGIES_BY_HOST_ID } from "./exoplanetMultipleTopologyCatalog";
import {
  STELLAR_SYSTEM_MOTION_MODELS_BY_ID,
  type StellarSystemComponentMotion,
  type StellarSystemMotionModel,
} from "./stellarSystemMotionCatalog";

export const KEPLER_16_BARYCENTRE_ID = "kepler-16-barycentre";
export const ALPHA_CENTAURI_AB_SYSTEM_ID = "alpha-centauri-ab-system";
export const ALPHA_CENTAURI_AB_BARYCENTRE_ID = "alpha-centauri-ab-barycentre";

const trappistSystem = requiredLegacySystem(TRAPPIST_STAR_ID);
const kepler16System = requiredLegacySystem(KEPLER_16_SYSTEM_ID);
const alphaCentauriSystem = requiredLegacySystem(ALPHA_CENTAURI_SYSTEM_ID);
const auMicSystem = requiredLegacySystem(AU_MIC_SYSTEM_ID);
const epsilonIndiSystem = requiredLegacySystem(EPSILON_INDI_A_SYSTEM_ID);
const epsilonIndiMultiple = requiredMultipleTopology("nea:host:eps ind a");
const gj887System = requiredLegacySystem(GJ_887_SYSTEM_ID);
const kepler16Motion = requiredMotionModel(KEPLER_16_SYSTEM_ID);
const alphaCentauriMotion = requiredMotionModel(ALPHA_CENTAURI_SYSTEM_ID);

export const TRAPPIST_1_TOPOLOGY: CelestialSystemTopology = {
  schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  id: TRAPPIST_STAR_ID,
  name: trappistSystem.name,
  rootNodeId: TRAPPIST_STAR_ID,
  spatialAnchor: {
    address: { systemId: TRAPPIST_STAR_ID, nodeId: TRAPPIST_STAR_ID },
    basis: "real",
    sourceId: trappistSystem.sourceUrl,
  },
  completeness: "complete",
  nodes: [starNode(TRAPPIST_STAR_ID, "TRAPPIST-1"), ...TRAPPIST_PLANETS.map(planetNode)],
  orbits: TRAPPIST_PLANETS.map((planet) => planetOrbit(planet, TRAPPIST_STAR_ID)),
};

export const KEPLER_16_TOPOLOGY: CelestialSystemTopology = {
  schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  id: KEPLER_16_SYSTEM_ID,
  name: kepler16System.name,
  rootNodeId: KEPLER_16_BARYCENTRE_ID,
  spatialAnchor: {
    address: { systemId: KEPLER_16_SYSTEM_ID, nodeId: KEPLER_16_A_ID },
    basis: "real",
    sourceId: kepler16System.sourceUrl,
  },
  completeness: "complete",
  nodes: [
    barycentreNode(KEPLER_16_BARYCENTRE_ID),
    starNode(KEPLER_16_A_ID, "Kepler-16 A"),
    starNode(KEPLER_16_B_STAR_ID, "Kepler-16 B"),
    planetNode(KEPLER_16_PLANET),
  ],
  orbits: [
    componentOrbit(
      kepler16Motion,
      requiredComponent(kepler16Motion, KEPLER_16_A_ID),
      KEPLER_16_BARYCENTRE_ID,
    ),
    componentOrbit(
      kepler16Motion,
      requiredComponent(kepler16Motion, KEPLER_16_B_STAR_ID),
      KEPLER_16_BARYCENTRE_ID,
    ),
    planetOrbit(KEPLER_16_PLANET, KEPLER_16_BARYCENTRE_ID),
  ],
};

export const ALPHA_CENTAURI_AB_TOPOLOGY: CelestialSystemTopology = {
  schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  id: ALPHA_CENTAURI_AB_SYSTEM_ID,
  name: "Alpha Centauri AB",
  rootNodeId: ALPHA_CENTAURI_AB_BARYCENTRE_ID,
  spatialAnchor: {
    address: { systemId: ALPHA_CENTAURI_AB_SYSTEM_ID, nodeId: ALPHA_CENTAURI_A_ID },
    basis: "real",
    sourceId: alphaCentauriSystem.sourceUrl,
  },
  completeness: "complete",
  nodes: [
    barycentreNode(ALPHA_CENTAURI_AB_BARYCENTRE_ID),
    starNode(ALPHA_CENTAURI_A_ID, "Alpha Centauri A"),
    starNode(ALPHA_CENTAURI_B_ID, "Alpha Centauri B"),
  ],
  orbits: [
    componentOrbit(
      alphaCentauriMotion,
      requiredComponent(alphaCentauriMotion, ALPHA_CENTAURI_A_ID),
      ALPHA_CENTAURI_AB_BARYCENTRE_ID,
    ),
    componentOrbit(
      alphaCentauriMotion,
      requiredComponent(alphaCentauriMotion, ALPHA_CENTAURI_B_ID),
      ALPHA_CENTAURI_AB_BARYCENTRE_ID,
    ),
  ],
};

const proximaComponent = requiredComponent(alphaCentauriMotion, PROXIMA_CENTAURI_ID);

export const ALPHA_CENTAURI_TOPOLOGY: CelestialSystemTopology = {
  schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  id: ALPHA_CENTAURI_SYSTEM_ID,
  name: alphaCentauriSystem.name,
  rootNodeId: "alpha-centauri-ab-ref",
  spatialAnchor: {
    address: { systemId: ALPHA_CENTAURI_AB_SYSTEM_ID, nodeId: ALPHA_CENTAURI_A_ID },
    basis: "real",
    sourceId: alphaCentauriSystem.sourceUrl,
  },
  completeness: "complete",
  nodes: [
    {
      id: "alpha-centauri-ab-ref",
      kind: "system-reference",
      name: "Alpha Centauri AB",
      systemId: ALPHA_CENTAURI_AB_SYSTEM_ID,
    },
    starNode(PROXIMA_CENTAURI_ID, "Proxima Centauri"),
  ],
  orbits: [
    componentOrbit(
      alphaCentauriMotion,
      proximaComponent,
      "alpha-centauri-ab-ref",
      "proxima-around-alpha-centauri-ab",
    ),
  ],
};

const gj887Planets = EXOPLANET_PILOT_PLANETS.filter(
  (planet) => planet.systemId === GJ_887_SYSTEM_ID,
);
const auMicPlanets = EXOPLANET_PILOT_PLANETS.filter(
  (planet) => planet.systemId === AU_MIC_SYSTEM_ID,
);
const epsilonIndiPlanets = EXOPLANET_PILOT_PLANETS.filter(
  (planet) => planet.systemId === EPSILON_INDI_A_SYSTEM_ID,
);

export const GJ_887_TOPOLOGY: CelestialSystemTopology = singleStarPilotTopology(
  gj887System,
  GJ_887_STAR_ID,
  gj887Planets,
);

export const AU_MIC_TOPOLOGY: CelestialSystemTopology = singleStarPilotTopology(
  auMicSystem,
  AU_MIC_STAR_ID,
  auMicPlanets,
);

export const EPSILON_INDI_A_TOPOLOGY: CelestialSystemTopology = {
  schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  id: EPSILON_INDI_A_SYSTEM_ID,
  name: epsilonIndiSystem.name,
  rootNodeId: EPSILON_INDI_A_SYSTEM_ID,
  spatialAnchor: {
    address: { systemId: EPSILON_INDI_A_SYSTEM_ID, nodeId: EPSILON_INDI_A_STAR_ID },
    basis: "real",
    sourceId: epsilonIndiSystem.sourceUrl,
  },
  completeness: "partial",
  nodes: [
    {
      id: EPSILON_INDI_A_SYSTEM_ID,
      kind: "barycentre",
      name: "Epsilon Indi system barycentre",
      role: "system",
    },
    {
      id: "epsilon-indi-b-barycentre",
      kind: "barycentre",
      name: "Epsilon Indi B barycentre",
      role: "subsystem",
    },
    starNode(EPSILON_INDI_A_STAR_ID, "Epsilon Indi A"),
    {
      id: EPSILON_INDI_BA_ID,
      kind: "body",
      name: "Epsilon Indi Ba",
      bodyKind: "brown-dwarf",
      objectId: EPSILON_INDI_BA_ID,
    },
    {
      id: EPSILON_INDI_BB_ID,
      kind: "body",
      name: "Epsilon Indi Bb",
      bodyKind: "brown-dwarf",
      objectId: EPSILON_INDI_BB_ID,
    },
    ...epsilonIndiPlanets.map(planetNode),
  ],
  orbits: [
    ...epsilonIndiMultiple.orbits.map(remapEpsilonIndiOrbit),
    ...epsilonIndiPlanets.map((planet) => planetOrbit(planet, EPSILON_INDI_A_STAR_ID)),
  ],
};

export const SCIENTIFIC_STELLAR_SYSTEM_TOPOLOGIES: readonly CelestialSystemTopology[] = [
  TRAPPIST_1_TOPOLOGY,
  KEPLER_16_TOPOLOGY,
  ALPHA_CENTAURI_TOPOLOGY,
  ALPHA_CENTAURI_AB_TOPOLOGY,
  GJ_887_TOPOLOGY,
  AU_MIC_TOPOLOGY,
  EPSILON_INDI_A_TOPOLOGY,
];

export const SCIENTIFIC_STELLAR_TOPOLOGY_REGISTRY = createCelestialTopologyRegistry(
  SCIENTIFIC_STELLAR_SYSTEM_TOPOLOGIES,
);

function planetNode(planet: ExoplanetObject): SystemTopologyNode {
  return {
    id: planet.id,
    kind: "body",
    name: planet.name,
    bodyKind: "planet",
    objectId: planet.id,
  };
}

function starNode(id: string, name: string): SystemTopologyNode {
  return { id, kind: "body", name, bodyKind: "star", objectId: id };
}

function barycentreNode(id: string): SystemTopologyNode {
  return { id, kind: "barycentre", name: id, role: "system" };
}

function planetOrbit(planet: ExoplanetObject, centreId: string): SystemOrbitRelation {
  return {
    id: `${planet.id}-around-${centreId}`,
    orbiterId: planet.id,
    centreId,
    binding: "bound",
    basis: planet.visualizationBasis ?? (planet.fictional ? "illustrative" : "real"),
    geometry: planetGeometry(planet),
    sourceId: planet.sourceUrl || undefined,
  };
}

function planetGeometry(planet: ExoplanetObject): SystemOrbitGeometry {
  const value = <T>(
    rawValue: T,
    basis: SystemTopologyValue<T>["basis"] = planet.fictional ? "illustrative" : "real",
  ): SystemTopologyValue<T> => ({
    value: rawValue,
    basis,
  });
  return {
    kind: "keplerian",
    semimajorAxisAu: value(planet.semimajorAxisAu, planet.semimajorAxisBasis),
    orbitalPeriodDays: value(planet.orbitalPeriodDays, planet.orbitalPeriodBasis),
    eccentricity: value(planet.eccentricity, planet.eccentricityBasis),
    meanAnomalyAtEpochDegrees: {
      value: (planet.phaseRadians * 180) / Math.PI,
      basis: planet.phaseBasis ?? "illustrative",
    },
  };
}

function singleStarPilotTopology(
  system: { id: string; name: string; sourceUrl: string },
  starId: string,
  planets: readonly ExoplanetObject[],
): CelestialSystemTopology {
  return {
    schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
    id: system.id,
    name: system.name,
    rootNodeId: starId,
    spatialAnchor: {
      address: { systemId: system.id, nodeId: starId },
      basis: "real",
      sourceId: system.sourceUrl,
    },
    completeness: "partial",
    nodes: [starNode(starId, system.name), ...planets.map(planetNode)],
    orbits: planets.map((planet) => planetOrbit(planet, starId)),
  };
}

function componentOrbit(
  model: StellarSystemMotionModel,
  component: StellarSystemComponentMotion,
  centreId: string,
  id = `${component.id}-around-${centreId}`,
): SystemOrbitRelation {
  const modelled = (value: number): SystemTopologyValue<number> => ({ value, basis: "modelled" });
  const orbitalPeriodDays = component.orbitalPeriodDays ?? model.binaryPeriodDays;
  return {
    id,
    orbiterId: component.id,
    centreId,
    binding: "bound",
    basis: "real",
    geometry:
      orbitalPeriodDays === undefined
        ? { kind: "unknown" }
        : {
            kind: "keplerian",
            semimajorAxisAu: modelled(component.barycentricSemimajorAxisAu),
            orbitalPeriodDays: modelled(orbitalPeriodDays),
            eccentricity: modelled(component.orbitEccentricity ?? model.binaryEccentricity ?? 0),
            inclinationDegrees: modelled(component.orbitInclinationDegrees ?? 0),
            longitudeAscendingNodeDegrees: modelled(component.orbitLongitudeDegrees ?? 0),
            argumentPeriapsisDegrees: modelled(component.orbitArgumentDegrees ?? 0),
            meanAnomalyAtEpochDegrees: modelled(
              ((component.meanAnomalyAtEpochRadians ?? component.phaseOffsetRadians) * 180) /
                Math.PI,
            ),
          },
    sourceId: KNOWN_STELLAR_SYSTEMS_BY_ID.get(model.systemId)?.sourceUrl,
  };
}

function requiredLegacySystem(id: string) {
  const system = KNOWN_STELLAR_SYSTEMS_BY_ID.get(id);
  if (system === undefined) throw new Error(`Missing current stellar system ${id}.`);
  return system;
}

function requiredMultipleTopology(hostId: string) {
  const topology = EXOPLANET_MULTIPLE_TOPOLOGIES_BY_HOST_ID.get(hostId);
  if (topology === undefined) throw new Error(`Missing multiple-star topology for ${hostId}`);
  return topology;
}

function remapEpsilonIndiOrbit(orbit: SystemOrbitRelation): SystemOrbitRelation {
  const nodeIds: Readonly<Record<string, string>> = {
    "msc-root": EPSILON_INDI_A_SYSTEM_ID,
    "msc-subsystem-B": "epsilon-indi-b-barycentre",
    "msc-component-A": EPSILON_INDI_A_STAR_ID,
    "msc-component-Ba": EPSILON_INDI_BA_ID,
    "msc-component-Bb": EPSILON_INDI_BB_ID,
  };
  return {
    ...orbit,
    id: `epsilon-indi:${orbit.id}`,
    orbiterId: nodeIds[orbit.orbiterId] ?? orbit.orbiterId,
    centreId: nodeIds[orbit.centreId] ?? orbit.centreId,
  };
}

function requiredMotionModel(id: string) {
  const model = STELLAR_SYSTEM_MOTION_MODELS_BY_ID.get(id);
  if (model === undefined) throw new Error(`Missing motion model for ${id}.`);
  return model;
}

function requiredComponent(model: StellarSystemMotionModel, id: string) {
  const component = model.components.find((candidate) => candidate.id === id);
  if (component === undefined) throw new Error(`Missing motion parameters for ${id}.`);
  return component;
}
