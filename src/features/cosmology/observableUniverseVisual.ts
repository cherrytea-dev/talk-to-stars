import type { ObservableUniverseRadialMode } from "./observableUniverseCoordinates";
import type { ObservableUniverseProvenance } from "./observableUniverseContract";

export type CmbTemperatureField = "observed" | "inpainted";

export interface ObservableUniverseLegendEntry {
  id: "deep-time-volume" | "cmb-temperature" | "cmb-confidence-mask";
  label: string;
  provenance: ObservableUniverseProvenance;
  disclosure: string;
}

export const CMB_FALSE_COLOUR_STOPS = Object.freeze([
  // Keep the common near-zero field dark instead of washing the sky out in white.
  // These are display colours; temperature values and the confidence mask stay unchanged.
  { microkelvin: -500, rgb: [0.035, 0.1, 0.36] as const },
  { microkelvin: -180, rgb: [0.08, 0.3, 0.64] as const },
  { microkelvin: 0, rgb: [0.16, 0.18, 0.22] as const },
  { microkelvin: 180, rgb: [0.7, 0.28, 0.07] as const },
  { microkelvin: 500, rgb: [0.42, 0.035, 0.025] as const },
]);

export const PLANCK_SMICA_BEAM_DISCLOSURE = Object.freeze({
  field: "INT_BEAM",
  multipoles: [0, 4096] as const,
  text: "Planck PR3 SMICA embedded effective intensity beam, multipoles ℓ=0…4096",
});

export function sampleCmbFalseColour(
  temperatureMicrokelvin: number,
): readonly [number, number, number] {
  if (!Number.isFinite(temperatureMicrokelvin)) {
    throw new RangeError("CMB temperature must be finite");
  }
  const stops = CMB_FALSE_COLOUR_STOPS;
  if (temperatureMicrokelvin <= stops[0].microkelvin) return stops[0].rgb;
  const last = stops[stops.length - 1];
  if (temperatureMicrokelvin >= last.microkelvin) return last.rgb;
  for (let index = 1; index < stops.length; index += 1) {
    const upper = stops[index];
    if (temperatureMicrokelvin > upper.microkelvin) continue;
    const lower = stops[index - 1];
    const progress =
      (temperatureMicrokelvin - lower.microkelvin) / (upper.microkelvin - lower.microkelvin);
    return [
      lower.rgb[0] + (upper.rgb[0] - lower.rgb[0]) * progress,
      lower.rgb[1] + (upper.rgb[1] - lower.rgb[1]) * progress,
      lower.rgb[2] + (upper.rgb[2] - lower.rgb[2]) * progress,
    ];
  }
  return last.rgb;
}

export function getObservableUniverseLegend(
  field: CmbTemperatureField,
): readonly ObservableUniverseLegendEntry[] {
  return Object.freeze([
    {
      id: "deep-time-volume",
      label: "Deep-time flight volume",
      provenance: "model-derived",
      disclosure:
        "Illustrative cellular matter field and diffuse early epochs; not observed DESI coverage, catalogued objects or a cosmological simulation",
    },
    {
      id: "cmb-temperature",
      label: field === "observed" ? "Planck SMICA temperature" : "Planck SMICA inpainted display",
      provenance: field === "observed" ? "observed-component-separated" : "derived-inpainted",
      disclosure:
        field === "observed"
          ? "I_STOKES temperature anisotropy; pixels rejected by TMASK are absent"
          : "I_STOKES_INP fills masked regions and is not a direct observation",
    },
    {
      id: "cmb-confidence-mask",
      label: "Temperature confidence mask",
      provenance: "quality-mask",
      disclosure: "TMASK coverage is retained independently from temperature colour",
    },
  ]);
}

export function getObservableUniverseRadialAxisLabel(mode: ObservableUniverseRadialMode) {
  if (mode === "redshift") return "Redshift z";
  if (mode === "lookback-time") return "Lookback time (Gyr)";
  return "Model-derived comoving distance (Mpc)";
}
