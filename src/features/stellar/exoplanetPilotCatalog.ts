import type { ExoplanetValueBasis, ExoplanetOrbitCentreKind } from "./exoplanetImportPolicy";
import type { ExoplanetObject } from "./stellarSystemCatalog";

export const NASA_EXOPLANET_ARCHIVE_SOURCE_URL =
  "https://exoplanetarchive.ipac.caltech.edu/TAP/sync";

export const AU_MIC_SYSTEM_ID = "nea:system:au mic";
export const AU_MIC_STAR_ID = "gaia-au-mic";
export const GJ_887_SYSTEM_ID = "nea:system:gj 887";
export const GJ_887_STAR_ID = "gaia-lacaille-9352";
export const EPSILON_INDI_A_SYSTEM_ID = "nea:system:eps ind a";
export const EPSILON_INDI_A_STAR_ID = "gaia-epsilon-indi";

interface PilotPlanetInput {
  id: string;
  externalId: string;
  name: string;
  systemId: string;
  hostName: string;
  orbitCentreId: string;
  orbitCentreKind: ExoplanetOrbitCentreKind;
  orbitCentreBasis: ExoplanetValueBasis;
  radiusEarth: number;
  massEarth: number;
  semimajorAxisAu: number;
  orbitalPeriodDays: number;
  eccentricity: number;
  phaseRadians: number;
  radiusBasis: ExoplanetValueBasis;
  massBasis: ExoplanetValueBasis;
  semimajorAxisBasis: ExoplanetValueBasis;
  orbitalPeriodBasis: ExoplanetValueBasis;
  eccentricityBasis: ExoplanetValueBasis;
  visualizationBasis: ExoplanetValueBasis;
  color: string;
  summary: string;
}

function pilotPlanet(input: PilotPlanetInput): ExoplanetObject {
  return Object.freeze({
    ...input,
    aliases: [],
    sourceUrl: NASA_EXOPLANET_ARCHIVE_SOURCE_URL,
    phaseBasis: "illustrative" as const,
  });
}

/**
 * A deliberately small vertical slice through the pinned NASA snapshot. These
 * four records exercise every evidence basis before the bulk catalogue is
 * projected into the active runtime.
 */
export const EXOPLANET_PILOT_PLANETS: readonly ExoplanetObject[] = [
  pilotPlanet({
    id: "exoplanet-gj-887-b",
    externalId: "nea:pscomppars:gj 887 b",
    name: "GJ 887 b",
    systemId: GJ_887_SYSTEM_ID,
    hostName: "GJ 887",
    orbitCentreId: GJ_887_STAR_ID,
    orbitCentreKind: "host-object",
    orbitCentreBasis: "real",
    radiusEarth: 1.8,
    massEarth: 3.9,
    semimajorAxisAu: 0.0683,
    orbitalPeriodDays: 9.2619,
    eccentricity: 0.14,
    phaseRadians: 2.8256652232242154,
    radiusBasis: "real",
    massBasis: "real",
    semimajorAxisBasis: "real",
    orbitalPeriodBasis: "real",
    eccentricityBasis: "real",
    visualizationBasis: "real",
    color: "#91a6a2",
    summary: "A confirmed super-Earth orbiting the nearby red dwarf GJ 887.",
  }),
  pilotPlanet({
    id: "exoplanet-gj-887-d",
    externalId: "nea:pscomppars:gj 887 d",
    name: "GJ 887 d",
    systemId: GJ_887_SYSTEM_ID,
    hostName: "GJ 887",
    orbitCentreId: GJ_887_STAR_ID,
    orbitCentreKind: "host-object",
    orbitCentreBasis: "real",
    radiusEarth: 2.34,
    massEarth: 6.1,
    semimajorAxisAu: 0.212,
    orbitalPeriodDays: 50.77,
    eccentricity: 0,
    phaseRadians: 2.9729309161971527,
    radiusBasis: "real",
    massBasis: "real",
    semimajorAxisBasis: "real",
    orbitalPeriodBasis: "real",
    eccentricityBasis: "illustrative",
    visualizationBasis: "illustrative",
    color: "#a79b83",
    summary:
      "A confirmed GJ 887 planet whose missing catalogue eccentricity is shown as an illustrative circular orbit.",
  }),
  pilotPlanet({
    id: "exoplanet-au-mic-d",
    externalId: "nea:pscomppars:au mic d",
    name: "AU Mic d",
    systemId: AU_MIC_SYSTEM_ID,
    hostName: "AU Mic",
    orbitCentreId: AU_MIC_STAR_ID,
    orbitCentreKind: "host-object",
    orbitCentreBasis: "real",
    radiusEarth: 1.02,
    massEarth: 1.053,
    semimajorAxisAu: 0.08527313538639418,
    orbitalPeriodDays: 12.73596,
    eccentricity: 0.00305,
    phaseRadians: 6.067359645357325,
    radiusBasis: "real",
    massBasis: "real",
    semimajorAxisBasis: "modelled",
    orbitalPeriodBasis: "real",
    eccentricityBasis: "real",
    visualizationBasis: "modelled",
    color: "#8fa5ba",
    summary:
      "A confirmed AU Mic planet whose semimajor axis is modelled from its period and host mass.",
  }),
  pilotPlanet({
    id: "exoplanet-eps-ind-a-b",
    externalId: "nea:pscomppars:eps ind a b",
    name: "eps Ind A b",
    systemId: EPSILON_INDI_A_SYSTEM_ID,
    hostName: "Epsilon Indi A",
    orbitCentreId: EPSILON_INDI_A_STAR_ID,
    orbitCentreKind: "stellar-component",
    orbitCentreBasis: "real",
    radiusEarth: 12.7,
    massEarth: 2065.8846455,
    semimajorAxisAu: 15.76,
    orbitalPeriodDays: 25_450,
    eccentricity: 0.25,
    phaseRadians: 0.6248164619535947,
    radiusBasis: "real",
    massBasis: "real",
    semimajorAxisBasis: "real",
    orbitalPeriodBasis: "real",
    eccentricityBasis: "real",
    visualizationBasis: "real",
    color: "#c4a16f",
    summary:
      "A confirmed giant planet orbiting Epsilon Indi A inside the wider hierarchical multiple.",
  }),
];

export const EXOPLANET_PILOT_PLANETS_BY_ID = new Map(
  EXOPLANET_PILOT_PLANETS.map((planet) => [planet.id, planet]),
);
