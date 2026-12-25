import fs from "node:fs";

const GREEK = {
  Alp: "α",
  Bet: "β",
  Gam: "γ",
  Del: "δ",
  Eps: "ε",
  Zet: "ζ",
  Eta: "η",
  The: "θ",
  Iot: "ι",
  Kap: "κ",
  Lam: "λ",
  Mu: "μ",
  Nu: "ν",
  Xi: "ξ",
  Omi: "ο",
  Pi: "π",
  Rho: "ρ",
  Sig: "σ",
  Tau: "τ",
  Ups: "υ",
  Phi: "φ",
  Chi: "χ",
  Psi: "ψ",
  Ome: "ω",
};
const SUPERSCRIPT = { 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };

const [hip2Path, gaiaPath, hipMainPath, brightNamesPath, iauNamesPath, overridesPath, outputPath] =
  process.argv.slice(2);
if (
  ![
    hip2Path,
    gaiaPath,
    hipMainPath,
    brightNamesPath,
    iauNamesPath,
    overridesPath,
    outputPath,
  ].every(Boolean)
) {
  throw new Error(
    "Usage: node scripts/build-constellation-gaia-stars.mjs <hip2.json> <gaia.json> <hip-main.json> <bright-names.json> <iau-names.json> <distance-overrides.json> <output.ts>",
  );
}

const hip2 = JSON.parse(fs.readFileSync(hip2Path, "utf8"));
const gaiaByHip = byHip(JSON.parse(fs.readFileSync(gaiaPath, "utf8")));
const hipMainByHip = byHip(JSON.parse(fs.readFileSync(hipMainPath, "utf8")));
const brightNameByHip = byHip(JSON.parse(fs.readFileSync(brightNamesPath, "utf8")));
const iauNamesByHip = groupByHip(JSON.parse(fs.readFileSync(iauNamesPath, "utf8")));
const overrideByHip = byHip(JSON.parse(fs.readFileSync(overridesPath, "utf8")));

const records = hip2.map((hip) => buildRecord(hip)).sort((left, right) => left.hip - right.hip);
const source = `// Generated from exact Stellarium HIP endpoints, Gaia DR3 best-neighbour, Hipparcos,
// Bright Star Catalogue nomenclature and the IAU WGSN Catalog of Star Names.
import type { StellarObject } from "../stellar/stellarCatalog";

export type ConstellationDistanceSource =
  | "gaia-dr3-parallax"
  | "gaia-edr3-photogeometric-distance"
  | "hipparcos-new-reduction"
  | "reviewed-distance-override";

export interface ConstellationFigureStarRecord {
  hip: number;
  distanceSource: ConstellationDistanceSource;
  parallaxSignalToNoise: number | null;
  gaiaRuwe: number | null;
  star: StellarObject;
}

export const CONSTELLATION_FIGURE_STAR_RECORDS: readonly ConstellationFigureStarRecord[] = ${JSON.stringify(records, null, 2)};

export const CONSTELLATION_FIGURE_STELLAR_OBJECTS = CONSTELLATION_FIGURE_STAR_RECORDS.map(
  (record) => record.star,
);

export const CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID = new Map(
  CONSTELLATION_FIGURE_STELLAR_OBJECTS.map((star) => [star.id, star]),
);

export const CONSTELLATION_FIGURE_STAR_RECORDS_BY_ID = new Map(
  CONSTELLATION_FIGURE_STAR_RECORDS.map((record) => [record.star.id, record]),
);
`;
fs.writeFileSync(outputPath, source);

function buildRecord(hip) {
  const gaia = gaiaByHip.get(hip.hip);
  const main = hipMainByHip.get(hip.hip);
  const bright = brightNameByHip.get(hip.hip);
  const iauNames = iauNamesByHip.get(hip.hip) ?? [];
  const override = overrideByHip.get(hip.hip);
  if (!main || !bright) throw new Error(`Missing identity data for HIP ${hip.hip}.`);

  const names = buildNames(hip.hip, bright, iauNames, gaia?.sourceId);
  const gaiaSnr = signalToNoise(gaia?.parallax, gaia?.parallax_error);
  const hipSnr = signalToNoise(hip.parallaxMas, hip.parallaxErrorMas);
  let distanceSource;
  let astrometry;
  if (override) {
    distanceSource = "reviewed-distance-override";
    astrometry = {
      raDegrees: gaia?.ra ?? hip.raDegrees,
      decDegrees: gaia?.dec ?? hip.decDegrees,
      parallaxMas: gaia?.parallax ?? hip.parallaxMas,
      parallaxErrorMas: gaia?.parallax_error ?? hip.parallaxErrorMas,
      distanceParsecs: override.distanceParsecs,
      distanceLowParsecs: override.distanceLowParsecs,
      distanceHighParsecs: override.distanceHighParsecs,
      catalogLabel: override.label,
      catalogUrl: override.url,
      astrometryBasis: override.basis,
    };
  } else if (gaiaSnr !== null && gaiaSnr >= 5) {
    distanceSource = "gaia-dr3-parallax";
    astrometry = {
      raDegrees: gaia.ra,
      decDegrees: gaia.dec,
      parallaxMas: gaia.parallax,
      parallaxErrorMas: gaia.parallax_error,
      catalogLabel: "Gaia DR3 · official Hipparcos2 best-neighbour",
      catalogUrl: "https://gea.esac.esa.int/archive/",
      astrometryBasis: `Gaia DR3 parallax with S/N ${gaiaSnr.toFixed(1)}; official Hipparcos2 best-neighbour crossmatch.`,
    };
  } else if (gaia?.distancePhotogeometricParsecs) {
    distanceSource = "gaia-edr3-photogeometric-distance";
    astrometry = {
      raDegrees: gaia.ra,
      decDegrees: gaia.dec,
      parallaxMas: gaia.parallax ?? hip.parallaxMas,
      parallaxErrorMas: gaia.parallax_error ?? hip.parallaxErrorMas,
      distanceParsecs: gaia.distancePhotogeometricParsecs,
      distanceLowParsecs: gaia.distancePhotogeometricLowParsecs,
      distanceHighParsecs: gaia.distancePhotogeometricHighParsecs,
      catalogLabel: "Bailer-Jones et al. 2021 · Gaia EDR3 photogeometric distance",
      catalogUrl: "https://doi.org/10.3847/1538-3881/abd806",
      astrometryBasis:
        "Gaia parallax is too weak for direct inversion; the rendered radius uses the published EDR3 photogeometric distance posterior.",
    };
  } else if (hipSnr !== null && hipSnr >= 5) {
    distanceSource = "hipparcos-new-reduction";
    astrometry = {
      raDegrees: hip.raDegrees,
      decDegrees: hip.decDegrees,
      parallaxMas: hip.parallaxMas,
      parallaxErrorMas: hip.parallaxErrorMas,
      catalogLabel: "Hipparcos New Reduction (I/311)",
      catalogUrl: "https://vizier.cfa.harvard.edu/viz-bin/VizieR?-source=I/311",
      astrometryBasis: `Hipparcos New Reduction parallax with S/N ${hipSnr.toFixed(1)}; no usable Gaia distance.`,
    };
  } else {
    throw new Error(`HIP ${hip.hip} has no quality-controlled distance or reviewed override.`);
  }

  const useGaiaPhotometry = Number.isFinite(gaia?.phot_g_mean_mag);
  const star = {
    id: `hip-${hip.hip}`,
    sourceId: gaia?.sourceId ?? `HIP-${hip.hip}`,
    designation: names.designation,
    name: names.name,
    aliases: names.aliases,
    ...astrometry,
    apparentMagnitudeG: useGaiaPhotometry ? gaia.phot_g_mean_mag : hip.magnitudeHp,
    bpRp: useGaiaPhotometry && Number.isFinite(gaia.bp_rp) ? gaia.bp_rp : hip.colorBv,
    ...(Number.isFinite(gaia?.teff_gspphot) ? { temperatureKelvin: gaia.teff_gspphot } : {}),
    photometryBasis: useGaiaPhotometry
      ? "Gaia DR3 G and BP−RP photometry."
      : "Hipparcos Hp magnitude and B−V colour.",
    summary:
      "A measured star or stellar system used as a western constellation line-figure vertex.",
  };
  return {
    hip: hip.hip,
    distanceSource,
    parallaxSignalToNoise: distanceSource.startsWith("gaia") ? gaiaSnr : hipSnr,
    gaiaRuwe: gaia?.ruwe ?? null,
    star,
  };
}

function buildNames(hip, bright, iauNames, gaiaSourceId) {
  const parsed = parseBrightStarName(bright.brightStarName);
  const properNames = [...new Set(iauNames.map((entry) => entry.name).filter(Boolean))];
  const bayer = iauNames.find((entry) => entry.bayerId)?.bayerId ?? parsed.bayer;
  const flamsteed = parsed.flamsteed;
  const name = properNames[0] ?? bayer ?? flamsteed ?? `HD ${bright.hd}`;
  const identifiers = [
    ...properNames.slice(1),
    bayer,
    flamsteed,
    `HD ${bright.hd}`,
    bright.hr ? `HR ${bright.hr}` : null,
    bright.sao ? `SAO ${bright.sao}` : null,
    `HIP ${hip}`,
    gaiaSourceId ? `Gaia DR3 ${gaiaSourceId}` : null,
  ].filter(Boolean);
  const aliases = [...new Set(identifiers.filter((value) => value !== name))];
  return { name, aliases, designation: [name, ...aliases].join(" · ") };
}

function parseBrightStarName(rawName) {
  if (!rawName) return { bayer: null, flamsteed: null };
  const compact = rawName.replaceAll(" ", "");
  const match = compact.match(
    /^(\d+)?(Alp|Bet|Gam|Del|Eps|Zet|Eta|The|Iot|Kap|Lam|Mu|Nu|Xi|Omi|Pi|Rho|Sig|Tau|Ups|Phi|Chi|Psi|Ome)?(\d)?([A-Z][A-Za-z]{2})$/,
  );
  if (!match) return { bayer: null, flamsteed: null };
  const [, flamsteedNumber, greekCode, component, constellation] = match;
  const greek = greekCode ? GREEK[greekCode] : null;
  const suffix = component ? SUPERSCRIPT[component] : "";
  return {
    bayer: greek ? `${greek}${suffix} ${constellation}` : null,
    flamsteed: flamsteedNumber ? `${flamsteedNumber} ${constellation}` : null,
  };
}

function signalToNoise(parallax, error) {
  return Number.isFinite(parallax) && parallax > 0 && Number.isFinite(error) && error > 0
    ? parallax / error
    : null;
}

function byHip(records) {
  return new Map(records.map((record) => [record.hip, record]));
}

function groupByHip(records) {
  const grouped = new Map();
  for (const record of records)
    grouped.set(record.hip, [...(grouped.get(record.hip) ?? []), record]);
  return grouped;
}
