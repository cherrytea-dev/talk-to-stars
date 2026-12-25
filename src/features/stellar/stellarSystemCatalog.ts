import { EXOMOON_SYSTEMS } from "./exomoonCatalog";
import { authorMode } from "../../app/authorMode";
import { Vector3 } from "three/webgpu";

import { AU_DISPLAY_UNITS } from "../solar/solarUnits";
import { KOTIKA_PLANET, MEOWSA_SYSTEM } from "../fictional/meowsaSystem";
import {
  AU_MIC_SYSTEM_ID,
  EPSILON_INDI_A_SYSTEM_ID,
  EXOPLANET_PILOT_PLANETS,
  GJ_887_SYSTEM_ID,
  NASA_EXOPLANET_ARCHIVE_SOURCE_URL,
} from "./exoplanetPilotCatalog";
import type { ExoplanetOrbitCentreKind, ExoplanetValueBasis } from "./exoplanetImportPolicy";

export const EARTH_RADIUS_DISPLAY_UNITS = 0.006371;
export const TRAPPIST_STAR_ID = "gaia-trappist-1";
export const KEPLER_16_SYSTEM_ID = "kepler-16";
export const KEPLER_16_A_ID = "kepler-16-a";
export const KEPLER_16_B_STAR_ID = "kepler-16-b-star";
export const ALPHA_CENTAURI_SYSTEM_ID = "alpha-centauri";
export const ALPHA_CENTAURI_A_ID = "alpha-centauri-a";
export const ALPHA_CENTAURI_B_ID = "alpha-centauri-b";
export const PROXIMA_CENTAURI_ID = "gaia-proxima-centauri";
export const TRAPPIST_SYSTEM_SOURCE_URL =
  "https://exoplanetarchive.ipac.caltech.edu/overview/TRAPPIST-1";
export const KEPLER_16_SOURCE_URL = "https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-16";

const J2000_UNIX_MS = Date.UTC(2000, 0, 1, 12);
const DAY_MS = 86_400_000;

export interface ExoplanetObject {
  id: string;
  name: string;
  aliases: readonly string[];
  systemId: string;
  hostName: string;
  sourceUrl: string;
  radiusEarth: number;
  massEarth: number | null;
  semimajorAxisAu: number;
  orbitalPeriodDays: number;
  eccentricity: number;
  phaseRadians: number;
  color: string;
  summary: string;
  externalId?: string;
  visualizationBasis?: ExoplanetValueBasis;
  radiusBasis?: ExoplanetValueBasis;
  massBasis?: ExoplanetValueBasis;
  semimajorAxisBasis?: ExoplanetValueBasis;
  orbitalPeriodBasis?: ExoplanetValueBasis;
  eccentricityBasis?: ExoplanetValueBasis;
  phaseBasis?: ExoplanetValueBasis;
  orbitCentreId?: string;
  orbitCentreKind?: ExoplanetOrbitCentreKind;
  orbitCentreBasis?: ExoplanetValueBasis;
  fictional?: true;
}

export interface KnownStellarSystem {
  id: string;
  name: string;
  aliases: readonly string[];
  sourceLabel: string;
  sourceUrl: string;
  summary: string;
  fictional?: true;
}

const TRAPPIST_PLANET_DATA = [
  ["b", 1.116, 1.374, 0.01154, 1.510826, 0.15, "#d1a478"],
  ["c", 1.097, 1.308, 0.0158, 2.421937, 1.0, "#c58d68"],
  ["d", 0.788, 0.388, 0.02227, 4.049219, 2.0, "#9e927f"],
  ["e", 0.92, 0.692, 0.02925, 6.101013, 2.8, "#78a9a0"],
  ["f", 1.045, 1.039, 0.03849, 9.20754, 3.7, "#7f91a7"],
  ["g", 1.129, 1.321, 0.04683, 12.352446, 4.7, "#849dba"],
  ["h", 0.755, 0.326, 0.06189, 18.772866, 5.6, "#8395aa"],
] as const;

export const TRAPPIST_PLANETS: readonly ExoplanetObject[] = TRAPPIST_PLANET_DATA.map(
  ([suffix, radiusEarth, massEarth, semimajorAxisAu, orbitalPeriodDays, phaseRadians, color]) => ({
    id: `trappist-1-${suffix}`,
    name: `TRAPPIST-1 ${suffix}`,
    aliases: [],
    systemId: TRAPPIST_STAR_ID,
    hostName: "TRAPPIST-1",
    sourceUrl: TRAPPIST_SYSTEM_SOURCE_URL,
    radiusEarth,
    massEarth,
    semimajorAxisAu,
    orbitalPeriodDays,
    eccentricity: 0,
    phaseRadians,
    color,
    summary: "A confirmed, approximately Earth-sized planet in the compact TRAPPIST-1 system.",
  }),
);

export const KEPLER_16_PLANET: ExoplanetObject = Object.freeze({
  id: "kepler-16-b-planet",
  name: "Kepler-16 b",
  aliases: ["Kepler-16 (AB) b"],
  systemId: KEPLER_16_SYSTEM_ID,
  hostName: "Kepler-16 A + B barycentre",
  sourceUrl: KEPLER_16_SOURCE_URL,
  radiusEarth: 8.4493,
  massEarth: 105.833,
  semimajorAxisAu: 0.7048,
  orbitalPeriodDays: 228.776,
  eccentricity: 0.0069,
  phaseRadians: 1.2,
  color: "#c7a77e",
  summary: "A confirmed Saturn-sized circumbinary planet orbiting both Kepler-16 stars.",
});

export const KNOWN_STELLAR_SYSTEMS: readonly KnownStellarSystem[] = [
  {
    id: ALPHA_CENTAURI_SYSTEM_ID,
    name: "Alpha Centauri",
    aliases: ["α Centauri", "Rigil Kentaurus system", "GJ 559"],
    sourceLabel: "Kervella et al. (2017)",
    sourceUrl: "https://www.aanda.org/articles/aa/pdf/2017/02/aa29930-16.pdf",
    summary:
      "The nearby hierarchical triple: the close Alpha Centauri A/B binary and its distant companion Proxima Centauri.",
  },
  {
    id: TRAPPIST_STAR_ID,
    name: "TRAPPIST-1",
    aliases: ["K2-112"],
    sourceLabel: "NASA Exoplanet Archive",
    sourceUrl: TRAPPIST_SYSTEM_SOURCE_URL,
    summary: "An ultracool dwarf with seven confirmed planets.",
  },
  {
    id: KEPLER_16_SYSTEM_ID,
    name: "Kepler-16",
    aliases: ["KOI-1611", "KIC 12644769"],
    sourceLabel: "NASA Exoplanet Archive",
    sourceUrl: KEPLER_16_SOURCE_URL,
    summary: "An eclipsing K-dwarf and M-dwarf pair with a confirmed circumbinary planet.",
  },
  {
    id: GJ_887_SYSTEM_ID,
    name: "GJ 887",
    aliases: ["Lacaille 9352", "HD 217987"],
    sourceLabel: "NASA Exoplanet Archive",
    sourceUrl: NASA_EXOPLANET_ARCHIVE_SOURCE_URL,
    summary: "A nearby red dwarf represented by a two-planet import pilot.",
  },
  {
    id: AU_MIC_SYSTEM_ID,
    name: "AU Mic",
    aliases: ["AU Microscopii", "GJ 803", "HD 197481"],
    sourceLabel: "NASA Exoplanet Archive + Gaia DR3",
    sourceUrl: NASA_EXOPLANET_ARCHIVE_SOURCE_URL,
    summary: "A nearby young red dwarf represented by a modelled-geometry import pilot.",
  },
  {
    id: EPSILON_INDI_A_SYSTEM_ID,
    name: "Epsilon Indi A",
    aliases: ["eps Ind A", "GJ 845 A", "HD 209100"],
    sourceLabel: "NASA Exoplanet Archive + Gaia DR3",
    sourceUrl: NASA_EXOPLANET_ARCHIVE_SOURCE_URL,
    summary: "Epsilon Indi A hosts a giant planet. The two brown dwarfs Ba and Bb orbit their shared centre about every 11 years. That centre and A follow a modelled outer orbit of about 61,600 years.",
  },
  ...EXOMOON_SYSTEMS.map(({ host }) => host),
  ...(authorMode ? [MEOWSA_SYSTEM] : []),
] as const;

export const KNOWN_STELLAR_SYSTEMS_BY_ID = new Map(
  KNOWN_STELLAR_SYSTEMS.map((system) => [system.id, system]),
);
export const ALL_KNOWN_EXOPLANETS = [
  ...TRAPPIST_PLANETS,
  KEPLER_16_PLANET,
  ...EXOPLANET_PILOT_PLANETS,
  ...(authorMode ? [KOTIKA_PLANET] : []),
] as const;
export const ALL_KNOWN_EXOPLANETS_BY_ID = new Map(
  ALL_KNOWN_EXOPLANETS.map((planet) => [planet.id, planet]),
);
export const TRAPPIST_PLANETS_BY_ID = new Map(
  TRAPPIST_PLANETS.map((planet) => [planet.id, planet]),
);

function solveEccentricAnomaly(meanAnomaly: number, eccentricity: number) {
  let eccentricAnomaly = meanAnomaly;
  for (let iteration = 0; iteration < 7; iteration += 1) {
    eccentricAnomaly -=
      (eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - meanAnomaly) /
      (1 - eccentricity * Math.cos(eccentricAnomaly));
  }
  return eccentricAnomaly;
}

function getEllipticalOffset(
  semimajorAxisAu: number,
  eccentricity: number,
  orbitalPeriodDays: number,
  phaseRadians: number,
  timeMs: number,
  output: Vector3,
) {
  const elapsedDays = (timeMs - J2000_UNIX_MS) / DAY_MS;
  const meanAnomaly = phaseRadians + (elapsedDays / orbitalPeriodDays) * Math.PI * 2;
  const eccentricAnomaly = solveEccentricAnomaly(meanAnomaly, eccentricity);
  const axis = semimajorAxisAu * AU_DISPLAY_UNITS;
  return output.set(
    axis * (Math.cos(eccentricAnomaly) - eccentricity),
    0,
    axis * Math.sqrt(1 - eccentricity * eccentricity) * Math.sin(eccentricAnomaly),
  );
}

export function getExoplanetOffset(
  planet: ExoplanetObject,
  timeMs: number,
  output = new Vector3(),
) {
  return getEllipticalOffset(
    planet.semimajorAxisAu,
    planet.eccentricity,
    planet.orbitalPeriodDays,
    planet.phaseRadians,
    timeMs,
    output,
  );
}

export const getTrappistPlanetOffset = getExoplanetOffset;

export function getExoplanetRadiusDisplayUnits(planet: Pick<ExoplanetObject, "radiusEarth">) {
  return planet.radiusEarth * EARTH_RADIUS_DISPLAY_UNITS;
}
