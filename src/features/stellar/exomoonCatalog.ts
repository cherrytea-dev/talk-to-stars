import {
  CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  type CelestialSystemTopology,
} from "../celestial/celestialSystemTopology";
import type { ExoplanetObject, KnownStellarSystem } from "./stellarSystemCatalog";

export const STORM_58_SOURCE = {
  label: "Vanderburg et al. (2026), Table 2",
  url: "https://doi.org/10.3847/2041-8213/aec1da",
};
export const STORM_58_ASTROMETRY = {
  label: "STORM 58 cluster membership (2026)",
  url: "https://arxiv.org/abs/2612.13874",
};

export interface PlanetaryHost extends KnownStellarSystem {
  /** Visual-only art direction. No inference about clouds or classification. */
  cloudTreatment?: "scarlet";
  radiusBasis: "modelled";
  radiusErrors: readonly [minus: number, plus: number];
  massErrorsJupiter: readonly [minus: number, plus: number];
  stellarHost: string;
  region: string;
  systemId: string;
  color: string;
  radiusEarth: number;
  radiusJupiter: number;
  massJupiter: number;
  temperatureKelvin: number;
  raDegrees: number;
  decDegrees: number;
  distanceParsecs: number;
}

export type ExtrasolarBody = ExoplanetObject | PlanetaryHost | ExomoonCandidate;

const jupiterRadiusInEarthRadii = 71_492 / 6_371;
const radiusJupiter = 2.3;
export const STORM_58: PlanetaryHost = {
  id: "storm-58",
  systemId: "storm-58",
  name: "STORM 58",
  aliases: ["STORM58", "STORM-58", "ONC J083.81688–005.39186", "Orion Nebula Cluster", "Орион"],
  sourceLabel: STORM_58_SOURCE.label,
  sourceUrl: STORM_58_SOURCE.url,
  // Direction from the ONC designation, distance adopted for the cluster.
  raDegrees: 83.81688,
  decDegrees: -5.39186,
  distanceParsecs: 390,
  radiusJupiter,
  radiusEarth: radiusJupiter * jupiterRadiusInEarthRadii,
  radiusBasis: "modelled",
  radiusErrors: [0.22 * jupiterRadiusInEarthRadii, 0.16 * jupiterRadiusInEarthRadii],
  massErrorsJupiter: [2.5, 3.5],
  stellarHost: "Unknown",
  region: "Orion",
  massJupiter: 8.5,
  temperatureKelvin: 2251,
  cloudTreatment: "scarlet",
  color: "#ff9760",
  summary:
    "A young planetary-mass object in the Orion Nebula Cluster. The nearest star (about 0.15 M☉) lies 1,100 AU away in projection. Whether the two are gravitationally bound is unknown.",
};

export interface ExomoonCandidate extends ExoplanetObject {
  radiusErrors: readonly [minus: number, plus: number];
  periodErrors: readonly [minus: number, plus: number];
  alternativePeriods: readonly number[];
}

// Vanderburg et al., Table 2. Use the favoured alias for i and the medians for ii and iii.
// BJD transit times set a common illustrative conjunction direction, not a sky ephemeris.
const transitFits = [
  {
    suffix: "i",
    radius: 4.56,
    radiusErrors: [1.51, 8.38],
    period: 0.81707,
    periodErrors: [0.00081, 0.00088],
    alternativePeriods: [1.2256, 2.4512],
    axis: 0.00344,
    transit: 942.9762,
    color: "#a6cfe2",
    dips: "A and D",
  },
  {
    suffix: "ii",
    radius: 6.52,
    radiusErrors: [1.73, 8.16],
    period: 1.64,
    periodErrors: [0.26, 1.47],
    alternativePeriods: [],
    axis: 0.0056,
    transit: 943.0829,
    color: "#efbf88",
    dips: "B",
  },
  {
    suffix: "iii",
    radius: 8.88,
    radiusErrors: [1.94, 8.53],
    period: 2.81,
    periodErrors: [0.79, 1.96],
    alternativePeriods: [],
    axis: 0.008,
    transit: 944.837,
    color: "#a0d4c0",
    dips: "C",
  },
] as const;

export const STORM_58_MOONS: readonly ExomoonCandidate[] = transitFits.map((fit) => ({
  id: `storm-58-${fit.suffix}`,
  name: `STORM 58 ${fit.suffix}`,
  aliases: [
    `STORM58 ${fit.suffix}`,
    `STORM-58 ${fit.suffix}`,
    "exomoon candidate",
    "exomoons",
    "экзолуна",
    "экзолуны",
    "спутник STORM 58",
    "JWST",
  ],
  systemId: STORM_58.id,
  hostName: STORM_58.name,
  sourceUrl: STORM_58.sourceUrl,
  radiusEarth: fit.radius,
  radiusErrors: fit.radiusErrors,
  massEarth: null,
  semimajorAxisAu: fit.axis,
  orbitalPeriodDays: fit.period,
  periodErrors: fit.periodErrors,
  alternativePeriods: fit.alternativePeriods,
  eccentricity: 0,
  phaseRadians: 2 * Math.PI * (((2451545 - 2460000 - fit.transit) / fit.period) % 1),
  color: fit.color,
  summary: `Candidate exomoon of STORM 58 in Orion. The transit model attributes JWST ${fit.alternativePeriods.length ? "dips" : "dip"} ${fit.dips} to this object. Repeat observations are needed to confirm it.`,
  orbitCentreId: STORM_58.id,
  orbitCentreKind: "planet",
  orbitCentreBasis: "modelled",
  radiusBasis: "modelled",
  semimajorAxisBasis: "modelled",
  orbitalPeriodBasis: "modelled",
  phaseBasis: "illustrative",
  eccentricityBasis: "illustrative",
  visualizationBasis: "illustrative",
}));

interface ExomoonSystem {
  host: PlanetaryHost;
  moons: readonly ExomoonCandidate[];
  astrometry: { label: string; url: string };
  positionNote: string;
  transitNote: string;
}

export const EXOMOON_SYSTEMS: readonly ExomoonSystem[] = [
  {
    host: STORM_58,
    moons: STORM_58_MOONS,
    astrometry: STORM_58_ASTROMETRY,
    positionNote:
      "ONC J083.81688–005.39186 at the adopted cluster distance. The nearby star has no confirmed orbital association.",
    transitNote:
      "JWST recorded four dips in infrared brightness. Three transiting moons could explain them. Dust is another possible explanation.",
  },
];

export const EXOMOON_SYSTEMS_BY_ID = new Map(
  EXOMOON_SYSTEMS.map((system) => [system.host.id, system]),
);
export const EXOMOON_CANDIDATES_BY_ID = new Map(
  EXOMOON_SYSTEMS.flatMap(({ moons }) => moons.map((moon) => [moon.id, moon] as const)),
);

export function exomoonTargetKind(id: string) {
  if (EXOMOON_SYSTEMS_BY_ID.has(id)) return "Planetary-mass host";
  if (EXOMOON_CANDIDATES_BY_ID.has(id)) return "Exomoon candidate";
}

export const EXOMOON_TOPOLOGIES = EXOMOON_SYSTEMS.map(
  ({ host, moons, astrometry }): CelestialSystemTopology => ({
    schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
    id: host.id,
    name: host.name,
    rootNodeId: host.id,
    completeness: "partial",
    spatialAnchor: {
      address: { systemId: host.id, nodeId: host.id },
      basis: "modelled",
      sourceId: astrometry.url,
    },
    nodes: [host, ...moons].map(({ id, name }) => ({
      id,
      name,
      kind: "body",
      bodyKind: id === host.id ? "planet" : "moon",
      objectId: id,
    })),
    orbits: moons.map((moon) => ({
      id: `${moon.id}-orbit`,
      orbiterId: moon.id,
      centreId: host.id,
      binding: "candidate",
      basis: "modelled",
      sourceId: moon.sourceUrl,
      geometry: {
        kind: "keplerian",
        semimajorAxisAu: { value: moon.semimajorAxisAu, basis: "modelled" },
        orbitalPeriodDays: { value: moon.orbitalPeriodDays, basis: "modelled" },
        eccentricity: { value: 0, basis: "illustrative" },
        epochJulianDate: { value: 2451545, basis: "illustrative" },
        meanAnomalyAtEpochDegrees: {
          value: (moon.phaseRadians * 180) / Math.PI,
          basis: "illustrative",
        },
      },
    })),
  }),
);
