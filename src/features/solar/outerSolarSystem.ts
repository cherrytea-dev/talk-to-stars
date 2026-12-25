import type { CatalogObject } from "../../catalog/types";
import { getSpacecraftState, type SpacecraftId } from "./spacecraftEphemeris";
import { AU_DISPLAY_UNITS, AU_KM } from "./solarUnits";

export type OuterSolarLayerId = "kuiper" | "heliosphere" | "oort";

export interface OuterSolarLayerInfo {
  id: OuterSolarLayerId;
  label: string;
  status: "Derived" | "Inferred" | "Simulated";
  note: string;
  sourceLabel: string;
  sourceUrl: string;
}

export const NASA_OORT_CLOUD_URL = "https://science.nasa.gov/solar-system/oort-cloud/facts/";
export const NASA_HELIOSPHERE_URL =
  "https://science.nasa.gov/learn/heat/resource/components-of-the-heliosphere/";
export const NASA_VOYAGER_URL =
  "https://science.nasa.gov/mission/voyager/where-are-voyager-1-and-voyager-2-now/";
export const NASA_VOYAGER_FACTS_URL = "https://science.nasa.gov/mission/voyager/fast-facts/";
export const NASA_PIONEER_10_URL = "https://science.nasa.gov/mission/pioneer-10/";
export const NASA_PIONEER_11_URL = "https://science.nasa.gov/mission/pioneer-11/";
export const NASA_NEW_HORIZONS_URL = "https://science.nasa.gov/mission/new-horizons/";
export const JPL_HORIZONS_URL = "https://ssd.jpl.nasa.gov/horizons/";

function requireSpacecraftState(id: SpacecraftId) {
  const state = getSpacecraftState(id, ATLAS_SNAPSHOT_TIME_MS);
  if (!state) throw new Error(`Missing JPL Horizons state for ${id}`);
  return state;
}

export const OUTER_SOLAR_LAYERS: readonly OuterSolarLayerInfo[] = [
  {
    id: "kuiper",
    label: "Kuiper populations",
    status: "Simulated",
    note: "Fixed-budget density sample; individual particles are not catalog objects.",
    sourceLabel: "JPL small-body orbits",
    sourceUrl: "https://ssd.jpl.nasa.gov/sb/orbits.html",
  },
  {
    id: "heliosphere",
    label: "Heliosphere",
    status: "Derived",
    note: "False-colour asymmetric boundary model anchored by Voyager crossings.",
    sourceLabel: "NASA heliosphere",
    sourceUrl: NASA_HELIOSPHERE_URL,
  },
  {
    id: "oort",
    label: "Oort Cloud",
    status: "Inferred",
    note: "Probability field with uncertain inner and outer limits; particles are illustrative.",
    sourceLabel: "NASA Oort Cloud facts",
    sourceUrl: NASA_OORT_CLOUD_URL,
  },
];

export interface VoyagerMissionModel {
  id: "voyager-1" | "voyager-2";
  name: string;
  distanceAu: number;
  eclipticLongitudeDegrees: number;
  eclipticLatitudeDegrees: number;
  terminationShockAu: number;
  heliopauseAu: number;
  color: string;
}

const ATLAS_SNAPSHOT_TIME_MS = Date.parse("2026-11-09T00:00:00Z");

/** Positions and directions are derived from the bundled JPL Horizons vectors. */
export const VOYAGER_MISSIONS: readonly VoyagerMissionModel[] = (
  [
    {
      id: "voyager-1",
      name: "Voyager 1",
      terminationShockAu: 94,
      heliopauseAu: 121.6,
      color: "#6fe8ff",
    },
    {
      id: "voyager-2",
      name: "Voyager 2",
      terminationShockAu: 84,
      heliopauseAu: 119,
      color: "#ffbd73",
    },
  ] as const
).map((mission) => {
  const position = requireSpacecraftState(mission.id).positionKm;
  const distanceKm = Math.hypot(...position);
  return {
    ...mission,
    distanceAu: distanceKm / AU_KM,
    eclipticLongitudeDegrees: (Math.atan2(position[1], position[0]) * 180) / Math.PI,
    eclipticLatitudeDegrees: (Math.asin(position[2] / distanceKm) * 180) / Math.PI,
  };
});

export interface EscapeMissionSnapshot {
  id: "pioneer-10" | "pioneer-11" | "new-horizons";
  name: string;
  positionKm: readonly [number, number, number];
  color: string;
  operationalStatus: string;
  missionUrl: string;
  summary: string;
}

/** Sun-centred ECLIPJ2000 snapshots from JPL Horizons at the atlas epoch. */
export const ESCAPE_MISSION_SNAPSHOTS: readonly EscapeMissionSnapshot[] = [
  {
    id: "pioneer-10",
    name: "Pioneer 10",
    positionKm: requireSpacecraftState("pioneer-10").positionKm,
    color: "#d8b172",
    operationalStatus: "Silent since 2003; trajectory extrapolated by JPL Horizons.",
    missionUrl: NASA_PIONEER_10_URL,
    summary: "The first spacecraft to cross the asteroid belt and visit Jupiter.",
  },
  {
    id: "pioneer-11",
    name: "Pioneer 11",
    positionKm: requireSpacecraftState("pioneer-11").positionKm,
    color: "#d39468",
    operationalStatus: "Silent since 1995; trajectory extrapolated by JPL Horizons.",
    missionUrl: NASA_PIONEER_11_URL,
    summary: "The first spacecraft to encounter Saturn after an earlier Jupiter flyby.",
  },
  {
    id: "new-horizons",
    name: "New Horizons",
    positionKm: requireSpacecraftState("new-horizons").positionKm,
    color: "#8fd7ff",
    operationalStatus: "Active in the outer Solar System after its Pluto and Arrokoth flybys.",
    missionUrl: NASA_NEW_HORIZONS_URL,
    summary: "The first spacecraft to explore Pluto and the Kuiper Belt object Arrokoth up close.",
  },
];

export const INTERSTELLAR_FLOW_DIRECTION = {
  eclipticLongitudeDegrees: 255,
  eclipticLatitudeDegrees: 5,
} as const;

export const HELIOSPHERE_MODEL = {
  terminationShockNoseAu: 90,
  terminationShockTailAu: 125,
  terminationShockTransverseAu: 88,
  heliopauseNoseAu: 122,
  heliopauseTailAu: 190,
  heliopauseTransverseAu: 120,
} as const;

export const OORT_MODEL = {
  innerMinAu: 2_000,
  innerMaxAu: 20_000,
  outerMinAu: 10_000,
  outerMaxAu: 100_000,
} as const;

/**
 * These catalogue entries are navigation handles for dedicated volume or
 * boundary renderers. They must never fall back to the generic body marker.
 */
export function usesOuterSolarRegionRenderer(objectId: string) {
  return objectId === "oort-inner-edge";
}

export const OUTER_SOLAR_OBJECTS: readonly CatalogObject[] = [
  ...VOYAGER_MISSIONS.map((mission): CatalogObject => ({
    id: mission.id,
    name: mission.name,
    aliases: [mission.id === "voyager-1" ? "V1" : "V2"],
    type: "spacecraft",
    physicalPositionKm: eclipticPositionKm(
      mission.distanceAu,
      mission.eclipticLongitudeDegrees,
      mission.eclipticLatitudeDegrees,
    ),
    physicalRadiusKm: 0.01,
    color: mission.color,
    overviewRadius: 0.035,
    arrivalDistanceDisplayUnits: 0.22,
    summary: `${mission.name} is travelling through interstellar space beyond the heliopause.`,
    facts: [
      `JPL Horizons state-vector ephemeris at the selected simulation time; atlas epoch distance is ${mission.distanceAu.toFixed(2)} AU.`,
      `Measured termination-shock crossing: ${mission.terminationShockAu} AU; heliopause crossing: about ${mission.heliopauseAu} AU.`,
    ],
    status: "Observed",
    sources: [
      { label: "NASA Voyager status", url: NASA_VOYAGER_URL, kind: "primary" },
      { label: "NASA Voyager fast facts", url: NASA_VOYAGER_FACTS_URL, kind: "primary" },
    ],
  })),
  ...ESCAPE_MISSION_SNAPSHOTS.map((mission): CatalogObject => {
    const distanceAu = Math.hypot(...mission.positionKm) / AU_KM;
    return {
      id: mission.id,
      name: mission.name,
      aliases: [],
      type: "spacecraft",
      physicalPositionKm: mission.positionKm,
      physicalRadiusKm: 0.01,
      color: mission.color,
      overviewRadius: 0.035,
      arrivalDistanceDisplayUnits: 0.22,
      summary: mission.summary,
      facts: [
        `JPL Horizons state-vector ephemeris at the selected simulation time; atlas epoch distance is ${distanceAu.toFixed(2)} AU.`,
        mission.operationalStatus,
      ],
      status: mission.id === "new-horizons" ? "Observed" : "Derived",
      sources: [
        { label: "JPL Horizons trajectory", url: JPL_HORIZONS_URL, kind: "primary" },
        { label: `NASA ${mission.name}`, url: mission.missionUrl, kind: "primary" },
      ],
    };
  }),
  {
    id: "oort-inner-edge",
    name: "Oort Cloud",
    aliases: ["inner Oort Cloud", "Hills cloud", "Oort Cloud · inner range"],
    type: "inferred-region",
    // This is the centre and radius of a navigable inferred volume, not a
    // pin placed on its inner edge.
    physicalPositionKm: [0, 0, 0],
    physicalRadiusKm: OORT_MODEL.outerMaxAu * AU_KM,
    color: "#a9c4ff",
    overviewRadius: OORT_MODEL.outerMaxAu * AU_DISPLAY_UNITS,
    arrivalDistanceDisplayUnits: OORT_MODEL.outerMaxAu * AU_DISPLAY_UNITS * 1.35,
    summary: "A navigable inferred probability volume surrounding the Solar System.",
    facts: [
      "NASA gives an uncertain inner edge of roughly 2,000–5,000 AU and an outer range of roughly 10,000–100,000 AU.",
      "No individual procedural particle in this atlas represents a confirmed Oort Cloud body.",
    ],
    status: "Inferred",
    sources: [{ label: "NASA Oort Cloud facts", url: NASA_OORT_CLOUD_URL, kind: "primary" }],
  },
];

export interface OortPointClouds {
  inner: Float32Array;
  outer: Float32Array;
}

export function createKuiperPopulation(pointCount = 4_800, seed = 0x4b554950) {
  const random = seededRandom(seed);
  const positions = new Float32Array(pointCount * 3);

  for (let index = 0; index < pointCount; index += 1) {
    const population = random();
    let semimajorAxisAu: number;
    let eccentricity: number;
    let inclinationDegrees: number;

    if (population < 0.42) {
      semimajorAxisAu = 42 + random() * 6;
      eccentricity = random() * 0.09;
      inclinationDegrees = (random() - 0.5) * 8;
    } else if (population < 0.7) {
      semimajorAxisAu = 40 + random() * 11;
      eccentricity = 0.05 + random() * 0.18;
      inclinationDegrees = (random() - 0.5) * 42;
    } else if (population < 0.9) {
      semimajorAxisAu = (random() < 0.62 ? 39.4 : 47.7) + (random() - 0.5) * 0.9;
      eccentricity = 0.08 + random() * 0.24;
      inclinationDegrees = (random() - 0.5) * 34;
    } else {
      const perihelionAu = 30 + random() * 24;
      eccentricity = 0.25 + random() * 0.52;
      semimajorAxisAu = Math.min(perihelionAu / (1 - eccentricity), 220);
      inclinationDegrees = (random() - 0.5) * 70;
    }

    const point = orbitalPoint(
      semimajorAxisAu,
      eccentricity,
      inclinationDegrees,
      random() * 360,
      random() * 360,
      random() * Math.PI * 2,
    );
    positions.set(point, index * 3);
  }

  return positions;
}

export function createOortPointClouds(
  innerCount = 1_800,
  outerCount = 2_800,
  seed = 0x4f4f5254,
): OortPointClouds {
  const random = seededRandom(seed);
  const inner = new Float32Array(innerCount * 3);
  const outer = new Float32Array(outerCount * 3);

  for (let index = 0; index < innerCount; index += 1) {
    const radiusAu = logRange(random(), OORT_MODEL.innerMinAu, OORT_MODEL.innerMaxAu);
    const longitude = random() * Math.PI * 2;
    const latitude = Math.asin(random() * 2 - 1) * 0.38;
    inner.set(sphericalRendererPoint(radiusAu, longitude, latitude), index * 3);
  }

  for (let index = 0; index < outerCount; index += 1) {
    const radiusAu = logRange(random(), OORT_MODEL.outerMinAu, OORT_MODEL.outerMaxAu);
    const longitude = random() * Math.PI * 2;
    const latitude = Math.asin(random() * 2 - 1);
    outer.set(sphericalRendererPoint(radiusAu, longitude, latitude), index * 3);
  }

  return { inner, outer };
}

export function getOuterLayerOpacity(layer: OuterSolarLayerId, distanceFromSunDisplay: number) {
  const distanceAu = distanceFromSunDisplay / AU_DISPLAY_UNITS;
  if (layer === "kuiper") return 1 - smoothRange(distanceAu, 700, 2_500);
  if (layer === "heliosphere") {
    return smoothRange(distanceAu, 12, 45) * (1 - smoothRange(distanceAu, 700, 1_600));
  }
  return smoothRange(distanceAu, 500, 2_500) * (1 - smoothRange(distanceAu, 120_000, 180_000));
}

export function eclipticPositionKm(
  distanceAu: number,
  longitudeDegrees: number,
  latitudeDegrees: number,
): readonly [number, number, number] {
  const longitude = toRadians(longitudeDegrees);
  const latitude = toRadians(latitudeDegrees);
  const radius = distanceAu * AU_KM;
  return [
    Math.cos(latitude) * Math.cos(longitude) * radius,
    Math.cos(latitude) * Math.sin(longitude) * radius,
    Math.sin(latitude) * radius,
  ];
}

function orbitalPoint(
  semimajorAxisAu: number,
  eccentricity: number,
  inclinationDegrees: number,
  ascendingNodeDegrees: number,
  argumentOfPeriapsisDegrees: number,
  meanAnomaly: number,
) {
  const eccentricAnomaly = solveKepler(meanAnomaly, eccentricity);
  const xPrime = semimajorAxisAu * (Math.cos(eccentricAnomaly) - eccentricity);
  const yPrime =
    semimajorAxisAu * Math.sqrt(1 - eccentricity * eccentricity) * Math.sin(eccentricAnomaly);
  const inclination = toRadians(inclinationDegrees);
  const node = toRadians(ascendingNodeDegrees);
  const periapsis = toRadians(argumentOfPeriapsisDegrees);
  const x =
    (Math.cos(periapsis) * Math.cos(node) -
      Math.sin(periapsis) * Math.sin(node) * Math.cos(inclination)) *
      xPrime +
    (-Math.sin(periapsis) * Math.cos(node) -
      Math.cos(periapsis) * Math.sin(node) * Math.cos(inclination)) *
      yPrime;
  const y =
    (Math.cos(periapsis) * Math.sin(node) +
      Math.sin(periapsis) * Math.cos(node) * Math.cos(inclination)) *
      xPrime +
    (-Math.sin(periapsis) * Math.sin(node) +
      Math.cos(periapsis) * Math.cos(node) * Math.cos(inclination)) *
      yPrime;
  const z =
    Math.sin(periapsis) * Math.sin(inclination) * xPrime +
    Math.cos(periapsis) * Math.sin(inclination) * yPrime;
  return [x * AU_DISPLAY_UNITS, z * AU_DISPLAY_UNITS, y * AU_DISPLAY_UNITS] as const;
}

function sphericalRendererPoint(radiusAu: number, longitude: number, latitude: number) {
  const radius = radiusAu * AU_DISPLAY_UNITS;
  return [
    Math.cos(latitude) * Math.cos(longitude) * radius,
    Math.sin(latitude) * radius,
    Math.cos(latitude) * Math.sin(longitude) * radius,
  ] as const;
}

function solveKepler(meanAnomaly: number, eccentricity: number) {
  let eccentricAnomaly = meanAnomaly;
  for (let iteration = 0; iteration < 12; iteration += 1) {
    const delta =
      (meanAnomaly - (eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly))) /
      (1 - eccentricity * Math.cos(eccentricAnomaly));
    eccentricAnomaly += delta;
    if (Math.abs(delta) < 1e-10) break;
  }
  return eccentricAnomaly;
}

function seededRandom(initialSeed: number) {
  let seed = initialSeed >>> 0;
  return () => {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
    return seed / 0x1_0000_0000;
  };
}

function smoothRange(value: number, start: number, end: number) {
  if (value <= start) return 0;
  if (value >= end) return 1;
  const progress = (value - start) / (end - start);
  return progress * progress * (3 - 2 * progress);
}

function logRange(value: number, start: number, end: number) {
  return Math.exp(Math.log(start) + value * (Math.log(end) - Math.log(start)));
}

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}
