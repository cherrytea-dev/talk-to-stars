import { COMET_IDS, getCometEphemerisPath, getCometState, isCometId } from "./cometEphemeris";
import { AU_KM } from "./solarUnits";
import {
  CHARON_GM_KM3_S2,
  PLUTO_BARYCENTER_ID,
  PLUTO_GM_KM3_S2,
  PLUTO_SYSTEM_OBJECT_IDS,
  SIMPLIFIED_ORBITS,
  type SimplifiedOrbit,
} from "./minorOrbitCatalog";
import { SATELLITE_ORBITS } from "./satelliteCatalog";

export const MODEL_START_ISO = "1800-01-01T00:00:00.000Z";
export const MODEL_END_ISO = "2050-12-31T23:59:59.999Z";
export const MODEL_SOURCE_URL = "https://ssd.jpl.nasa.gov/planets/approx_pos.html";
export const MODEL_FRAME = "ECLIPJ2000";

type Vector3Tuple = readonly [number, number, number];
type ElementTuple = readonly [number, number, number, number, number, number];

interface PlanetElements {
  base: ElementTuple;
  rate: ElementTuple;
}

const ELEMENTS: Readonly<Record<string, PlanetElements>> = {
  mercury: {
    base: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
    rate: [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  },
  venus: {
    base: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255],
    rate: [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  },
  earth: {
    base: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
    rate: [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  },
  mars: {
    base: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
    rate: [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  },
  jupiter: {
    base: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
    rate: [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  },
  saturn: {
    base: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
    rate: [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  },
  uranus: {
    base: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503],
    rate: [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  },
  neptune: {
    base: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574],
    rate: [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
  },
};

const DAY_MS = 86_400_000;
const J2000_JD = 2_451_545;
const J2000_UNIX_MS = Date.UTC(2000, 0, 1, 12);

export function calculateSolarPositions(date: Date): Map<string, Vector3Tuple> {
  const positions = new Map<string, Vector3Tuple>();
  positions.set("sun", [0, 0, 0]);

  for (const [id, elements] of Object.entries(ELEMENTS)) {
    positions.set(id, calculatePlanetPosition(elements, date));
  }

  const earth = positions.get("earth")!;
  const moon = calculateMoonOffset(date);
  positions.set("moon", [earth[0] + moon[0], earth[1] + moon[1], earth[2] + moon[2]]);

  const plutoBarycentre = calculateSimplifiedOrbitPosition(SIMPLIFIED_ORBITS.pluto, date);
  positions.set(PLUTO_BARYCENTER_ID, plutoBarycentre);

  const charonOffset = calculateSimplifiedOrbitPosition(SIMPLIFIED_ORBITS.charon, date);
  positions.set("charon", add(plutoBarycentre, charonOffset));
  positions.set(
    "pluto",
    add(plutoBarycentre, scale(charonOffset, -CHARON_GM_KM3_S2 / PLUTO_GM_KM3_S2)),
  );

  for (const [id, orbit] of Object.entries(SIMPLIFIED_ORBITS)) {
    if (id === "pluto" || id === "charon") continue;
    if (SATELLITE_ORBITS[id] && !PLUTO_SYSTEM_OBJECT_IDS.has(id)) continue;
    const parent = positions.get(orbit.parentId);
    if (!parent) continue;
    const offset = calculateSimplifiedOrbitPosition(orbit, date);
    positions.set(id, [parent[0] + offset[0], parent[1] + offset[1], parent[2] + offset[2]]);
  }
  for (const [id, orbit] of Object.entries(SATELLITE_ORBITS)) {
    if (positions.has(id)) continue;
    const parent = positions.get(orbit.parentId);
    if (!parent) continue;
    const offset = calculateSimplifiedOrbitPosition(orbit, date);
    positions.set(id, add(parent, offset));
  }
  for (const id of COMET_IDS) {
    const state = getCometState(id, date.getTime());
    if (state) positions.set(id, state.positionKm);
  }
  return positions;
}

export function calculatePlanetPositionById(id: string, date: Date) {
  const elements = ELEMENTS[id];
  return elements ? calculatePlanetPosition(elements, date) : null;
}

export function calculateOrbitOffsetsById(
  id: string,
  date: Date,
  segmentCount: number,
): Vector3Tuple[] {
  const safeSegmentCount = Math.max(8, Math.floor(segmentCount));
  if (isCometId(id)) return getCometEphemerisPath(id, safeSegmentCount, date.getTime());

  if (id === "moon") {
    const node = moonAscendingNode(date);
    const currentArgument = moonOrbitArgument(date, node);
    return Array.from({ length: safeSegmentCount + 1 }, (_, index) =>
      calculateMoonOffsetAtArgument(
        node,
        currentArgument + (index / safeSegmentCount) * Math.PI * 2,
      ),
    );
  }

  const simplifiedOrbit =
    (PLUTO_SYSTEM_OBJECT_IDS.has(id) ? SIMPLIFIED_ORBITS[id] : SATELLITE_ORBITS[id]) ??
    SIMPLIFIED_ORBITS[id];
  if (simplifiedOrbit) {
    const currentMeanAnomaly = simplifiedOrbitMeanAnomaly(simplifiedOrbit, date);
    const currentEccentricAnomaly = solveKepler(
      normalizeRadians(currentMeanAnomaly),
      simplifiedOrbit.eccentricity,
    );
    return Array.from({ length: safeSegmentCount + 1 }, (_, index) =>
      calculateSimplifiedOrbitAtEccentricAnomaly(
        simplifiedOrbit,
        currentEccentricAnomaly + (index / safeSegmentCount) * Math.PI * 2,
      ),
    );
  }

  const elements = ELEMENTS[id];
  if (!elements) return [];

  const [a, e, inclination, meanLongitude, perihelion, node] = elementsAtDate(elements, date);
  const currentMeanAnomaly = normalizeRadians(toRadians(meanLongitude - perihelion));
  const currentEccentricAnomaly = solveKepler(currentMeanAnomaly, e);
  return Array.from({ length: safeSegmentCount + 1 }, (_, index) =>
    calculatePositionFromEccentricAnomaly(
      a,
      e,
      inclination,
      perihelion,
      node,
      currentEccentricAnomaly + (index / safeSegmentCount) * Math.PI * 2,
    ),
  );
}

export function toJulianDate(date: Date) {
  return date.getTime() / DAY_MS + 2_440_587.5;
}

function calculatePlanetPosition(elements: PlanetElements, date: Date): Vector3Tuple {
  const [a, e, inclination, meanLongitude, perihelion, node] = elementsAtDate(elements, date);
  const meanAnomaly = normalizeRadians(toRadians(meanLongitude - perihelion));
  return calculatePositionFromElements(a, e, inclination, perihelion, node, meanAnomaly);
}

function elementsAtDate(elements: PlanetElements, date: Date): ElementTuple {
  const centuries = (toJulianDate(date) - J2000_JD) / 36_525;
  const values = elements.base.map((value, index) => value + elements.rate[index] * centuries);
  return [values[0], values[1], values[2], values[3], values[4], values[5]];
}

function calculatePositionFromElements(
  a: number,
  e: number,
  inclination: number,
  perihelion: number,
  node: number,
  meanAnomaly: number,
): Vector3Tuple {
  const eccentricAnomaly = solveKepler(meanAnomaly, e);
  return calculatePositionFromEccentricAnomaly(
    a,
    e,
    inclination,
    perihelion,
    node,
    eccentricAnomaly,
  );
}

function calculatePositionFromEccentricAnomaly(
  a: number,
  e: number,
  inclination: number,
  perihelion: number,
  node: number,
  eccentricAnomaly: number,
): Vector3Tuple {
  const argumentOfPerihelion = perihelion - node;
  const xPrime = a * (Math.cos(eccentricAnomaly) - e);
  const yPrime = a * Math.sqrt(1 - e * e) * Math.sin(eccentricAnomaly);
  const omega = toRadians(argumentOfPerihelion);
  const ascendingNode = toRadians(node);
  const orbitInclination = toRadians(inclination);
  const cosOmega = Math.cos(omega);
  const sinOmega = Math.sin(omega);
  const cosNode = Math.cos(ascendingNode);
  const sinNode = Math.sin(ascendingNode);
  const cosInclination = Math.cos(orbitInclination);
  const sinInclination = Math.sin(orbitInclination);

  return [
    ((cosOmega * cosNode - sinOmega * sinNode * cosInclination) * xPrime +
      (-sinOmega * cosNode - cosOmega * sinNode * cosInclination) * yPrime) *
      AU_KM,
    ((cosOmega * sinNode + sinOmega * cosNode * cosInclination) * xPrime +
      (-sinOmega * sinNode + cosOmega * cosNode * cosInclination) * yPrime) *
      AU_KM,
    (sinOmega * sinInclination * xPrime + cosOmega * sinInclination * yPrime) * AU_KM,
  ];
}

function calculateMoonOffset(date: Date): Vector3Tuple {
  const node = moonAscendingNode(date);
  return calculateMoonOffsetAtArgument(node, moonOrbitArgument(date, node));
}

function moonOrbitArgument(date: Date, node: number) {
  const daysSinceJ2000 = (date.getTime() - J2000_UNIX_MS) / DAY_MS;
  const meanLongitude = toRadians(218.316 + 13.176396 * daysSinceJ2000);
  return meanLongitude - node;
}

function moonAscendingNode(date: Date) {
  const daysSinceJ2000 = (date.getTime() - J2000_UNIX_MS) / DAY_MS;
  return toRadians(125.045 - 0.0529538 * daysSinceJ2000);
}

function calculateMoonOffsetAtArgument(node: number, argument: number): Vector3Tuple {
  const inclination = toRadians(5.145);
  const radius = 384_400;

  return [
    radius *
      (Math.cos(node) * Math.cos(argument) -
        Math.sin(node) * Math.sin(argument) * Math.cos(inclination)),
    radius *
      (Math.sin(node) * Math.cos(argument) +
        Math.cos(node) * Math.sin(argument) * Math.cos(inclination)),
    radius * Math.sin(argument) * Math.sin(inclination),
  ];
}

function calculateSimplifiedOrbitPosition(orbit: SimplifiedOrbit, date: Date): Vector3Tuple {
  return calculateSimplifiedOrbitAtAnomaly(orbit, simplifiedOrbitMeanAnomaly(orbit, date));
}

function simplifiedOrbitMeanAnomaly(orbit: SimplifiedOrbit, date: Date) {
  const daysSinceEpoch = toJulianDate(date) - (orbit.epochJulianDate ?? J2000_JD);
  return (
    toRadians(orbit.meanAnomalyDegreesAtEpoch) +
    (daysSinceEpoch / orbit.orbitalPeriodDays) * Math.PI * 2
  );
}

function add(a: Vector3Tuple, b: Vector3Tuple): Vector3Tuple {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function scale(vector: Vector3Tuple, factor: number): Vector3Tuple {
  return [vector[0] * factor, vector[1] * factor, vector[2] * factor];
}

function calculateSimplifiedOrbitAtAnomaly(
  orbit: SimplifiedOrbit,
  meanAnomaly: number,
): Vector3Tuple {
  const eccentricAnomaly = solveKepler(normalizeRadians(meanAnomaly), orbit.eccentricity);
  return calculateSimplifiedOrbitAtEccentricAnomaly(orbit, eccentricAnomaly);
}

function calculateSimplifiedOrbitAtEccentricAnomaly(
  orbit: SimplifiedOrbit,
  eccentricAnomaly: number,
): Vector3Tuple {
  const xPrime = orbit.semimajorAxisKm * (Math.cos(eccentricAnomaly) - orbit.eccentricity);
  const yPrime =
    orbit.semimajorAxisKm *
    Math.sqrt(1 - orbit.eccentricity * orbit.eccentricity) *
    Math.sin(eccentricAnomaly);
  const omega = toRadians(orbit.argumentOfPeriapsisDegrees);
  const node = toRadians(orbit.ascendingNodeDegrees);
  const inclination = toRadians(orbit.inclinationDegrees);
  const cosOmega = Math.cos(omega);
  const sinOmega = Math.sin(omega);
  const cosNode = Math.cos(node);
  const sinNode = Math.sin(node);
  const cosInclination = Math.cos(inclination);
  const sinInclination = Math.sin(inclination);

  const local: Vector3Tuple = [
    (cosOmega * cosNode - sinOmega * sinNode * cosInclination) * xPrime +
      (-sinOmega * cosNode - cosOmega * sinNode * cosInclination) * yPrime,
    (cosOmega * sinNode + sinOmega * cosNode * cosInclination) * xPrime +
      (-sinOmega * sinNode + cosOmega * cosNode * cosInclination) * yPrime,
    sinOmega * sinInclination * xPrime + cosOmega * sinInclination * yPrime,
  ];
  return orbit.referenceFrame && orbit.referenceFrame !== "ecliptic"
    ? referenceFrameToEcliptic(local, orbit.framePoleRaDegrees, orbit.framePoleDecDegrees)
    : local;
}

function referenceFrameToEcliptic(
  vector: Vector3Tuple,
  poleRaDegrees: number | undefined,
  poleDecDegrees: number | undefined,
): Vector3Tuple {
  if (poleRaDegrees == null || poleDecDegrees == null) return vector;
  const ra = toRadians(poleRaDegrees);
  const dec = toRadians(poleDecDegrees);
  const z: Vector3Tuple = [
    Math.cos(dec) * Math.cos(ra),
    Math.cos(dec) * Math.sin(ra),
    Math.sin(dec),
  ];
  const nodeLength = Math.hypot(z[0], z[1]);
  const x: Vector3Tuple =
    nodeLength > 1e-12 ? [-z[1] / nodeLength, z[0] / nodeLength, 0] : [1, 0, 0];
  const y: Vector3Tuple = [
    z[1] * x[2] - z[2] * x[1],
    z[2] * x[0] - z[0] * x[2],
    z[0] * x[1] - z[1] * x[0],
  ];
  const icrf: Vector3Tuple = [
    x[0] * vector[0] + y[0] * vector[1] + z[0] * vector[2],
    x[1] * vector[0] + y[1] * vector[1] + z[1] * vector[2],
    x[2] * vector[0] + y[2] * vector[1] + z[2] * vector[2],
  ];
  const obliquity = toRadians(23.439291111);
  return [
    icrf[0],
    icrf[1] * Math.cos(obliquity) + icrf[2] * Math.sin(obliquity),
    -icrf[1] * Math.sin(obliquity) + icrf[2] * Math.cos(obliquity),
  ];
}

function solveKepler(meanAnomaly: number, eccentricity: number) {
  let eccentricAnomaly = meanAnomaly + eccentricity * Math.sin(meanAnomaly);

  for (let iteration = 0; iteration < 12; iteration += 1) {
    const delta =
      (meanAnomaly - (eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly))) /
      (1 - eccentricity * Math.cos(eccentricAnomaly));
    eccentricAnomaly += delta;
    if (Math.abs(delta) < 1e-12) break;
  }

  return eccentricAnomaly;
}

function normalizeRadians(value: number) {
  const twoPi = Math.PI * 2;
  return ((((value + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
}

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}
