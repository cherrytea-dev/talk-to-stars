import type { CatalogObject } from "../../catalog/types";

export interface SimplifiedOrbit {
  parentId: string;
  semimajorAxisKm: number;
  eccentricity: number;
  inclinationDegrees: number;
  ascendingNodeDegrees: number;
  argumentOfPeriapsisDegrees: number;
  meanAnomalyDegreesAtEpoch: number;
  orbitalPeriodDays: number;
  epochJulianDate?: number;
  referenceFrame?: "ecliptic" | "equatorial" | "laplace";
  framePoleRaDegrees?: number;
  framePoleDecDegrees?: number;
}

const JPL_SATELLITES = "https://ssd.jpl.nasa.gov/sats/orbits.html";
const JPL_SATELLITE_ELEMENTS = "https://ssd.jpl.nasa.gov/sats/elem/sep.html";
const JPL_SATELLITE_PHYSICS = "https://ssd.jpl.nasa.gov/sats/phys_par/";
const JPL_SMALL_BODIES = "https://ssd.jpl.nasa.gov/sb/elem_tables.html";
const JPL_PLUTO_ORBIT = "https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=134340&full-prec=true";
const NASA_MOONS = "https://science.nasa.gov/solar-system/moons/facts/";
const NASA_SMALL_WORLDS = "https://nssdc.gsfc.nasa.gov/planetary/factsheet/galileanfact_table.html";
const NASA_PLUTO = "https://science.nasa.gov/dwarf-planets/pluto/facts/";
const NASA_CHARON = "https://science.nasa.gov/dwarf-planets/pluto/moons/charon/";
const NASA_ERIS = "https://science.nasa.gov/dwarf-planets/eris/facts/";
const NASA_HAUMEA = "https://science.nasa.gov/dwarf-planets/haumea/facts/";
const NASA_MAKEMAKE = "https://science.nasa.gov/dwarf-planets/makemake/facts/";
const RUBIN_ED138 = "https://rubinobservatory.org/news/rubin-first-dwarf-planet-candidate";
const MPC_ED138 = "https://www.minorplanetcenter.net/mpec/K26/K26U85.html";
const ED138_DISCOVERY_PAPER = "https://arxiv.org/abs/2610.38693";
const MIKE_BROWN_DWARF_PLANETS = "https://web.gps.caltech.edu/~mbrown/dps.html";
const AU_KM = 149_597_870.7;

export const PLUTO_BARYCENTER_ID = "pluto-system-barycenter";
export const PLUTO_GM_KM3_S2 = 869.3;
export const CHARON_GM_KM3_S2 = 106.1;
export const PLUTO_CHARON_SEPARATION_KM = 19_600;
export const PLUTO_BARYCENTRIC_RADIUS_KM =
  (PLUTO_CHARON_SEPARATION_KM * CHARON_GM_KM3_S2) / (PLUTO_GM_KM3_S2 + CHARON_GM_KM3_S2);
export const CHARON_BARYCENTRIC_RADIUS_KM =
  PLUTO_CHARON_SEPARATION_KM - PLUTO_BARYCENTRIC_RADIUS_KM;
export const PLUTO_SYSTEM_OBJECT_IDS = new Set([
  "pluto",
  "charon",
  "styx",
  "nix",
  "kerberos",
  "hydra",
]);
export const DWARF_PLANET_CANDIDATE_IDS = new Set([
  "gonggong",
  "quaoar",
  "sedna",
  "orcus",
  "mani",
  "2026-ed138",
]);

const CURATED_MOON_ORBIT_METADATA: Readonly<
  Record<string, { semimajorAxisKm: number; orbitalPeriodDays: number }>
> = {
  phobos: { semimajorAxisKm: 9_375, orbitalPeriodDays: 0.3187 },
  deimos: { semimajorAxisKm: 23_457, orbitalPeriodDays: 1.2625 },
  io: { semimajorAxisKm: 421_800, orbitalPeriodDays: 1.762732 },
  europa: { semimajorAxisKm: 671_100, orbitalPeriodDays: 3.525463 },
  ganymede: { semimajorAxisKm: 1_070_400, orbitalPeriodDays: 7.155588 },
  callisto: { semimajorAxisKm: 1_882_700, orbitalPeriodDays: 16.69044 },
  enceladus: { semimajorAxisKm: 238_400, orbitalPeriodDays: 1.370218 },
  rhea: { semimajorAxisKm: 527_200, orbitalPeriodDays: 4.517503 },
  titan: { semimajorAxisKm: 1_221_900, orbitalPeriodDays: 15.945448 },
  iapetus: { semimajorAxisKm: 3_561_700, orbitalPeriodDays: 79.331002 },
  titania: { semimajorAxisKm: 436_298, orbitalPeriodDays: 8.705869 },
  triton: { semimajorAxisKm: 354_800, orbitalPeriodDays: 5.8792 },
};

const jplSmallBodyOrbit = (
  semimajorAxisAu: number,
  eccentricity: number,
  inclinationDegrees: number,
  ascendingNodeDegrees: number,
  argumentOfPeriapsisDegrees: number,
  meanAnomalyDegreesAtEpoch: number,
  orbitalPeriodDays: number,
): SimplifiedOrbit => ({
  parentId: "sun",
  semimajorAxisKm: semimajorAxisAu * AU_KM,
  eccentricity,
  inclinationDegrees,
  ascendingNodeDegrees,
  argumentOfPeriapsisDegrees,
  meanAnomalyDegreesAtEpoch,
  orbitalPeriodDays,
  epochJulianDate: 2_461_200.5,
  referenceFrame: "ecliptic",
});

export const SIMPLIFIED_ORBITS: Readonly<Record<string, SimplifiedOrbit>> = {
  pluto: {
    parentId: "sun",
    semimajorAxisKm: 39.58862938517124 * AU_KM,
    eccentricity: 0.2518378778576892,
    inclinationDegrees: 17.14771140999114,
    ascendingNodeDegrees: 110.2923840543057,
    argumentOfPeriapsisDegrees: 113.7090015158565,
    meanAnomalyDegreesAtEpoch: 38.68366347318184,
    orbitalPeriodDays: 90_981.71647718345,
    epochJulianDate: 2_457_588.5,
  },
  eris: {
    parentId: "sun",
    semimajorAxisKm: 67.93394688 * AU_KM,
    eccentricity: 0.43823853,
    inclinationDegrees: 43.92582795,
    ascendingNodeDegrees: 36.004770444172,
    argumentOfPeriapsisDegrees: 150.79492358403,
    meanAnomalyDegreesAtEpoch: 211.77443427501,
    orbitalPeriodDays: 204_516.6629,
    epochJulianDate: 2_461_200.5,
  },
  haumea: {
    parentId: "sun",
    semimajorAxisKm: 43.06029024 * AU_KM,
    eccentricity: 0.19444301,
    inclinationDegrees: 28.20847393,
    ascendingNodeDegrees: 121.78605613294,
    argumentOfPeriapsisDegrees: 240.69054725087,
    meanAnomalyDegreesAtEpoch: 223.21041188123,
    orbitalPeriodDays: 103_208.1173,
    epochJulianDate: 2_461_200.5,
  },
  makemake: {
    parentId: "sun",
    semimajorAxisKm: 45.5712208 * AU_KM,
    eccentricity: 0.1588848,
    inclinationDegrees: 29.02785,
    ascendingNodeDegrees: 79.29501,
    argumentOfPeriapsisDegrees: 297.09341,
    meanAnomalyDegreesAtEpoch: 169.93633,
    orbitalPeriodDays: 112_359,
    epochJulianDate: 2_461_200.5,
  },
  "2026-ed138": {
    parentId: "sun",
    semimajorAxisKm: 43.09 * AU_KM,
    eccentricity: 0.1387,
    inclinationDegrees: 24.43,
    ascendingNodeDegrees: 322.61,
    argumentOfPeriapsisDegrees: 168.7,
    meanAnomalyDegreesAtEpoch: 127.57,
    orbitalPeriodDays: 103_250,
    epochJulianDate: 2_461_200.5,
  },
  gonggong: {
    parentId: "sun",
    semimajorAxisKm: 66.86666567773766 * AU_KM,
    eccentricity: 0.5042510000302973,
    inclinationDegrees: 30.89906721170288,
    ascendingNodeDegrees: 336.8383156185827,
    argumentOfPeriapsisDegrees: 206.6232839773693,
    meanAnomalyDegreesAtEpoch: 111.664541568459,
    orbitalPeriodDays: 199_716.0317096358,
    epochJulianDate: 2_461_200.5,
  },
  quaoar: {
    parentId: "sun",
    semimajorAxisKm: 43.15617622670811 * AU_KM,
    eccentricity: 0.03520019261837198,
    inclinationDegrees: 7.991575800732639,
    ascendingNodeDegrees: 188.9191248092036,
    argumentOfPeriapsisDegrees: 163.209046106457,
    meanAnomalyDegreesAtEpoch: 292.8487574842713,
    orbitalPeriodDays: 103_553.0425468722,
    epochJulianDate: 2_461_200.5,
  },
  orcus: {
    parentId: "sun",
    semimajorAxisKm: 39.37686537914865 * AU_KM,
    eccentricity: 0.2205240628250881,
    inclinationDegrees: 20.55681019612,
    ascendingNodeDegrees: 268.4053519455824,
    argumentOfPeriapsisDegrees: 73.56848606705262,
    meanAnomalyDegreesAtEpoch: 189.0972913554275,
    orbitalPeriodDays: 90_252.68650688507,
    epochJulianDate: 2_461_200.5,
  },
  mani: {
    parentId: "sun",
    semimajorAxisKm: 41.58863664738092 * AU_KM,
    eccentricity: 0.1482654554299753,
    inclinationDegrees: 17.69991360489779,
    ascendingNodeDegrees: 216.1403186984926,
    argumentOfPeriapsisDegrees: 215.4842690316302,
    meanAnomalyDegreesAtEpoch: 230.3015162420507,
    orbitalPeriodDays: 97_962.63365415373,
    epochJulianDate: 2_461_200.5,
  },
  sedna: {
    parentId: "sun",
    semimajorAxisKm: 543.719529 * AU_KM,
    eccentricity: 0.859882,
    inclinationDegrees: 11.925276,
    ascendingNodeDegrees: 144.506166,
    argumentOfPeriapsisDegrees: 311.098773,
    meanAnomalyDegreesAtEpoch: 358.6,
    orbitalPeriodDays: 4_630_851,
    epochJulianDate: 2_460_800.5,
  },
  charon: {
    parentId: PLUTO_BARYCENTER_ID,
    semimajorAxisKm: CHARON_BARYCENTRIC_RADIUS_KM,
    eccentricity: 0,
    inclinationDegrees: 0,
    ascendingNodeDegrees: 0,
    argumentOfPeriapsisDegrees: 0,
    meanAnomalyDegreesAtEpoch: 304.1,
    orbitalPeriodDays: 6.387222,
  },
  styx: {
    parentId: PLUTO_BARYCENTER_ID,
    semimajorAxisKm: 43_200,
    eccentricity: 0.025,
    inclinationDegrees: 0,
    ascendingNodeDegrees: 0,
    argumentOfPeriapsisDegrees: 322.5,
    meanAnomalyDegreesAtEpoch: 358.1,
    orbitalPeriodDays: 20.16,
  },
  nix: {
    parentId: PLUTO_BARYCENTER_ID,
    semimajorAxisKm: 49_300,
    eccentricity: 0.015,
    inclinationDegrees: 0,
    ascendingNodeDegrees: 0,
    argumentOfPeriapsisDegrees: 31.4,
    meanAnomalyDegreesAtEpoch: 338.2,
    orbitalPeriodDays: 24.85,
  },
  kerberos: {
    parentId: PLUTO_BARYCENTER_ID,
    semimajorAxisKm: 58_300,
    eccentricity: 0.01,
    inclinationDegrees: 0.4,
    ascendingNodeDegrees: 314.3,
    argumentOfPeriapsisDegrees: 32.1,
    meanAnomalyDegreesAtEpoch: 276.1,
    orbitalPeriodDays: 32.17,
  },
  hydra: {
    parentId: PLUTO_BARYCENTER_ID,
    semimajorAxisKm: 65_200,
    eccentricity: 0.009,
    inclinationDegrees: 0.3,
    ascendingNodeDegrees: 114.3,
    argumentOfPeriapsisDegrees: 139.3,
    meanAnomalyDegreesAtEpoch: 335,
    orbitalPeriodDays: 38.2,
  },
  ceres: jplSmallBodyOrbit(
    2.765552595034094,
    0.07969229514816586,
    10.58802780183462,
    80.24862682043221,
    73.29421453021587,
    274.4193463761342,
    1_679.853119758983,
  ),
  pallas: jplSmallBodyOrbit(
    2.769559010737709,
    0.2307000995648547,
    34.93279321851542,
    172.8866193357694,
    310.9699161652136,
    254.2496521742734,
    1_683.504809564834,
  ),
  vesta: jplSmallBodyOrbit(
    2.361365965127599,
    0.09020374382834395,
    7.143925545058711,
    103.701293265032,
    151.4686478221564,
    81.19015607686903,
    1_325.389042911101,
  ),
  hygiea: jplSmallBodyOrbit(
    3.150974033963701,
    0.1067092741240963,
    3.829529946447122,
    283.1198927508594,
    312.4242387344704,
    252.0344242359649,
    2_042.987283349627,
  ),
};

export const MINOR_SOLAR_OBJECTS: readonly CatalogObject[] = [
  {
    id: "pluto",
    name: "Pluto",
    aliases: ["134340 Pluto"],
    type: "dwarf-planet",
    physicalPositionKm: [0, 0, 0],
    physicalRadiusKm: 1_188.3,
    meanOrbitRadiusKm: SIMPLIFIED_ORBITS.pluto.semimajorAxisKm,
    orbitalPeriodDays: SIMPLIFIED_ORBITS.pluto.orbitalPeriodDays,
    color: "#c99a78",
    overviewRadius: 0.042,
    summary: "A complex icy dwarf planet in the Kuiper Belt, visited by New Horizons.",
    facts: [
      `Pluto and Charon orbit a common barycentre about ${Math.round(PLUTO_BARYCENTRIC_RADIUS_KM).toLocaleString("en-US")} km from Pluto's centre — outside Pluto itself.`,
      "Its thin atmosphere is dominated by nitrogen, with methane and carbon monoxide.",
    ],
    status: "Derived",
    sources: [
      { label: "JPL Pluto orbit", url: JPL_PLUTO_ORBIT, kind: "primary" },
      {
        label: "JPL physical parameters",
        url: "https://ssd.jpl.nasa.gov/planets/phys_par.html",
        kind: "primary",
      },
      { label: "NASA Pluto facts", url: NASA_PLUTO, kind: "primary" },
    ],
  },
  plutoMoon(
    "charon",
    "Charon",
    606,
    "#aaa19a",
    "Pluto's large, mutually tidally locked companion.",
    PLUTO_CHARON_SEPARATION_KM,
    NASA_CHARON,
  ),
  plutoMoon(
    "styx",
    "Styx",
    5.2,
    "#9b9792",
    "A tiny irregular outer member of Pluto's resonant moon system.",
  ),
  plutoMoon("nix", "Nix", 18, "#c2bbb2", "A small irregular moon discovered in Hubble images."),
  plutoMoon(
    "kerberos",
    "Kerberos",
    6,
    "#817c76",
    "A small double-lobed moon between Nix and Hydra.",
  ),
  plutoMoon("hydra", "Hydra", 18.5, "#b9b5af", "The outermost known moon of Pluto."),
  outerDwarf(
    "eris",
    "Eris",
    "136199 Eris",
    "dwarf-planet",
    1_163,
    "#d9d7cf",
    "A massive scattered-disk dwarf planet on a highly inclined orbit.",
    NASA_ERIS,
    "136199",
  ),
  outerDwarf(
    "haumea",
    "Haumea",
    "136108 Haumea",
    "dwarf-planet",
    797.5,
    "#c9d2d8",
    "A rapidly rotating, elongated dwarf planet with a collisional family.",
    NASA_HAUMEA,
    "136108",
  ),
  outerDwarf(
    "makemake",
    "Makemake",
    "136472 Makemake",
    "dwarf-planet",
    714,
    "#c8a47c",
    "A bright methane-rich dwarf planet in the classical Kuiper Belt.",
    NASA_MAKEMAKE,
    "136472",
  ),
  dwarfCandidate(
    "sedna",
    "Sedna",
    "90377 Sedna",
    453,
    "#b96c51",
    "A distant detached object whose orbit reaches far beyond the Kuiper Belt.",
    "90377",
  ),
  dwarfCandidate(
    "gonggong",
    "Gonggong",
    "225088 Gonggong",
    615,
    "#a77768",
    "A large reddish scattered-disk object with a highly eccentric orbit.",
    "225088",
  ),
  dwarfCandidate(
    "quaoar",
    "Quaoar",
    "50000 Quaoar",
    547.2,
    "#a98978",
    "A large classical Kuiper Belt object with two known rings and a moon.",
    "50000",
  ),
  dwarfCandidate(
    "orcus",
    "Orcus",
    "90482 Orcus",
    455,
    "#aaa39a",
    "A large plutino in a 2:3 resonance with Neptune, accompanied by Vanth.",
    "90482",
  ),
  dwarfCandidate(
    "mani",
    "Máni",
    "307261 Máni",
    398,
    "#978b82",
    "A large hot-classical Kuiper Belt object formerly designated 2002 MS4.",
    "307261",
    ["2002 MS4", "307261 Mani", "Mani"],
  ),
  {
    id: "2026-ed138",
    name: "2026 ED138",
    aliases: ["ED138", "dwarf planet candidate"],
    type: "trans-neptunian",
    physicalPositionKm: [0, 0, 0],
    // Representative radius for navigation. The diameter has not been
    // measured directly and currently spans roughly 612–1,530 km.
    physicalRadiusKm: 485,
    meanOrbitRadiusKm: SIMPLIFIED_ORBITS["2026-ed138"].semimajorAxisKm,
    orbitalPeriodDays: SIMPLIFIED_ORBITS["2026-ed138"].orbitalPeriodDays,
    color: "#aa806d",
    overviewRadius: 0.035,
    summary:
      "A large hot-classical trans-Neptunian object and unconfirmed dwarf-planet candidate discovered in Rubin Observatory data.",
    facts: [
      "Its estimated diameter is about 612–1,530 km because its albedo has not yet been measured; the atlas uses a representative 970 km diameter for navigation.",
      "Its barycentric orbit has a semimajor axis near 43.09 AU, eccentricity 0.139 and inclination 24.4°.",
      "Infrared, occultation or other follow-up measurements are still needed to constrain its size and confirm whether it is a dwarf planet.",
    ],
    status: "Derived",
    sources: [
      { label: "MPC discovery circular 2026-U85", url: MPC_ED138, kind: "primary" },
      { label: "Rubin Observatory discovery", url: RUBIN_ED138, kind: "primary" },
      { label: "Holman et al. discovery paper", url: ED138_DISCOVERY_PAPER, kind: "primary" },
    ],
  },
  moon("phobos", "Phobos", 11.08, "#91877c", "Mars's larger, rapidly orbiting moon."),
  moon("deimos", "Deimos", 6.2, "#a49a8e", "The smaller and more distant moon of Mars."),
  moon("io", "Io", 1_821.49, "#e6c15f", "A volcanic world shaped by intense tidal heating."),
  moon(
    "europa",
    "Europa",
    1_560.8,
    "#d8c9a6",
    "An icy moon with strong evidence for a subsurface ocean.",
  ),
  moon("ganymede", "Ganymede", 2_631.2, "#9c8b78", "The largest moon in the Solar System."),
  moon("callisto", "Callisto", 2_410.3, "#766a5f", "A heavily cratered outer Galilean moon."),
  moon("enceladus", "Enceladus", 252.1, "#e2e8e8", "An icy moon that vents water-rich plumes."),
  moon("rhea", "Rhea", 763.8, "#bbb9b0", "Saturn's second-largest moon."),
  moon("titan", "Titan", 2_574.73, "#d7a64b", "A large moon with a dense nitrogen atmosphere."),
  moon(
    "iapetus",
    "Iapetus",
    734.5,
    "#8d8375",
    "A distant moon with dramatically contrasting hemispheres.",
  ),
  moon("titania", "Titania", 788.9, "#a9b7b8", "The largest moon of Uranus."),
  moon(
    "triton",
    "Triton",
    1_353.4,
    "#b9b3aa",
    "A large moon in a retrograde orbit around Neptune.",
  ),
  smallBody(
    "ceres",
    "Ceres",
    "dwarf-planet",
    469.7,
    "#8e8d88",
    "The largest object in the main asteroid belt.",
  ),
  smallBody(
    "vesta",
    "Vesta",
    "asteroid",
    262.7,
    "#a19a90",
    "A differentiated asteroid visited by NASA's Dawn mission.",
  ),
  smallBody(
    "pallas",
    "Pallas",
    "asteroid",
    256,
    "#96918a",
    "One of the largest and most inclined main-belt asteroids.",
  ),
  smallBody(
    "hygiea",
    "Hygiea",
    "asteroid",
    216.5,
    "#77736f",
    "A large, dark object in the outer main belt.",
  ),
];

function plutoMoon(
  id: string,
  name: string,
  radiusKm: number,
  color: string,
  summary: string,
  meanOrbitRadiusKm = SIMPLIFIED_ORBITS[id].semimajorAxisKm,
  nasaUrl = NASA_PLUTO,
): CatalogObject {
  const model = SIMPLIFIED_ORBITS[id];
  return {
    id,
    name,
    aliases: [],
    type: "moon",
    physicalPositionKm: [0, 0, 0],
    physicalRadiusKm: radiusKm,
    meanOrbitRadiusKm,
    orbitalPeriodDays: model.orbitalPeriodDays,
    color,
    overviewRadius: Math.max(Math.cbrt(radiusKm) * 0.0045, 0.01),
    summary,
    facts: [
      "Position uses JPL mean elements around the Pluto-system barycentre; phase is illustrative, not a Horizons/SPICE ephemeris.",
    ],
    status: "Illustrative",
    sources: [
      { label: "JPL Pluto satellite elements", url: JPL_SATELLITE_ELEMENTS, kind: "primary" },
      { label: "JPL satellite parameters", url: JPL_SATELLITE_PHYSICS, kind: "primary" },
      {
        label: name === "Charon" ? "NASA Charon" : "NASA Pluto moons",
        url: nasaUrl,
        kind: "primary",
      },
    ],
  };
}

function moon(
  id: string,
  name: string,
  radiusKm: number,
  color: string,
  summary: string,
): CatalogObject {
  const model = CURATED_MOON_ORBIT_METADATA[id];
  return {
    id,
    name,
    aliases: [],
    type: "moon",
    physicalPositionKm: [0, 0, 0],
    physicalRadiusKm: radiusKm,
    meanOrbitRadiusKm: model.semimajorAxisKm,
    orbitalPeriodDays: model.orbitalPeriodDays,
    color,
    overviewRadius: Math.max(Math.cbrt(radiusKm) * 0.0045, 0.012),
    summary,
    facts: [
      "Position uses JPL mean elements in the published local reference plane; it is not a Horizons/SPICE ephemeris.",
    ],
    status: "Derived",
    sources: [
      { label: "JPL satellite parameters", url: JPL_SATELLITE_PHYSICS, kind: "primary" },
      { label: "JPL satellite orbits", url: JPL_SATELLITES, kind: "primary" },
      { label: "NASA moons", url: NASA_MOONS, kind: "reference" },
    ],
  };
}

function smallBody(
  id: string,
  name: string,
  type: "dwarf-planet" | "asteroid",
  radiusKm: number,
  color: string,
  summary: string,
): CatalogObject {
  const model = SIMPLIFIED_ORBITS[id];
  return {
    id,
    name,
    aliases: [],
    type,
    physicalPositionKm: [0, 0, 0],
    physicalRadiusKm: radiusKm,
    meanOrbitRadiusKm: model.semimajorAxisKm,
    orbitalPeriodDays: model.orbitalPeriodDays,
    color,
    overviewRadius: type === "dwarf-planet" ? 0.035 : 0.022,
    summary,
    facts: ["Position is propagated from a compact fixed-element model for atlas-scale viewing."],
    status: "Derived",
    sources: [
      { label: "JPL small-body elements", url: JPL_SMALL_BODIES, kind: "primary" },
      { label: "NASA small worlds", url: NASA_SMALL_WORLDS, kind: "reference" },
    ],
  };
}

function outerDwarf(
  id: string,
  name: string,
  designation: string,
  type: "dwarf-planet" | "trans-neptunian",
  radiusKm: number,
  color: string,
  summary: string,
  nasaUrl: string,
  jplDesignation: string,
): CatalogObject {
  const model = SIMPLIFIED_ORBITS[id];
  return {
    id,
    name,
    aliases: [designation],
    type,
    physicalPositionKm: [0, 0, 0],
    physicalRadiusKm: radiusKm,
    meanOrbitRadiusKm: model.semimajorAxisKm,
    orbitalPeriodDays: model.orbitalPeriodDays,
    color,
    overviewRadius: 0.035,
    summary,
    facts: [
      "Position is propagated from a fixed JPL SBDB osculating-element snapshot at atlas precision.",
    ],
    status: "Derived",
    sources: [
      {
        label: "JPL SBDB orbit",
        url: `https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=${jplDesignation}&full-prec=true`,
        kind: "primary",
      },
      { label: `NASA ${name}`, url: nasaUrl, kind: "primary" },
    ],
  };
}

function dwarfCandidate(
  id: string,
  name: string,
  designation: string,
  radiusKm: number,
  color: string,
  summary: string,
  jplDesignation: string,
  extraAliases: readonly string[] = [],
): CatalogObject {
  const model = SIMPLIFIED_ORBITS[id];
  return {
    id,
    name,
    aliases: [designation, "dwarf planet candidate", ...extraAliases],
    type: "trans-neptunian",
    physicalPositionKm: [0, 0, 0],
    physicalRadiusKm: radiusKm,
    meanOrbitRadiusKm: model.semimajorAxisKm,
    orbitalPeriodDays: model.orbitalPeriodDays,
    color,
    overviewRadius: 0.035,
    summary: `${summary} It is not formally recognized as a dwarf planet by the IAU.`,
    facts: [
      "Listed in Mike Brown's 'near certainty' category; that research catalog is not an IAU classification.",
      "Position is propagated from a fixed JPL SBDB osculating-element snapshot at atlas precision.",
    ],
    status: "Derived",
    sources: [
      {
        label: "JPL SBDB orbit",
        url: `https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=${jplDesignation}&full-prec=true`,
        kind: "primary",
      },
      {
        label: "Mike Brown dwarf-planet candidates",
        url: MIKE_BROWN_DWARF_PLANETS,
        kind: "reference",
      },
    ],
  };
}
