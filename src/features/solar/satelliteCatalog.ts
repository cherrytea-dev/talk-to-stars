import type { CatalogObject, CatalogSource } from "../../catalog/types";
import snapshotJson from "./data/jplPlanetarySatellites.snapshot.json";
import type { SimplifiedOrbit } from "./minorOrbitCatalog";

export type SatelliteClass = "major" | "minor";
export type SatelliteRenderTier = "resolved" | "catalog-point";
export type SatelliteOrbitQuality =
  "jpl-mean-elements" | "literature-mean" | "display-reconstruction";

interface SnapshotOrbit {
  frame: "ecliptic" | "equatorial" | "laplace";
  epoch: string;
  semimajorAxisKm: number;
  eccentricity: number;
  inclinationDegrees: number;
  ascendingNodeDegrees: number;
  argumentOfPeriapsisDegrees: number;
  meanAnomalyDegreesAtEpoch: number;
  orbitalPeriodDays: number | null;
  framePoleRaDegrees: number | null;
  framePoleDecDegrees: number | null;
}

interface SnapshotRecord {
  id: string;
  parentId: string;
  name: string;
  aliases: string[];
  iauName: string | null;
  iauNumber: string | null;
  provisionalDesignation: string | null;
  discoveryYear: number | null;
  discoverers: string;
  discoveryReference: string;
  jplCode: string | null;
  ephemeris: string | null;
  physicalRadiusKm: number | null;
  physicalRadiusSigmaKm: number | null;
  orbit: SnapshotOrbit | null;
}

interface SatelliteSnapshot {
  schemaVersion: number;
  snapshotDate: string;
  sources: {
    discovery: string;
    meanElements: string;
    physicalParameters: string;
  };
  caveat: string;
  parentCounts: Record<string, number>;
  records: SnapshotRecord[];
}

export interface SatelliteCatalogRecord {
  id: string;
  systemId: string;
  parentId: string;
  name: string;
  aliases: readonly string[];
  provisionalDesignation?: string;
  jplCode?: string;
  discoveryYear?: number;
  physicalRadiusKm?: number;
  physicalRadiusSigmaKm?: number;
  orbit?: SimplifiedOrbit;
  orbitQuality: SatelliteOrbitQuality;
  moonClass: SatelliteClass;
  renderTier: SatelliteRenderTier;
  source: CatalogSource;
}

export interface SatelliteClassCandidate {
  id: string;
  systemId: string;
  parentId: string;
  physicalRadiusKm?: number;
}

type UnclassifiedSatelliteCatalogRecord = Omit<SatelliteCatalogRecord, "moonClass">;
type PublishedSatelliteOrbit = Omit<SimplifiedOrbit, "parentId" | "referenceFrame"> & {
  referenceFrame: NonNullable<SimplifiedOrbit["referenceFrame"]>;
};

export const MAJOR_MOON_RADIUS_KM = 100;
export const SMALL_SYSTEM_MOON_MIN_RADIUS_KM = 5;
export const SMALL_SYSTEM_MAJOR_MOON_LIMIT = 2;

const snapshot = snapshotJson as SatelliteSnapshot;
const JPL_MEAN_ELEMENTS_SOURCE: CatalogSource = {
  label: `JPL planetary satellites snapshot · ${snapshot.snapshotDate}`,
  url: snapshot.sources.meanElements,
  kind: "primary",
};
const NASA_MOONS_SOURCE: CatalogSource = {
  label: "NASA Solar System moons",
  url: "https://science.nasa.gov/solar-system/moons/facts/",
  kind: "primary",
};
const HAUMEA_SATELLITE_ORBITS_SOURCE: CatalogSource = {
  label: "Ragozzine & Brown 2009 Haumea satellite orbits",
  url: "https://doi.org/10.1088/0004-6256/137/6/4766",
  kind: "primary",
};
const DYSNOMIA_ORBIT_SOURCE: CatalogSource = {
  label: "Brown & Butler 2018 Dysnomia orbit",
  url: "https://doi.org/10.3847/1538-3881/aad9f2",
  kind: "primary",
};
const XIANGLIU_ORBIT_SOURCE: CatalogSource = {
  label: "Kiss et al. 2019 Xiangliu orbit",
  url: "https://doi.org/10.1016/j.icarus.2019.03.013",
  kind: "primary",
};
const WEYWOT_ORBIT_SOURCE: CatalogSource = {
  label: "Fraser & Brown 2010 Weywot orbit",
  url: "https://doi.org/10.1088/0004-637X/714/2/1547",
  kind: "primary",
};
const VANTH_ORBIT_SOURCE: CatalogSource = {
  label: "Grundy et al. 2019 Vanth orbit",
  url: "https://doi.org/10.1016/j.icarus.2019.03.035",
  kind: "primary",
};

const CURATED_SATELLITE_IDS = new Set([
  "moon",
  "phobos",
  "deimos",
  "io",
  "europa",
  "ganymede",
  "callisto",
  "enceladus",
  "rhea",
  "titan",
  "iapetus",
  "titania",
  "triton",
  "charon",
  "styx",
  "nix",
  "kerberos",
  "hydra",
]);

/** Existing resolved renderer coverage; independent from the physical major/minor class. */
const RESOLVED_SATELLITE_IDS = new Set([
  ...CURATED_SATELLITE_IDS,
  "amalthea",
  "metis",
  "adrastea",
  "thebe",
  "himalia",
  "mimas",
  "tethys",
  "dione",
  "hyperion",
  "phoebe",
  "janus",
  "epimetheus",
  "pan",
  "atlas",
  "prometheus",
  "pandora",
  "miranda",
  "ariel",
  "umbriel",
  "oberon",
  "puck",
  "nereid",
  "proteus",
  "hippocamp",
  "naiad",
  "thalassa",
  "despina",
  "galatea",
  "larissa",
  "hiiaka",
  "namaka",
  "mk-2",
  "dysnomia",
  "xiangliu",
  "weywot",
  "vanth",
]);

const PLANET_POLES_ICRF: Readonly<Record<string, readonly [number, number]>> = {
  mars: [317.68143, 52.8865],
  jupiter: [268.056595, 64.495303],
  saturn: [40.589, 83.537],
  uranus: [257.311, -15.175],
  neptune: [299.36, 43.46],
  pluto: [132.993, -6.163],
};

function epochJulianDate(epoch: string) {
  const [date, fraction = "0"] = epoch.split(".");
  const timestamp = Date.parse(`${date}T00:00:00Z`);
  return timestamp / 86_400_000 + 2_440_587.5 + Number(`0.${fraction}`);
}

function snapshotOrbit(record: SnapshotRecord): SimplifiedOrbit | undefined {
  if (!record.orbit) {
    if (record.id !== "s-2009-s1") return undefined;
    return {
      parentId: "saturn",
      semimajorAxisKm: 117_000,
      eccentricity: 0,
      inclinationDegrees: 0,
      ascendingNodeDegrees: 0,
      argumentOfPeriapsisDegrees: 0,
      meanAnomalyDegreesAtEpoch: 0,
      orbitalPeriodDays: 0.47,
      epochJulianDate: 2_451_545,
      referenceFrame: "equatorial",
      framePoleRaDegrees: PLANET_POLES_ICRF.saturn[0],
      framePoleDecDegrees: PLANET_POLES_ICRF.saturn[1],
    };
  }
  const pole = record.orbit.frame === "equatorial" ? PLANET_POLES_ICRF[record.parentId] : undefined;
  return {
    parentId: record.parentId,
    semimajorAxisKm: record.orbit.semimajorAxisKm,
    eccentricity: record.orbit.eccentricity,
    inclinationDegrees: record.orbit.inclinationDegrees,
    ascendingNodeDegrees: record.orbit.ascendingNodeDegrees,
    argumentOfPeriapsisDegrees: record.orbit.argumentOfPeriapsisDegrees,
    meanAnomalyDegreesAtEpoch: record.orbit.meanAnomalyDegreesAtEpoch,
    orbitalPeriodDays: Math.abs(record.orbit.orbitalPeriodDays ?? 1),
    epochJulianDate: epochJulianDate(record.orbit.epoch),
    referenceFrame: record.orbit.frame,
    framePoleRaDegrees: record.orbit.framePoleRaDegrees ?? pole?.[0],
    framePoleDecDegrees: record.orbit.framePoleDecDegrees ?? pole?.[1],
  };
}

const jplRecords: UnclassifiedSatelliteCatalogRecord[] = snapshot.records.map((record) => ({
  id: record.id,
  systemId: "sun",
  parentId: record.parentId,
  name: record.name,
  aliases: record.aliases,
  provisionalDesignation: record.provisionalDesignation ?? undefined,
  jplCode: record.jplCode ?? undefined,
  discoveryYear: record.discoveryYear ?? undefined,
  physicalRadiusKm: record.physicalRadiusKm ?? undefined,
  physicalRadiusSigmaKm: record.physicalRadiusSigmaKm ?? undefined,
  orbit: snapshotOrbit(record),
  orbitQuality: record.orbit ? "jpl-mean-elements" : "display-reconstruction",
  renderTier: RESOLVED_SATELLITE_IDS.has(record.id) ? "resolved" : "catalog-point",
  source: JPL_MEAN_ELEMENTS_SOURCE,
}));

function literatureSatellite(
  id: string,
  name: string,
  parentId: string,
  physicalRadiusKm: number,
  orbit: PublishedSatelliteOrbit,
  source: CatalogSource,
): UnclassifiedSatelliteCatalogRecord {
  return {
    id,
    systemId: "sun",
    name,
    parentId,
    aliases: [],
    physicalRadiusKm,
    orbit: {
      parentId,
      ...orbit,
    },
    orbitQuality: "literature-mean",
    renderTier: "resolved",
    source,
  };
}

function reconstructedSatellite(
  id: string,
  name: string,
  parentId: string,
  physicalRadiusKm: number,
  semimajorAxisKm: number,
  orbitalPeriodDays: number,
  source: CatalogSource,
): UnclassifiedSatelliteCatalogRecord {
  return {
    ...literatureSatellite(
      id,
      name,
      parentId,
      physicalRadiusKm,
      {
        semimajorAxisKm,
        eccentricity: 0,
        inclinationDegrees: 0,
        ascendingNodeDegrees: seededAngle(`${id}:node`),
        argumentOfPeriapsisDegrees: seededAngle(`${id}:periapsis`),
        meanAnomalyDegreesAtEpoch: seededAngle(`${id}:phase`),
        orbitalPeriodDays,
        epochJulianDate: 2_451_545,
        referenceFrame: "ecliptic",
      },
      source,
    ),
    orbitQuality: "display-reconstruction",
  };
}

const smallBodyRecords: UnclassifiedSatelliteCatalogRecord[] = [
  literatureSatellite(
    "hiiaka",
    "Hiʻiaka",
    "haumea",
    160,
    {
      semimajorAxisKm: 49_880,
      eccentricity: 0.0513,
      inclinationDegrees: 126.356,
      ascendingNodeDegrees: 206.766,
      argumentOfPeriapsisDegrees: 154.1,
      meanAnomalyDegreesAtEpoch: 152.8,
      orbitalPeriodDays: 49.462,
      epochJulianDate: 2_454_615,
      referenceFrame: "ecliptic",
    },
    HAUMEA_SATELLITE_ORBITS_SOURCE,
  ),
  literatureSatellite(
    "namaka",
    "Namaka",
    "haumea",
    85,
    {
      semimajorAxisKm: 25_657,
      eccentricity: 0.249,
      inclinationDegrees: 113.013,
      ascendingNodeDegrees: 205.016,
      argumentOfPeriapsisDegrees: 178.9,
      meanAnomalyDegreesAtEpoch: 178.5,
      orbitalPeriodDays: 18.2783,
      epochJulianDate: 2_454_615,
      referenceFrame: "ecliptic",
    },
    HAUMEA_SATELLITE_ORBITS_SOURCE,
  ),
  {
    ...reconstructedSatellite("mk-2", "MK 2", "makemake", 87.5, 21_000, 12.4, NASA_MOONS_SOURCE),
    provisionalDesignation: "S/2015 (136472) 1",
    aliases: ["S/2015 (136472) 1"],
  },
  literatureSatellite(
    "dysnomia",
    "Dysnomia",
    "eris",
    350,
    {
      semimajorAxisKm: 37_460,
      eccentricity: 0,
      inclinationDegrees: 61.1,
      ascendingNodeDegrees: 139.6,
      argumentOfPeriapsisDegrees: 0,
      meanAnomalyDegreesAtEpoch: 273.2,
      orbitalPeriodDays: 15.78586,
      epochJulianDate: 2_457_054.95,
      referenceFrame: "ecliptic",
    },
    DYSNOMIA_ORBIT_SOURCE,
  ),
  literatureSatellite(
    "xiangliu",
    "Xiangliu",
    "gonggong",
    50,
    {
      semimajorAxisKm: 24_021,
      eccentricity: 0.2908,
      inclinationDegrees: 83.08,
      ascendingNodeDegrees: 31.99,
      argumentOfPeriapsisDegrees: 77.06,
      meanAnomalyDegreesAtEpoch: 96.52,
      orbitalPeriodDays: 25.22073,
      epochJulianDate: 2_457_000,
      referenceFrame: "equatorial",
      framePoleRaDegrees: 0,
      framePoleDecDegrees: 90,
    },
    XIANGLIU_ORBIT_SOURCE,
  ),
  literatureSatellite(
    "weywot",
    "Weywot",
    "quaoar",
    85,
    {
      semimajorAxisKm: 14_500,
      eccentricity: 0.14,
      inclinationDegrees: 14,
      ascendingNodeDegrees: 1,
      argumentOfPeriapsisDegrees: 349,
      meanAnomalyDegreesAtEpoch: seededAngle("weywot:phase"),
      orbitalPeriodDays: 12.438,
      epochJulianDate: 2_451_545,
      referenceFrame: "ecliptic",
    },
    WEYWOT_ORBIT_SOURCE,
  ),
  literatureSatellite(
    "vanth",
    "Vanth",
    "orcus",
    221,
    {
      semimajorAxisKm: 8_999.8,
      eccentricity: 0.00091,
      inclinationDegrees: 105.03,
      ascendingNodeDegrees: 53.49,
      argumentOfPeriapsisDegrees: 274.51,
      meanAnomalyDegreesAtEpoch: 220.52,
      orbitalPeriodDays: 9.539154,
      epochJulianDate: 2_454_000,
      referenceFrame: "equatorial",
      framePoleRaDegrees: 0,
      framePoleDecDegrees: 90,
    },
    VANTH_ORBIT_SOURCE,
  ),
];

export const SATELLITE_CATALOG_RECORDS: readonly SatelliteCatalogRecord[] =
  classifySatelliteClasses([...jplRecords, ...smallBodyRecords]);
export const SATELLITE_CATALOG_BY_ID = new Map(
  SATELLITE_CATALOG_RECORDS.map((record) => [record.id, record]),
);
export const SATELLITE_ORBITS: Readonly<Record<string, SimplifiedOrbit>> = Object.fromEntries(
  SATELLITE_CATALOG_RECORDS.flatMap((record) => (record.orbit ? [[record.id, record.orbit]] : [])),
);

export const IMPORTED_SATELLITE_OBJECTS: readonly CatalogObject[] =
  SATELLITE_CATALOG_RECORDS.filter((record) => !CURATED_SATELLITE_IDS.has(record.id)).map(
    toCatalogObject,
  );

export function isCatalogPointSatellite(id: string) {
  return SATELLITE_CATALOG_BY_ID.get(id)?.renderTier === "catalog-point";
}

export function isMajorSatellite(id: string) {
  return SATELLITE_CATALOG_BY_ID.get(id)?.moonClass === "major";
}

export function isMinorSatellite(id: string) {
  return SATELLITE_CATALOG_BY_ID.get(id)?.moonClass === "minor";
}

export function isSmallBodyInspectionSatellite(id: string) {
  return isMinorSatellite(id);
}

export function getSatelliteSystemRecords(parentId: string) {
  return SATELLITE_CATALOG_RECORDS.filter((record) => record.parentId === parentId);
}

export const PLANETARY_SATELLITE_COUNTS = snapshot.parentCounts;
export const SATELLITE_CATALOG_SNAPSHOT_DATE = snapshot.snapshotDate;

export function classifySatelliteClasses<T extends SatelliteClassCandidate>(
  records: readonly T[],
): Array<T & { moonClass: SatelliteClass }> {
  const recordsByParent = new Map<string, T[]>();
  for (const record of records) {
    const key = `${record.systemId}:${record.parentId}`;
    recordsByParent.set(key, [...(recordsByParent.get(key) ?? []), record]);
  }

  const fallbackMajorIds = new Set<string>();
  for (const siblings of recordsByParent.values()) {
    const hasPhysicallyMajorMoon = siblings.some(
      (record) => (record.physicalRadiusKm ?? 0) >= MAJOR_MOON_RADIUS_KM,
    );
    if (hasPhysicallyMajorMoon) continue;

    siblings
      .filter((record) => (record.physicalRadiusKm ?? 0) >= SMALL_SYSTEM_MOON_MIN_RADIUS_KM)
      .sort(
        (left, right) =>
          (right.physicalRadiusKm ?? 0) - (left.physicalRadiusKm ?? 0) ||
          left.id.localeCompare(right.id),
      )
      .slice(0, SMALL_SYSTEM_MAJOR_MOON_LIMIT)
      .forEach((record) => fallbackMajorIds.add(record.id));
  }

  return records.map((record) => ({
    ...record,
    moonClass:
      (record.physicalRadiusKm ?? 0) >= MAJOR_MOON_RADIUS_KM || fallbackMajorIds.has(record.id)
        ? "major"
        : "minor",
  }));
}

function toCatalogObject(record: SatelliteCatalogRecord): CatalogObject {
  const radius = record.physicalRadiusKm ?? 0.5;
  const orbitDescription =
    record.orbitQuality === "jpl-mean-elements"
      ? "Position uses JPL mean elements; it describes the orbit geometry, not a high-fidelity ephemeris."
      : record.orbitQuality === "literature-mean"
        ? "Position uses published mean system parameters with a reconstructed phase."
        : "The orbit is not fully determined; the atlas uses a disclosed display reconstruction.";
  return {
    id: record.id,
    name: record.name,
    aliases: record.aliases,
    type: "moon",
    physicalPositionKm: [0, 0, 0],
    physicalRadiusKm: radius,
    physicalRadiusIsPlaceholder: record.physicalRadiusKm == null,
    meanOrbitRadiusKm: record.orbit?.semimajorAxisKm,
    orbitalPeriodDays: record.orbit?.orbitalPeriodDays,
    color: satelliteColor(record.parentId),
    overviewRadius: Math.max(Math.cbrt(radius) * 0.0045, 0.006),
    summary: `${record.name} is a known natural satellite of ${record.parentId}.`,
    facts: [
      orbitDescription,
      ...(record.provisionalDesignation
        ? [`Provisional designation: ${record.provisionalDesignation}.`]
        : []),
      ...(record.physicalRadiusKm == null
        ? ["No reliable physical radius is available; the resolved fallback size is illustrative."]
        : []),
    ],
    status: record.orbitQuality === "display-reconstruction" ? "Illustrative" : "Derived",
    sources: [record.source, NASA_MOONS_SOURCE],
  };
}

function satelliteColor(parentId: string) {
  if (parentId === "jupiter") return "#b9aa91";
  if (parentId === "saturn") return "#c6c0ad";
  if (parentId === "uranus") return "#aebfc2";
  if (parentId === "neptune") return "#a7b6c5";
  return "#b9b5ae";
}

function seededAngle(key: string) {
  let hash = 2_166_136_261;
  for (const character of key) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16_777_619);
  }
  return ((hash >>> 0) / 0x1_0000_0000) * 360;
}
