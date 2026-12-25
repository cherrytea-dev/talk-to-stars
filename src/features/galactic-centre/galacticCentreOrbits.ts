import { solveEllipticKepler } from "../celestial/ellipticKepler";
import type { CataloguedTopologyOffset } from "../stellar/cataloguedTopologyMotion";
import { icrsSkyOffsetToWorld } from "../stellar/coordinates";
import {
  GALACTIC_CENTRE_RA_DEGREES,
  GALACTIC_CENTRE_DEC_DEGREES,
} from "../cosmos/galacticReference";
import {
  getGalacticCentreOrbitAdmissionIssues,
  type GalacticCentreOrbitSolution,
  type GalacticCentrePotential,
} from "./galacticCentreCatalog";

const J2000_UNIX_MS = Date.UTC(2000, 0, 1, 12);
const DAY_MS = 86_400_000;
const JULIAN_YEAR_DAYS = 365.25;
const AU_METRES = 149_597_870_700;
const SOLAR_GM = 1.3271244e20; // IAU 2015 nominal solar mass parameter, m³/s².
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Decimal source years are interpreted as Julian years; the source does not specify a time scale. */
export function galacticCentreJulianYearToTimeMs(year: number) {
  return J2000_UNIX_MS + (year - 2000) * JULIAN_YEAR_DAYS * DAY_MS;
}

export function getGalacticCentreOrbitDimensions(
  solution: GalacticCentreOrbitSolution,
  potential: GalacticCentrePotential,
) {
  const issues = getGalacticCentreOrbitAdmissionIssues(solution, potential);
  if (issues.length) throw new Error(`Orbit ${solution.id} not admitted: ${issues.join(", ")}`);
  const semimajorAxisAu = solution.semimajorAxisArcsec!.value * potential.distanceParsecs.value;
  const orbitalPeriodDays = solution.publishedPeriodYears
    ? solution.publishedPeriodYears.value * JULIAN_YEAR_DAYS
    : (2 *
        Math.PI *
        Math.sqrt((semimajorAxisAu * AU_METRES) ** 3 / (SOLAR_GM * potential.massSolar.value))) /
      86_400;
  return { semimajorAxisAu, orbitalPeriodDays };
}

/** Right-handed ICRS tangent basis converted to the application's ECLIPJ2000 axes. */
export function galacticCentreSkyOffsetToWorld(
  eastAu: number,
  northAu: number,
  awayAu: number,
): CataloguedTopologyOffset {
  return icrsSkyOffsetToWorld(
    eastAu,
    northAu,
    awayAu,
    GALACTIC_CENTRE_RA_DEGREES,
    GALACTIC_CENTRE_DEC_DEGREES,
  );
}

/** Thiele–Innes convention: node PA north through east, ascending node recedes from us. */
export function orientGalacticCentreOrbitPoint(
  solution: GalacticCentreOrbitSolution,
  orbitalX: number,
  orbitalY: number,
) {
  const peri = radians(solution.argumentPericentreDegrees!.value);
  const node = radians(solution.ascendingNodeDegrees!.value);
  const inc = radians(solution.inclinationDegrees!.value);
  const x = orbitalX * Math.cos(peri) - orbitalY * Math.sin(peri);
  const y = orbitalX * Math.sin(peri) + orbitalY * Math.cos(peri);
  const north = x * Math.cos(node) - y * Math.sin(node) * Math.cos(inc);
  const east = x * Math.sin(node) + y * Math.cos(node) * Math.cos(inc);
  const away = y * Math.sin(inc);
  return galacticCentreSkyOffsetToWorld(east, north, away);
}

/** A prepared provider shares geometry between positions and guides; no frame work in the renderer. */
export function createGalacticCentreOrbitProvider(
  solution: GalacticCentreOrbitSolution,
  potential: GalacticCentrePotential,
) {
  const { semimajorAxisAu, orbitalPeriodDays } = getGalacticCentreOrbitDimensions(
    solution,
    potential,
  );
  const eccentricity = solution.eccentricity!.value;
  const pericentreMs = galacticCentreJulianYearToTimeMs(solution.pericentreJulianYear!.value);
  const minorAxisAu = semimajorAxisAu * Math.sqrt((1 - eccentricity) * (1 + eccentricity));
  const atEccentricAnomaly = (anomaly: number) =>
    orientGalacticCentreOrbitPoint(
      solution,
      semimajorAxisAu * (Math.cos(anomaly) - eccentricity),
      minorAxisAu * Math.sin(anomaly),
    );
  return {
    semimajorAxisAu,
    orbitalPeriodDays,
    evaluate(timeMs: number) {
      if (!Number.isFinite(timeMs)) throw new RangeError("Orbit time must be finite");
      const meanAnomaly = ((timeMs - pericentreMs) / DAY_MS / orbitalPeriodDays) * 2 * Math.PI;
      return atEccentricAnomaly(solveEllipticKepler(meanAnomaly, eccentricity));
    },
    samplePath(segments = 512): readonly CataloguedTopologyOffset[] {
      if (!Number.isInteger(segments) || segments < 16 || segments > 8192)
        throw new RangeError("Invalid orbit path resolution");
      return Array.from({ length: segments + 1 }, (_, index) =>
        atEccentricAnomaly((index / segments) * 2 * Math.PI),
      );
    },
  };
}
