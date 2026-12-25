import { Vector3 } from "three/webgpu";

import { DISPLAY_UNIT_KM } from "../solar/solarCatalog";

export const LIGHT_YEAR_KM = 9_460_730_472_580.8;
export const PARSEC_LIGHT_YEARS = 3.261563777;
export const J2000_OBLIQUITY_DEGREES = 23.4392911;
export const PARSEC_DISPLAY_UNITS = (PARSEC_LIGHT_YEARS * LIGHT_YEAR_KM) / DISPLAY_UNIT_KM;

/** ICRS tangent offsets (east, north, away from observer) into world-axis AU. */
export function icrsSkyOffsetToWorld(
  eastAu: number,
  northAu: number,
  awayAu: number,
  raDegrees: number,
  decDegrees: number,
) {
  const ra = degreesToRadians(raDegrees);
  const dec = degreesToRadians(decDegrees);
  const x =
    -eastAu * Math.sin(ra) -
    northAu * Math.sin(dec) * Math.cos(ra) +
    awayAu * Math.cos(dec) * Math.cos(ra);
  const y =
    eastAu * Math.cos(ra) -
    northAu * Math.sin(dec) * Math.sin(ra) +
    awayAu * Math.cos(dec) * Math.sin(ra);
  const z = northAu * Math.cos(dec) + awayAu * Math.sin(dec);
  const tilt = degreesToRadians(J2000_OBLIQUITY_DEGREES);
  return {
    xAu: x,
    yAu: -Math.sin(tilt) * y + Math.cos(tilt) * z,
    zAu: -(Math.cos(tilt) * y + Math.sin(tilt) * z),
  };
}

/**
 * Converts Gaia ICRS right ascension, declination and parallax into the
 * renderer's ECLIPJ2000 frame (+Y is ecliptic north).
 */
export function icrsToDisplayPosition(
  raDegrees: number,
  decDegrees: number,
  parallaxMas: number,
  output = new Vector3(),
) {
  return icrsDistanceToDisplayPosition(
    raDegrees,
    decDegrees,
    parallaxMasToParsecs(parallaxMas),
    output,
  );
}

/** Converts an ICRS direction plus an independently measured distance. */
export function icrsDistanceToDisplayPosition(
  raDegrees: number,
  decDegrees: number,
  distanceParsecs: number,
  output = new Vector3(),
) {
  if (!Number.isFinite(distanceParsecs) || distanceParsecs < 0) {
    throw new RangeError("Distance must be a non-negative finite value");
  }
  const distanceDisplayUnits = distanceParsecs * PARSEC_DISPLAY_UNITS;
  const ra = degreesToRadians(raDegrees);
  const dec = degreesToRadians(decDegrees);
  const obliquity = degreesToRadians(J2000_OBLIQUITY_DEGREES);

  const equatorialX = Math.cos(dec) * Math.cos(ra);
  const equatorialY = Math.cos(dec) * Math.sin(ra);
  const equatorialZ = Math.sin(dec);
  const eclipticX = equatorialX;
  const eclipticY = Math.cos(obliquity) * equatorialY + Math.sin(obliquity) * equatorialZ;
  const eclipticZ = -Math.sin(obliquity) * equatorialY + Math.cos(obliquity) * equatorialZ;

  // Renderer +Y is ecliptic north. Negating ecliptic Y on renderer Z keeps
  // the basis right-handed; (X, Z, Y) would mirror the celestial sphere.
  return output.set(eclipticX, eclipticZ, -eclipticY).multiplyScalar(distanceDisplayUnits);
}

/** Converts heliocentric Galactic Cartesian parsecs (X toward Galactic centre) to renderer axes. */
export function galacticCartesianParsecsToDisplay(
  galacticX: number,
  galacticY: number,
  galacticZ: number,
  output = new Vector3(),
) {
  // Transpose of the IAU ICRS→Galactic rotation matrix used by Gaia/astropy.
  const equatorialX =
    -0.0548755604 * galacticX + 0.4941094279 * galacticY - 0.867666149 * galacticZ;
  const equatorialY = -0.8734370902 * galacticX - 0.44482963 * galacticY - 0.1980763734 * galacticZ;
  const equatorialZ =
    -0.4838350155 * galacticX + 0.7469822445 * galacticY + 0.4559837762 * galacticZ;
  const obliquity = degreesToRadians(J2000_OBLIQUITY_DEGREES);
  const eclipticX = equatorialX;
  const eclipticY = Math.cos(obliquity) * equatorialY + Math.sin(obliquity) * equatorialZ;
  const eclipticZ = -Math.sin(obliquity) * equatorialY + Math.cos(obliquity) * equatorialZ;
  return output.set(eclipticX, eclipticZ, -eclipticY).multiplyScalar(PARSEC_DISPLAY_UNITS);
}

export function displayPositionToIcrs(position: Vector3) {
  const distanceDisplayUnits = position.length();
  if (distanceDisplayUnits === 0) {
    return { raDegrees: 0, decDegrees: 0, distanceParsecs: 0 };
  }

  const obliquity = degreesToRadians(J2000_OBLIQUITY_DEGREES);
  const eclipticX = position.x / distanceDisplayUnits;
  const eclipticY = -position.z / distanceDisplayUnits;
  const eclipticZ = position.y / distanceDisplayUnits;
  const equatorialX = eclipticX;
  const equatorialY = Math.cos(obliquity) * eclipticY - Math.sin(obliquity) * eclipticZ;
  const equatorialZ = Math.sin(obliquity) * eclipticY + Math.cos(obliquity) * eclipticZ;
  const raDegrees = (radiansToDegrees(Math.atan2(equatorialY, equatorialX)) + 360) % 360;
  const decDegrees = radiansToDegrees(Math.asin(clampUnit(equatorialZ)));
  const distanceParsecs =
    (distanceDisplayUnits * DISPLAY_UNIT_KM) / (PARSEC_LIGHT_YEARS * LIGHT_YEAR_KM);

  return { raDegrees, decDegrees, distanceParsecs };
}

export function parallaxMasToParsecs(parallaxMas: number) {
  if (!Number.isFinite(parallaxMas) || parallaxMas <= 0) {
    throw new RangeError("Parallax must be a positive finite value");
  }
  return 1_000 / parallaxMas;
}

export function parallaxDistanceUncertaintyParsecs(parallaxMas: number, errorMas: number) {
  return (1_000 * Math.max(errorMas, 0)) / (parallaxMas * parallaxMas);
}

function degreesToRadians(value: number) {
  return (value * Math.PI) / 180;
}

function radiansToDegrees(value: number) {
  return (value * 180) / Math.PI;
}

function clampUnit(value: number) {
  return Math.min(1, Math.max(-1, value));
}
