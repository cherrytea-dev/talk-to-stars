import { icrsSkyOffsetToWorld } from "./coordinates";
import type {
  CelestialSystemTopology,
  KeplerianOrbitGeometry,
  SystemOrbitRelation,
} from "../celestial/celestialSystemTopology";
import { solveEllipticKepler } from "../celestial/ellipticKepler";

const J2000_UNIX_MS = Date.UTC(2000, 0, 1, 12);
const DAY_MS = 86_400_000;

export interface CataloguedTopologyOffset {
  xAu: number;
  yAu: number;
  zAu: number;
}

/** Evaluates the checked-in display reconstruction in AU relative to the system anchor. */
export function evaluateCataloguedTopologyOffsets(
  topology: CelestialSystemTopology,
  timeMs: number,
) {
  const orbitByOrbiter = new Map(topology.orbits.map((orbit) => [orbit.orbiterId, orbit]));
  const initialMeanAnomalyByOrbitId = getBarycentricPhaseOverrides(topology.orbits);
  const offsets = new Map<string, CataloguedTopologyOffset>();
  const pending = new Set<string>();
  const resolve = (nodeId: string): CataloguedTopologyOffset => {
    const existing = offsets.get(nodeId);
    if (existing) return existing;
    if (pending.has(nodeId)) return ZERO_OFFSET;
    pending.add(nodeId);
    const orbit = orbitByOrbiter.get(nodeId);
    const centre = orbit ? resolve(orbit.centreId) : ZERO_OFFSET;
    const relative = orbit
      ? evaluateOrbitOffset(orbit, timeMs, initialMeanAnomalyByOrbitId.get(orbit.id))
      : ZERO_OFFSET;
    const offset = {
      xAu: centre.xAu + relative.xAu,
      yAu: centre.yAu + relative.yAu,
      zAu: centre.zAu + relative.zAu,
    };
    pending.delete(nodeId);
    offsets.set(nodeId, offset);
    return offset;
  };
  for (const node of topology.nodes) resolve(node.id);
  return offsets;
}

export function evaluateOrbitOffset(
  orbit: SystemOrbitRelation,
  timeMs: number,
  initialMeanAnomalyOverride?: number,
): CataloguedTopologyOffset {
  const geometry = orbit.geometry;
  if (geometry.kind === "projected-separation") {
    const angle =
      ((geometry.positionAngleDegrees?.value ?? stableAngleDegrees(orbit.id)) * Math.PI) / 180;
    return {
      xAu: geometry.separationAu.value * Math.cos(angle),
      yAu: 0,
      zAu: geometry.separationAu.value * Math.sin(angle),
    };
  }
  if (geometry.kind !== "keplerian" || geometry.semimajorAxisAu === undefined) return ZERO_OFFSET;

  const semimajor = geometry.semimajorAxisAu.value;
  const eccentricity = geometry.eccentricity?.value ?? 0;
  const periodDays = geometry.orbitalPeriodDays?.value;
  const epochMs = geometry.epochJulianDate
    ? (geometry.epochJulianDate.value - 2_440_587.5) * DAY_MS
    : J2000_UNIX_MS;
  const initialMeanAnomaly =
    initialMeanAnomalyOverride ??
    ((geometry.meanAnomalyAtEpochDegrees?.value ?? stableAngleDegrees(orbit.id)) * Math.PI) / 180;
  const meanAnomaly =
    initialMeanAnomaly +
    (periodDays && periodDays > 0 ? ((timeMs - epochMs) / DAY_MS / periodDays) * Math.PI * 2 : 0);
  const eccentricAnomaly = solveEllipticKepler(meanAnomaly, eccentricity);
  const planarX = semimajor * (Math.cos(eccentricAnomaly) - eccentricity);
  const planarZ =
    semimajor * Math.sqrt(1 - eccentricity * eccentricity) * Math.sin(eccentricAnomaly);
  return orientCataloguedOrbitPoint(geometry, planarX, planarZ);
}

/** Uses the same orbital-element rotation for moving bodies and static orbit guides. */
export function orientCataloguedOrbitPoint(
  geometry: KeplerianOrbitGeometry,
  planarX: number,
  planarZ: number,
): CataloguedTopologyOffset {
  const p = rotateOrbit(
    planarX,
    planarZ,
    geometry.inclinationDegrees?.value ?? 0,
    geometry.longitudeAscendingNodeDegrees?.value ?? 0,
    geometry.argumentPeriapsisDegrees?.value ?? 0,
  );
  if (geometry.referenceFrame !== "observer-sky") return p;
  if (!geometry.skyAnchor)
    throw new Error("Observer-sky orbital elements require a reference-frame-aware provider");
  return icrsSkyOffsetToWorld(
    p.zAu,
    p.xAu,
    p.yAu,
    geometry.skyAnchor.raDegrees,
    geometry.skyAnchor.decDegrees,
  );
}

/**
 * Generated multiple-star catalogues usually provide barycentric semimajor
 * axes and a shared period, but no epoch phase. Siblings in that situation
 * belong to the same relative orbit and must not receive independent random
 * phases. Space them evenly around their common barycentre; binary siblings
 * therefore remain exactly opposite one another.
 */
function getBarycentricPhaseOverrides(orbits: readonly SystemOrbitRelation[]) {
  const groups = new Map<string, SystemOrbitRelation[]>();
  for (const orbit of orbits) {
    if (
      orbit.geometry.kind !== "keplerian" ||
      orbit.geometry.orbitalPeriodDays === undefined ||
      orbit.geometry.meanAnomalyAtEpochDegrees !== undefined
    ) {
      continue;
    }
    const key = `${orbit.centreId}:${orbit.geometry.orbitalPeriodDays.value}`;
    const group = groups.get(key) ?? [];
    group.push(orbit);
    groups.set(key, group);
  }

  const phases = new Map<string, number>();
  for (const [key, group] of groups) {
    if (group.length < 2) continue;
    group.sort((left, right) => left.id.localeCompare(right.id));
    const base = (stableAngleDegrees(key) * Math.PI) / 180;
    group.forEach((orbit, index) => {
      phases.set(orbit.id, base + (index / group.length) * Math.PI * 2);
    });
  }
  return phases;
}

function rotateOrbit(
  x: number,
  z: number,
  inclinationDegrees: number,
  nodeDegrees: number,
  periapsisDegrees: number,
): CataloguedTopologyOffset {
  const inclination = (inclinationDegrees * Math.PI) / 180;
  const node = (nodeDegrees * Math.PI) / 180;
  const periapsis = (periapsisDegrees * Math.PI) / 180;
  const periX = x * Math.cos(periapsis) - z * Math.sin(periapsis);
  const periZ = x * Math.sin(periapsis) + z * Math.cos(periapsis);
  const inclinedY = periZ * Math.sin(inclination);
  const inclinedZ = periZ * Math.cos(inclination);
  return {
    xAu: periX * Math.cos(node) - inclinedZ * Math.sin(node),
    yAu: inclinedY,
    zAu: periX * Math.sin(node) + inclinedZ * Math.cos(node),
  };
}

function stableAngleDegrees(value: string) {
  let hash = 2_166_136_261;
  for (const character of value) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16_777_619);
  }
  return (hash >>> 0) % 360;
}

const ZERO_OFFSET: CataloguedTopologyOffset = Object.freeze({ xAu: 0, yAu: 0, zAu: 0 });
