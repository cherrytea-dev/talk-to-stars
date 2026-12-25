import { COMET_OBJECTS } from "./cometCatalog";
import type { CatalogObject } from "../../catalog/types";
import { MINOR_SOLAR_OBJECTS } from "./minorOrbitCatalog";
import { ORBITAL_OBSERVATORY_OBJECTS } from "./orbitalObservatoryCatalog";
import { OUTER_SOLAR_OBJECTS } from "./outerSolarSystem";
import {
  BEPICOLOMBO_ARRIVAL_URL,
  BEPICOLOMBO_FACTS_URL,
  BEPICOLOMBO_GEOMETRY_URL,
  BEPICOLOMBO_ID,
  BEPICOLOMBO_ORBIT_INSERTION_TIME_MS,
} from "./bepiColomboMission";
import { getSpacecraftEphemerisMetadata, getSpacecraftState } from "./spacecraftEphemeris";
import { IMPORTED_SATELLITE_OBJECTS } from "./satelliteCatalog";
import { AU_KM } from "./solarUnits";

export { AU_KM, DISPLAY_UNIT_KM } from "./solarUnits";

const NASA_PLANETS = "https://science.nasa.gov/solar-system/planets/";
const NASA_SUN = "https://science.nasa.gov/sun/facts/";
const NASA_MOON = "https://science.nasa.gov/moon/";
const JPL_APPROXIMATE = "https://ssd.jpl.nasa.gov/planets/approx_pos.html";

function orbitPosition(radiusKm: number, degrees: number): readonly [number, number, number] {
  const angle = (degrees * Math.PI) / 180;
  return [Math.cos(angle) * radiusKm, Math.sin(angle) * radiusKm, 0];
}

const earthPosition = orbitPosition(AU_KM, 154);
const moonOffset = orbitPosition(384_400, 32);

const CORE_SOLAR_OBJECTS: readonly CatalogObject[] = [
  {
    id: "sun",
    name: "Sun",
    aliases: ["Sol"],
    type: "star",
    physicalPositionKm: [0, 0, 0],
    physicalRadiusKm: 696_340,
    color: "#ffd477",
    overviewRadius: 2.4,
    summary: "The star at the centre of the Solar System.",
    facts: [
      "Contains almost all of the Solar System's mass.",
      "Its light reaches Earth in about 8 minutes.",
    ],
    status: "Observed",
    sources: [
      { label: "NASA Sun facts", url: NASA_SUN, kind: "primary" },
      { label: "Wikipedia", url: "https://en.wikipedia.org/wiki/Sun", kind: "reference" },
    ],
  },
  planet(
    "mercury",
    "Mercury",
    57_909_050,
    46,
    2_439.7,
    87.969,
    "#a9a7a4",
    0.08,
    "The smallest planet and the closest one to the Sun.",
    "Mercury",
  ),
  planet(
    "venus",
    "Venus",
    108_208_000,
    102,
    6_051.8,
    224.701,
    "#e8ba78",
    0.14,
    "A rocky world hidden beneath a dense carbon-dioxide atmosphere.",
    "Venus",
  ),
  {
    ...planet(
      "earth",
      "Earth",
      AU_KM,
      154,
      6_371,
      365.256,
      "#55aaff",
      0.15,
      "Our ocean world and the only known home of life.",
      "Earth",
    ),
    physicalPositionKm: earthPosition,
    facts: [
      "About 71% of its surface is covered by oceans.",
      "Its atmosphere is dominated by nitrogen and oxygen.",
    ],
  },
  {
    id: "moon",
    name: "Moon",
    aliases: ["Luna"],
    type: "moon",
    physicalPositionKm: [
      earthPosition[0] + moonOffset[0],
      earthPosition[1] + moonOffset[1],
      earthPosition[2] + moonOffset[2],
    ],
    physicalRadiusKm: 1_737.4,
    meanOrbitRadiusKm: 384_400,
    orbitalPeriodDays: 27.322,
    color: "#d7d5cf",
    overviewRadius: 0.04,
    summary: "Earth's only natural satellite.",
    facts: [
      "Its average distance from Earth is about 384,400 km.",
      "The same hemisphere generally faces Earth.",
    ],
    status: "Illustrative",
    sources: [
      { label: "NASA Moon", url: NASA_MOON, kind: "primary" },
      { label: "Wikipedia", url: "https://en.wikipedia.org/wiki/Moon", kind: "reference" },
    ],
  },
  planet(
    "mars",
    "Mars",
    227_939_200,
    210,
    3_389.5,
    686.98,
    "#df704b",
    0.11,
    "A cold desert world with the largest volcano in the Solar System.",
    "Mars",
  ),
  planet(
    "jupiter",
    "Jupiter",
    778_570_000,
    258,
    69_911,
    4_332.59,
    "#d9aa7d",
    0.55,
    "The largest planet, a gas giant with powerful storms.",
    "Jupiter",
  ),
  planet(
    "saturn",
    "Saturn",
    1_433_529_000,
    310,
    58_232,
    10_759.22,
    "#e6cb87",
    0.5,
    "A gas giant surrounded by an extensive ring system.",
    "Saturn",
  ),
  planet(
    "uranus",
    "Uranus",
    2_872_463_000,
    348,
    25_362,
    30_688.5,
    "#8bd6dc",
    0.28,
    "An ice giant rotating on its side.",
    "Uranus",
  ),
  planet(
    "neptune",
    "Neptune",
    4_495_060_000,
    18,
    24_622,
    60_182,
    "#4b75e8",
    0.27,
    "The outermost planet, an ice giant with extremely fast winds.",
    "Neptune",
  ),
];

export const SOLAR_OBJECTS: readonly CatalogObject[] = [
  ...CORE_SOLAR_OBJECTS,
  ...MINOR_SOLAR_OBJECTS,
  ...COMET_OBJECTS,
  ...IMPORTED_SATELLITE_OBJECTS,
  ...ORBITAL_OBSERVATORY_OBJECTS,
  {
    id: BEPICOLOMBO_ID,
    name: "BepiColombo",
    aliases: ["Bepi Colombo"],
    type: "spacecraft",
    physicalPositionKm: getSpacecraftState(BEPICOLOMBO_ID, BEPICOLOMBO_ORBIT_INSERTION_TIME_MS)!
      .positionKm,
    physicalRadiusKm: 0.015,
    color: "#8cd9d6",
    overviewRadius: 0.008,
    arrivalDistanceDisplayUnits: 0.12,
    summary: "ESA and JAXA's joint mission to Mercury, carrying the MPO and Mio orbiters.",
    facts: [
      "One Earth, two Venus and six Mercury flybys preceded orbit insertion on 21 November 2026.",
      "Atlas models the deployed cruise stack and the joined orbiters with Mio's sunshield after the transfer module separates. The model attitude is illustrative.",
    ],
    status: "Derived",
    sources: [
      { label: "ESA mission facts", url: BEPICOLOMBO_FACTS_URL, kind: "primary" },
      { label: "ESA arrival updates", url: BEPICOLOMBO_ARRIVAL_URL, kind: "primary" },
      {
        label: "ESA SPICE Service trajectory",
        url: getSpacecraftEphemerisMetadata(BEPICOLOMBO_ID).sourceUrl,
        kind: "primary",
      },
      {
        label: "ESA spacecraft geometry reference",
        url: BEPICOLOMBO_GEOMETRY_URL,
        kind: "primary",
      },
    ],
  },
  ...OUTER_SOLAR_OBJECTS,
];

export const SOLAR_OBJECTS_BY_ID = new Map(SOLAR_OBJECTS.map((object) => [object.id, object]));

function planet(
  id: string,
  name: string,
  orbitRadiusKm: number,
  phaseDegrees: number,
  radiusKm: number,
  periodDays: number,
  color: string,
  overviewRadius: number,
  summary: string,
  wikipediaSlug: string,
): CatalogObject {
  return {
    id,
    name,
    aliases: [],
    type: "planet",
    physicalPositionKm: orbitPosition(orbitRadiusKm, phaseDegrees),
    physicalRadiusKm: radiusKm,
    meanOrbitRadiusKm: orbitRadiusKm,
    orbitalPeriodDays: periodDays,
    color,
    overviewRadius,
    summary,
    facts: [
      `${formatMillions(orbitRadiusKm)} million km mean distance from the Sun.`,
      `One orbit takes ${formatPeriod(periodDays)}.`,
    ],
    status: "Derived",
    sources: [
      { label: "JPL position model", url: JPL_APPROXIMATE, kind: "primary" },
      { label: "NASA planets", url: NASA_PLANETS, kind: "reference" },
      {
        label: "Wikipedia",
        url: `https://en.wikipedia.org/wiki/${wikipediaSlug}`,
        kind: "reference",
      },
    ],
  };
}

function formatMillions(value: number) {
  return (value / 1_000_000).toFixed(value < 100_000_000 ? 1 : 0);
}

function formatPeriod(days: number) {
  if (days < 700) {
    return `${days.toFixed(days < 100 ? 1 : 0)} Earth days`;
  }

  return `${(days / 365.256).toFixed(1)} Earth years`;
}
