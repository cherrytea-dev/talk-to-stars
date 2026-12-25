import {
  CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  type CelestialSystemTopology,
} from "../celestial/celestialSystemTopology";
import { createCelestialTopologyRegistry } from "../celestial/celestialTopologyRegistry";
import { KOTIKA_PLANET, MEOWSA_STAR_ID, MEOWSA_SYSTEM_ID } from "./meowsaSystem";

export const MEOWSA_SYSTEM_TOPOLOGY: CelestialSystemTopology = {
  schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  id: MEOWSA_SYSTEM_ID,
  name: "Система Мяусы",
  rootNodeId: MEOWSA_STAR_ID,
  spatialAnchor: {
    address: { systemId: MEOWSA_SYSTEM_ID, nodeId: MEOWSA_STAR_ID },
    basis: "illustrative",
    sourceId: "FICTIONAL-MEOWSA",
  },
  completeness: "complete",
  nodes: [
    {
      id: MEOWSA_STAR_ID,
      kind: "body",
      name: "Мяуса",
      bodyKind: "star",
      objectId: MEOWSA_STAR_ID,
    },
    {
      id: KOTIKA_PLANET.id,
      kind: "body",
      name: KOTIKA_PLANET.name,
      bodyKind: "planet",
      objectId: KOTIKA_PLANET.id,
    },
  ],
  orbits: [
    {
      id: `${KOTIKA_PLANET.id}-around-${MEOWSA_STAR_ID}`,
      orbiterId: KOTIKA_PLANET.id,
      centreId: MEOWSA_STAR_ID,
      binding: "bound",
      basis: "illustrative",
      geometry: {
        kind: "keplerian",
        semimajorAxisAu: { value: KOTIKA_PLANET.semimajorAxisAu, basis: "illustrative" },
        orbitalPeriodDays: { value: KOTIKA_PLANET.orbitalPeriodDays, basis: "illustrative" },
        eccentricity: { value: KOTIKA_PLANET.eccentricity, basis: "illustrative" },
        meanAnomalyAtEpochDegrees: {
          value: (KOTIKA_PLANET.phaseRadians * 180) / Math.PI,
          basis: "illustrative",
        },
      },
      sourceId: "FICTIONAL-MEOWSA",
    },
  ],
};

export const MEOWSA_TOPOLOGY_REGISTRY = createCelestialTopologyRegistry([MEOWSA_SYSTEM_TOPOLOGY]);
