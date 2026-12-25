import { authorMode } from "../../app/authorMode";
import { Color, Vector3 } from "three/webgpu";

import {
  icrsDistanceToDisplayPosition,
  icrsToDisplayPosition,
  PARSEC_LIGHT_YEARS,
  parallaxDistanceUncertaintyParsecs,
  parallaxMasToParsecs,
} from "./coordinates";
import { MEOWSA_STAR } from "../fictional/meowsaSystem";
import { getCataloguedStellarAppearance } from "./cataloguedStellarAppearance";
import { NEUTRON_STAR_SURFACE_TINT } from "../neutron-stars/neutronStarSurface";
import type { NeutronStarRecord } from "../neutron-stars/neutronStarCatalog";
import type { StellarIrradiation } from "./stellarIrradiation";
import { NEARBY_DWARF_OBJECTS } from "./nearbyDwarfObjects";

export const GAIA_DR3_SOURCE_URL = "https://www.cosmos.esa.int/web/gaia/dr3";
export const GAIA_DR3_ARCHIVE_URL = "https://gea.esac.esa.int/archive/";
export const GAIA_REFERENCE_EPOCH = 2016;
export const EPSILON_INDI_BA_ID = "epsilon-indi-ba";
export const EPSILON_INDI_BB_ID = "epsilon-indi-bb";
export const MULTIPLE_STAR_CATALOG_SOURCE_URL =
  "https://www.ctio.noirlab.edu/~atokovin/stars/newmsc-20260619.tar.gz";
export const GAIA_DR3_SNAPSHOT_ADQL = `
SELECT TOP 64 source_id, designation, ra, dec, parallax, parallax_error,
       phot_g_mean_mag, bp_rp, teff_gspphot
FROM gaiadr3.gaia_source
WHERE parallax > 100 AND parallax_over_error > 20
ORDER BY parallax DESC`;

export interface StellarParameterEstimate {
  value: number;
  plus: number;
  minus: number;
}

/** Explicit display assumptions kept separate from catalogue measurements. */
export interface StellarAppearanceModel {
  basis: "published-atmosphere-fit" | "population-k-model" | "neutral";
  population?: string;
  temperatureKelvin?: number;
  radiusSolar: number;
  luminositySolar?: number;
  /** Illustrative optical magnitude/exposure, never Gaia photometry. */
  displayMagnitude?: number;
  relativeVisualFlux?: number;
  relativeVisualSurfaceRadiance?: number;
  description: string;
  sources: readonly { label: string; url: string }[];
  published?: {
    sourceRow: string;
    spectralType: string;
    temperatureKelvin: StellarParameterEstimate;
    radiusSolar: StellarParameterEstimate;
    logLuminositySolar: StellarParameterEstimate;
  };
}

export interface StellarObject {
  rocheFigure?: { massRatio: number; tipRadiusSolar: number };
  bodyKind?: "brown-dwarf" | "white-dwarf";
  neutronStar?: NeutronStarRecord;
  irradiation?: StellarIrradiation;
  id: string;
  sourceId: string;
  designation: string;
  name: string;
  aliases: readonly string[];
  raDegrees: number;
  decDegrees: number;
  parallaxMas?: number;
  parallaxErrorMas?: number;
  distanceParsecs?: number;
  distanceLowParsecs?: number;
  distanceHighParsecs?: number;
  apparentMagnitudeG?: number;
  bpRp?: number;
  photometry?: { band: string; apparentMagnitude: number; sourceUrl: string };
  /** Published measurements disclosed as evidence without driving optical display or radius estimates. */
  photometryEvidence?: readonly { band: string; apparentMagnitude: number; sourceUrl: string }[];
  /** Disclosure of display-only assumptions; never a measured physical property. */
  displayRepresentation?: string;
  stellarAppearance?: StellarAppearanceModel;
  temperatureKelvin?: number;
  radiusSolar?: number;
  radiusBasis?: string;
  catalogLabel?: string;
  catalogUrl?: string;
  astrometryBasis?: string;
  astrometryKind?: "catalogue-source" | "system-anchor";
  photometryBasis?: string;
  magnitudeLabel?: string;
  colorIndexLabel?: string;
  summary: string;
  fictional?: true;
}

/** A curated subset of GAIA_DR3_SNAPSHOT_ADQL, queried 2026-10-26. */
export const STELLAR_OBJECTS: readonly StellarObject[] = [
  {
    id: "alpha-centauri-a",
    sourceId: "HIP-71683",
    designation: "HIP 71683 · HD 128620 · Alpha Centauri A",
    name: "Alpha Centauri A",
    aliases: ["Rigil Kentaurus", "GJ 559 A"],
    raDegrees: 219.9020583,
    decDegrees: -60.8339927,
    parallaxMas: 747.17,
    parallaxErrorMas: 0.61,
    apparentMagnitudeG: 0.01,
    bpRp: 0.71,
    temperatureKelvin: 5_847,
    radiusSolar: 1.2234,
    radiusBasis: "Interferometric radius adopted by Kervella et al. (2017).",
    catalogLabel: "HIPPARCOS + LITERATURE",
    catalogUrl: "https://www.aanda.org/articles/aa/pdf/2017/02/aa29930-16.pdf",
    astrometryBasis: "Hipparcos position with the Alpha Centauri AB parallax solution.",
    photometryBasis: "Johnson V and B−V photometry with a literature effective temperature.",
    magnitudeLabel: "Johnson V",
    colorIndexLabel: "B−V",
    summary: "The Sun-like primary of the nearby Alpha Centauri hierarchical triple system.",
  },
  {
    id: "alpha-centauri-b",
    sourceId: "HIP-71681",
    designation: "HIP 71681 · HD 128621 · Alpha Centauri B",
    name: "Alpha Centauri B",
    aliases: ["Toliman", "GJ 559 B"],
    raDegrees: 219.89625,
    decDegrees: -60.8372222,
    parallaxMas: 747.17,
    parallaxErrorMas: 0.61,
    apparentMagnitudeG: 1.33,
    bpRp: 0.88,
    temperatureKelvin: 5_316,
    radiusSolar: 0.8632,
    radiusBasis: "Interferometric radius adopted by Kervella et al. (2017).",
    catalogLabel: "HIPPARCOS + LITERATURE",
    catalogUrl: "https://www.aanda.org/articles/aa/pdf/2017/02/aa29930-16.pdf",
    astrometryBasis: "Hipparcos position with the Alpha Centauri AB parallax solution.",
    photometryBasis: "Johnson V and B−V photometry with a literature effective temperature.",
    magnitudeLabel: "Johnson V",
    colorIndexLabel: "B−V",
    summary: "The K-dwarf secondary in the close Alpha Centauri A/B binary.",
  },
  star(
    "proxima-centauri",
    "Proxima Centauri",
    "5853498713190525696",
    217.39232147200883,
    -62.67607511676666,
    768.0665391873573,
    0.049872905,
    8.984749,
    3.8045802,
    2829.3542,
    ["Alpha Centauri C"],
  ),
  star(
    "barnards-star",
    "Barnard's Star",
    "4472832130942575872",
    269.44850252543836,
    4.739420051112412,
    546.975939730948,
    0.040116355,
    8.1939745,
    2.8336968,
    3099.6335,
  ),
  star(
    "wolf-359",
    "Wolf 359",
    "3864972938605115520",
    164.10319030755974,
    7.002726940984864,
    415.17941567802137,
    0.06837086,
    11.038391,
    4.1848364,
  ),
  star(
    "lalande-21185",
    "Lalande 21185",
    "762815470562110464",
    165.83095967577933,
    35.948653032660104,
    392.75294543876464,
    0.03206665,
    6.551172,
    2.2156086,
    3511.045,
  ),
  star(
    "sirius-b",
    "Sirius B",
    "2947050466531873024",
    101.28662552099249,
    -16.720932526023173,
    374.48958852876103,
    0.2313347,
    8.524133,
    -0.27842712,
  ),
  star(
    "luyten-726-8-a",
    "Luyten 726-8 A",
    "5140693571158946048",
    24.771674208211856,
    -17.947682860008488,
    373.8443122683992,
    0.50087124,
    10.817838,
    3.8285542,
  ),
  star(
    "luyten-726-8-b",
    "Luyten 726-8 B",
    "5140693571158739840",
    24.771554293454546,
    -17.948299887129313,
    367.71189618147696,
    0.74180114,
    10.507542,
    3.7529564,
    undefined,
    ["UV Ceti"],
  ),
  star(
    "ross-154",
    "Ross 154",
    "4075141768785646848",
    282.4587890175222,
    -23.83709744872712,
    336.0266016683708,
    0.031666122,
    9.126414,
    2.8340364,
    3117.376,
  ),
  star(
    "ross-248",
    "Ross 248",
    "1926461164913660160",
    355.4800152581559,
    44.170375700747755,
    316.48118678226916,
    0.044448785,
    10.379277,
    3.5294142,
  ),
  star(
    "epsilon-eridani",
    "Epsilon Eridani",
    "5164707970261890560",
    53.22829341517546,
    -9.458168216292322,
    310.5772928005821,
    0.13549915,
    3.465752,
    1.1402977,
    5002.0435,
  ),
  star(
    "lacaille-9352",
    "Lacaille 9352",
    "6553614253923452800",
    346.5039166796005,
    -35.8471642082214,
    304.1353692001036,
    0.01999573,
    6.5220323,
    2.0982852,
    3376.0845,
  ),
  star(
    "ross-128",
    "Ross 128",
    "3796072592206250624",
    176.93768799004127,
    0.7991199702364985,
    296.3053079139394,
    0.030185517,
    9.601,
    3.0332584,
    3093.4,
  ),
  star(
    "61-cygni-b",
    "61 Cygni B",
    "1872046574983497216",
    316.753662752556,
    38.75607277205679,
    286.0053518616485,
    0.028940246,
    5.4506445,
    1.7153406,
    3889.6328,
  ),
  star(
    "61-cygni-a",
    "61 Cygni A",
    "1872046609345556480",
    316.7484792940004,
    38.76386244649797,
    285.99494829578117,
    0.05989728,
    4.766713,
    1.4625897,
    4353.7437,
  ),
  star(
    "groombridge-34-a",
    "Groombridge 34 A",
    "385334230892516480",
    4.613226257557736,
    44.02478674398518,
    280.706821579123,
    0.020284552,
    7.218567,
    2.164384,
    3352.2085,
  ),
  star(
    "groombridge-34-b",
    "Groombridge 34 B",
    "385334196532776576",
    4.625300681217554,
    44.02874451664357,
    280.6947310460246,
    0.027839076,
    9.686646,
    2.8360271,
    3020.2869,
  ),
  star(
    "epsilon-indi",
    "Epsilon Indi",
    "6412595290592307840",
    330.8724078795965,
    -56.79725466122902,
    274.8431415216296,
    0.09561499,
    4.322904,
    1.2974195,
    4560.303,
  ),
  brownDwarf(EPSILON_INDI_BA_ID, "Epsilon Indi Ba", "MSC-22034-5647-Ba", "T1V", 0.05, 24.4),
  brownDwarf(EPSILON_INDI_BB_ID, "Epsilon Indi Bb", "MSC-22034-5647-Bb", "T6V", 0.03, 25.6),
  star(
    "tau-ceti",
    "Tau Ceti",
    "2452378776434477184",
    26.009055057160104,
    -15.933680200693857,
    273.80974511859966,
    0.17013045,
    3.3003998,
    1.0512211,
  ),
  star(
    "teegardens-star",
    "Teegarden's Star",
    "35227046884571776",
    43.26964247679057,
    16.86437381897744,
    260.98844068047276,
    0.09342672,
    12.263103,
    4.5285025,
  ),
  star(
    "kapteyns-star",
    "Kapteyn's Star",
    "4810594479418041856",
    77.9599373502188,
    -45.0438126993602,
    254.19859326384577,
    0.016842743,
    8.063552,
    2.0266457,
    3451.8704,
  ),
  star(
    "wolf-1061",
    "Wolf 1061",
    "4330690742322011520",
    247.57481416249274,
    -12.66785108081103,
    232.13898083974135,
    0.026823945,
    8.801877,
    2.7315807,
  ),
  star(
    "van-maanens-star",
    "van Maanen's Star",
    "2552928187080872832",
    12.296740250462333,
    5.376556608426358,
    231.7799995322092,
    0.018272836,
    12.299163,
    0.5975876,
  ),
  star(
    "gliese-1",
    "Gliese 1",
    "2306965202564744064",
    1.3832841523481234,
    -37.36774402806293,
    230.09703402875448,
    0.036182754,
    7.6824937,
    2.186049,
    3355.3533,
  ),
  star(
    "gliese-412-a",
    "Gliese 412 A",
    "778947814402602752",
    166.34205974427476,
    43.53094856108456,
    203.8875927696954,
    0.033240344,
    7.912665,
    2.104178,
    3382.1968,
  ),
  star(
    "au-mic",
    "AU Mic",
    "6794047652729201024",
    311.2911826481039,
    -31.3425000799281,
    102.9431913175485,
    0.023112189,
    7.8434396,
    2.1113243,
    undefined,
    ["AU Microscopii", "GJ 803", "HD 197481", "HIP 102409"],
  ),
  {
    id: "gaia-trappist-1",
    sourceId: "2635476908753563008",
    designation: "Gaia DR3 2635476908753563008",
    name: "TRAPPIST-1",
    aliases: ["2MASS J23062928-0502285", "K2-112"],
    raDegrees: 346.626375,
    decDegrees: -5.043461,
    parallaxMas: 80.45,
    parallaxErrorMas: 0.12,
    apparentMagnitudeG: 15.6451,
    bpRp: 4.2,
    temperatureKelvin: 2566,
    radiusSolar: 0.1192,
    radiusBasis: "Transit-timing system solution (Agol et al. 2021)",
    summary: "An ultracool red dwarf with seven confirmed, roughly Earth-sized planets.",
  },
  {
    id: "kepler-16-a",
    sourceId: "2133476355197071616",
    designation: "Gaia DR3 2133476355197071616 · component A",
    name: "Kepler-16 A",
    aliases: ["KOI-1611 A", "KIC 12644769 A"],
    raDegrees: 289.07571,
    decDegrees: 51.757439,
    parallaxMas: 13.2893,
    parallaxErrorMas: 0.027089,
    apparentMagnitudeG: 11.7472,
    bpRp: 1.55,
    temperatureKelvin: 4450,
    radiusSolar: 0.6489,
    radiusBasis: "Doyle et al. (2011) eclipsing-binary solution",
    summary: "The K-dwarf primary of the eclipsing Kepler-16 binary system.",
  },
  {
    id: "kepler-16-b-star",
    sourceId: "2133476355197071616-b",
    designation: "Kepler-16 B · unresolved by Gaia from component A",
    name: "Kepler-16 B",
    aliases: ["KOI-1611 B", "KIC 12644769 B"],
    raDegrees: 289.07571,
    decDegrees: 51.757439,
    parallaxMas: 13.2893,
    parallaxErrorMas: 0.027089,
    apparentMagnitudeG: 16.2,
    bpRp: 3.2,
    temperatureKelvin: 3311,
    radiusSolar: 0.22623,
    radiusBasis: "Doyle et al. (2011) eclipsing-binary solution",
    summary: "The red-dwarf secondary of the eclipsing Kepler-16 binary system.",
  },
  ...(authorMode ? [MEOWSA_STAR] : []),
  ...NEARBY_DWARF_OBJECTS,
];

export const STELLAR_OBJECTS_BY_ID = new Map(STELLAR_OBJECTS.map((object) => [object.id, object]));

export function getStellarPosition(object: StellarObject, output = new Vector3()) {
  if (object.distanceParsecs !== undefined) {
    return icrsDistanceToDisplayPosition(
      object.raDegrees,
      object.decDegrees,
      object.distanceParsecs,
      output,
    );
  }
  return icrsToDisplayPosition(
    object.raDegrees,
    object.decDegrees,
    requireStellarParallax(object),
    output,
  );
}

export function getStellarDistance(object: StellarObject) {
  if (object.distanceParsecs !== undefined) {
    const low = object.distanceLowParsecs ?? object.distanceParsecs;
    const high = object.distanceHighParsecs ?? object.distanceParsecs;
    return {
      parsecs: object.distanceParsecs,
      lightYears: object.distanceParsecs * PARSEC_LIGHT_YEARS,
      uncertaintyParsecs: Math.max(object.distanceParsecs - low, high - object.distanceParsecs),
    };
  }
  const parallaxMas = requireStellarParallax(object);
  const parsecs = parallaxMasToParsecs(parallaxMas);
  return {
    parsecs,
    lightYears: parsecs * PARSEC_LIGHT_YEARS,
    uncertaintyParsecs: parallaxDistanceUncertaintyParsecs(
      parallaxMas,
      object.parallaxErrorMas ?? 0,
    ),
  };
}

export function getAbsoluteMagnitudeG(object: StellarObject) {
  if (object.apparentMagnitudeG === undefined) return undefined;
  return object.apparentMagnitudeG + 5 - 5 * Math.log10(getStellarDistance(object).parsecs);
}

/** Rendering only. The fallback is never written back into catalogue photometry. */
export function getStellarDisplayMagnitude(object: StellarObject) {
  return (
    object.apparentMagnitudeG ??
    object.photometry?.apparentMagnitude ??
    object.stellarAppearance?.displayMagnitude ??
    12
  );
}

export function getStellarDisplayTemperature(object: StellarObject) {
  return object.temperatureKelvin ?? object.stellarAppearance?.temperatureKelvin;
}

/** Compressed exposure for unresolved markers; physical disks retain their radius. */
export function getStellarDisplayExposure(object: StellarObject) {
  const flux = object.stellarAppearance?.relativeVisualFlux;
  return flux === undefined ? 1 : Math.min(1.25, Math.max(0.12, flux ** 0.25));
}

export function getStellarSurfaceEmissionScale(object: StellarObject) {
  const radiance = object.stellarAppearance?.relativeVisualSurfaceRadiance;
  return radiance === undefined ? 1 : Math.min(2, Math.max(0.5, radiance ** 0.25));
}

function requireStellarParallax(object: StellarObject) {
  if (object.parallaxMas === undefined) throw new RangeError(`Missing distance for ${object.id}`);
  return object.parallaxMas;
}

/**
 * Approximate photospheric radius derived from Gaia G absolute magnitude and
 * effective temperature. It is intentionally labelled as an estimate: G-band
 * luminosity is not a bolometric measurement and unresolved multiples can bias it.
 */
export function getEstimatedStellarRadiusSolar(object: StellarObject) {
  // Explicit representative compact-remnant model, never photometry-derived.
  if (object.neutronStar) return 12 / 695_700;
  if (object.radiusSolar) return object.radiusSolar;
  if (object.stellarAppearance) return object.stellarAppearance.radiusSolar;
  const absoluteMagnitude = getAbsoluteMagnitudeG(object);
  // Unknown radius: a display proxy, disclosed by the catalogue adapter/UI.
  if (
    absoluteMagnitude === undefined ||
    (object.temperatureKelvin === undefined && object.bpRp === undefined)
  )
    return 1;
  const temperature = object.temperatureKelvin ?? estimateTemperatureFromBpRp(object.bpRp);
  const luminosityG = 10 ** (-0.4 * (absoluteMagnitude - 4.67));
  const radius = Math.sqrt(luminosityG) / (temperature / 5_772) ** 2;
  return Math.min(Math.max(radius, 0.008), 8);
}

export function getEstimatedStellarRadiusDisplayUnits(object: StellarObject) {
  return getEstimatedStellarRadiusSolar(object) * 0.6957;
}

export function getStellarColor(object: StellarObject) {
  const temperature = getStellarDisplayTemperature(object);
  if (object.stellarAppearance && temperature !== undefined) {
    // Continuous interpolation within the existing stellar palette; no invented BP−RP.
    const palette = [
      [2_400, "#ff7651"],
      [3_200, "#ff9b68"],
      [4_000, "#ffd09a"],
      [5_200, "#fff1d2"],
      [7_500, "#e1ecff"],
      [10_000, "#cce3ff"],
      [40_000, "#b9d9ff"],
    ] as const;
    for (let i = 1; i < palette.length; i++) {
      const [hot, hotColour] = palette[i];
      const [cool, coolColour] = palette[i - 1];
      if (temperature <= hot)
        return new Color(coolColour).lerp(
          new Color(hotColour),
          Math.max(0, (temperature - cool) / (hot - cool)),
        );
    }
    return new Color(palette[palette.length - 1][1]);
  }
  const colour = object.bpRp;
  if (colour === undefined) return new Color("#eef4ff");
  if (colour < 0.2) return new Color("#b9d9ff");
  if (colour < 0.8) return new Color("#e1ecff");
  if (colour < 1.35) return new Color("#fff1d2");
  if (colour < 2.2) return new Color("#ffd09a");
  if (colour < 3.2) return new Color("#ff9b68");
  return new Color("#ff7651");
}

export function getStellarSurfaceColor(object: StellarObject, visual: boolean) {
  if (object.neutronStar) return new Color(NEUTRON_STAR_SURFACE_TINT);
  const color = getStellarColor(object);
  return visual ? color.lerp(new Color("#fffaf0"), 0.24) : color;
}

export function remapStellarSurfaceLuminance(luminance: number) {
  return Math.min(255, Math.max(72, 150 + (luminance - 96) * 0.82));
}

function estimateTemperatureFromBpRp(bpRp: number | undefined) {
  if (bpRp === undefined) return 5_772;
  const colour = Math.min(Math.max(bpRp, -0.4), 4.5);
  const temperature = 4_600 * (1 / (0.92 * colour + 1.7) + 1 / (0.92 * colour + 0.62));
  return Math.min(Math.max(temperature, 2_500), 12_000);
}

function star(
  id: string,
  name: string,
  sourceId: string,
  raDegrees: number,
  decDegrees: number,
  parallaxMas: number,
  parallaxErrorMas: number,
  apparentMagnitudeG: number,
  bpRp: number,
  temperatureKelvin?: number,
  aliases: readonly string[] = [],
): StellarObject {
  return {
    id: `gaia-${id}`,
    sourceId,
    designation: `Gaia DR3 ${sourceId}`,
    name,
    aliases,
    raDegrees,
    decDegrees,
    parallaxMas,
    parallaxErrorMas,
    apparentMagnitudeG,
    bpRp,
    temperatureKelvin,
    summary: "A nearby stellar source positioned from Gaia DR3 astrometry.",
  };
}

function brownDwarf(
  id: string,
  name: string,
  sourceId: string,
  spectralType: string,
  massSolar: number,
  apparentMagnitudeV: number,
): StellarObject {
  const appearance = getCataloguedStellarAppearance(
    { nodeId: id, spectralType, massSolar, apparentMagnitude: apparentMagnitudeV },
    "brown-dwarf",
  );
  return {
    bodyKind: "brown-dwarf",
    id,
    sourceId,
    designation: `MSC 22034-5647 · ${spectralType}`,
    name,
    aliases: [name.replace("Epsilon", "eps")],
    raDegrees: 331.043833,
    decDegrees: -56.782694,
    parallaxMas: 270.65,
    parallaxErrorMas: 0,
    apparentMagnitudeG: appearance.apparentMagnitude,
    bpRp: appearance.bpRp,
    temperatureKelvin: appearance.temperatureKelvin,
    radiusSolar: appearance.radiusSolar,
    radiusBasis: "Modelled brown-dwarf radius; resolved MSC component mass and spectral class.",
    catalogLabel: "Multiple Star Catalog",
    catalogUrl: MULTIPLE_STAR_CATALOG_SOURCE_URL,
    astrometryBasis: "Epsilon Indi B subsystem anchor from MSC/Gaia DR3.",
    photometryBasis: `MSC ${spectralType} spectral class with a modelled colour temperature.`,
    magnitudeLabel: "Johnson V",
    colorIndexLabel: "Modelled BP−RP",
    summary: `The ${spectralType} brown-dwarf component of the Epsilon Indi B subsystem.`,
  };
}
