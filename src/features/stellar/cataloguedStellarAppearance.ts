import type { SystemBodyKind } from "../celestial/celestialSystemTopology";
import type { ExoplanetMultipleComponentProperties } from "./exoplanetMultipleTopologyCatalog";

export interface CataloguedStellarAppearance {
  apparentMagnitude: number;
  magnitudeBand: "Gaia G" | "Johnson V" | "illustrative";
  bpRp: number;
  temperatureKelvin?: number;
  radiusSolar: number;
  basis: "spectral-type" | "mass" | "neutral";
}

const SPECTRAL_TEMPERATURE_RANGES: Readonly<Record<string, readonly [number, number]>> = {
  O: [40_000, 30_000],
  B: [30_000, 10_000],
  A: [10_000, 7_500],
  F: [7_500, 6_000],
  G: [6_000, 5_200],
  K: [5_200, 3_800],
  M: [3_800, 2_400],
  L: [2_400, 1_300],
  T: [1_300, 600],
  Y: [600, 300],
};

const TEMPERATURE_COLOUR_POINTS: readonly (readonly [number, number])[] = [
  [40_000, -0.35],
  [10_000, 0],
  [7_500, 0.35],
  [6_000, 0.7],
  [5_200, 1],
  [4_000, 1.6],
  [3_200, 2.6],
  [2_400, 3.8],
  [600, 4.5],
];

/**
 * Converts MSC component evidence into display photometry. Spectral classes
 * take precedence; component mass is only a main-sequence approximation.
 */
export function getCataloguedStellarAppearance(
  properties: ExoplanetMultipleComponentProperties | undefined,
  bodyKind: SystemBodyKind,
): CataloguedStellarAppearance {
  const spectralTemperature = temperatureFromSpectralType(properties?.spectralType);
  const massTemperature = temperatureFromMass(properties?.massSolar, bodyKind);
  const temperatureKelvin = spectralTemperature ?? massTemperature ?? undefined;
  const basis = spectralTemperature ? "spectral-type" : massTemperature ? "mass" : "neutral";
  const massSolar = properties?.massSolar;
  const radiusSolar =
    bodyKind === "brown-dwarf"
      ? 0.1
      : massSolar && massSolar > 0
        ? Math.min(8, Math.max(0.08, massSolar ** 0.8))
        : 1;
  return {
    apparentMagnitude: properties?.apparentMagnitude ?? 12,
    magnitudeBand: properties?.magnitudeBand ?? "illustrative",
    bpRp: temperatureKelvin ? bpRpFromTemperature(temperatureKelvin) : 1,
    temperatureKelvin,
    radiusSolar,
    basis,
  };
}

function temperatureFromSpectralType(value: string | undefined) {
  const match = /(?:^|[^A-Z])([OBAFGKMLTY])\s*([0-9](?:\.[0-9])?)?/i.exec(value ?? "");
  if (!match) return null;
  const range = SPECTRAL_TEMPERATURE_RANGES[match[1].toUpperCase()];
  if (!range) return null;
  const subtype = Math.min(9.9, Math.max(0, Number(match[2] ?? 5)));
  return range[0] + (range[1] - range[0]) * (subtype / 10);
}

function temperatureFromMass(massSolar: number | undefined, bodyKind: SystemBodyKind) {
  if (!massSolar || massSolar <= 0) return null;
  if (bodyKind === "brown-dwarf" || massSolar < 0.08) return 1_300;
  return Math.min(20_000, Math.max(2_400, 5_772 * massSolar ** 0.475));
}

function bpRpFromTemperature(temperatureKelvin: number) {
  for (let index = 0; index < TEMPERATURE_COLOUR_POINTS.length - 1; index += 1) {
    const hot = TEMPERATURE_COLOUR_POINTS[index];
    const cool = TEMPERATURE_COLOUR_POINTS[index + 1];
    if (temperatureKelvin > hot[0]) return hot[1];
    if (temperatureKelvin < cool[0]) continue;
    const amount = (hot[0] - temperatureKelvin) / (hot[0] - cool[0]);
    return hot[1] + (cool[1] - hot[1]) * amount;
  }
  return TEMPERATURE_COLOUR_POINTS.at(-1)?.[1] ?? 4.5;
}
