import type {
  CelestialSystemTopology,
  SystemOrbitRelation,
} from "../celestial/celestialSystemTopology";

export const GAIA14_HOST = "nea:host:gaia-14 a";
export const GAIA14_ID = "nea:system:gaia-14 a";
export const GAIA14_PLANET = "Gaia-14 AB b";
export const GAIA14_SOURCE = "https://arxiv.org/abs/2612.06171";
export const GAIA14_ANCHOR = { raDegrees: 0.2207678, decDegrees: -12.8294753 };
const masses = [0.987, 0.335];
const innerMass = masses[0] + masses[1];
export const GAIA14_TOTAL_MASS = innerMass + 0.0194;

// Section 6.4, joint Gaia astrometry + RVS solution. Both published a_p
// values describe reflex motion. Recover relative axes from Kepler's law.
export function gaia14Topology(primaryId: string): CelestialSystemTopology {
  const sourceId = GAIA14_SOURCE;
  const period = 34.5442;
  const a = Math.cbrt(innerMass * (period / 365.25) ** 2);
  const measured = (value: number) => ({ value, basis: "real" as const, sourceId });
  const orbits: SystemOrbitRelation[] = ["A", "B"].map((orbiterId, i) => ({
    id: "gaia14-" + orbiterId,
    orbiterId,
    centreId: "AB",
    binding: "bound",
    basis: "modelled",
    sourceId,
    geometry: {
      kind: "keplerian",
      referenceFrame: "observer-sky",
      skyAnchor: GAIA14_ANCHOR,
      semimajorAxisAu: { value: (a * masses[1 - i]) / innerMass, basis: "modelled", sourceId },
      orbitalPeriodDays: measured(period),
      eccentricity: measured(0.2),
      inclinationDegrees: measured(98.7),
      longitudeAscendingNodeDegrees: measured(144.3),
      argumentPeriapsisDegrees: measured((267.3 + 180 * i) % 360),
      meanAnomalyAtEpochDegrees: { value: 0, basis: "illustrative" },
    },
  }));
  return {
    schemaVersion: 1,
    id: GAIA14_ID,
    name: "Gaia-14 system",
    rootNodeId: "AB",
    completeness: "partial",
    spatialAnchor: { address: { systemId: GAIA14_ID, nodeId: "AB" }, basis: "real", sourceId },
    nodes: [
      { kind: "barycentre", role: "system", name: "Gaia-14 barycentre", id: "AB" },
      { kind: "body", bodyKind: "star", objectId: primaryId, name: "Gaia-14 A", id: "A" },
      { kind: "body", bodyKind: "star", objectId: "gaia-14-b-star", name: "Gaia-14 B", id: "B" },
    ],
    orbits,
  };
}
