import { GALACTIC_LANDMARKS_BY_ID } from "../../features/cosmos/galacticLandmarks";
import { getSchwarzschildScales, traceSchwarzschildRay } from "./schwarzschildPhysics";
export {
  getSchwarzschildScales as getBlackHolePhysicalModel,
  schwarzschildImpactParameter as blackHoleImpactParameter,
  stepSchwarzschildGeodesic as stepBlackHoleGeodesic,
} from "./schwarzschildPhysics";

export interface BlackHoleSettings {
  flow: "thick" | "thin";
  exposure: number;
  animate: boolean;
  timeScale: number;
  lensing: boolean;
  background: boolean;
}
export const DEFAULT_BLACK_HOLE_SETTINGS: BlackHoleSettings = {
  flow: "thin",
  exposure: 1.05,
  animate: true,
  timeScale: 60,
  lensing: true,
  background: true,
};

// Approved f907e90 thin-disk study, with the requested initial viewing angle.
export const BLACK_HOLE_REFERENCE_INCLINATION_DEGREES = 85;

export const SGR_A_BLACK_HOLE_MODEL = getSchwarzschildScales(
  GALACTIC_LANDMARKS_BY_ID.get("sagittarius-a-star")!.massSolar!,
);

export const BLACK_HOLE_SHADOW_RADIUS_RS = (3 * Math.sqrt(3)) / 2;
export const BLACK_HOLE_PHOTON_SPHERE_RS = 1.5;
export const BLACK_HOLE_ISCO_RS = 3;

export const BLACK_HOLE_SOURCES = [
  {
    label: "EHT · Sgr A* shadow measurement",
    url: "https://eventhorizontelescope.org/publications/first-sagittarius-event-horizon-telescope-results-i-shadow-supermassive-black-hole",
  },
  {
    label: "EHT · Accretion models and their limits",
    url: "https://eventhorizontelescope.org/publications/first-sagittarius-event-horizon-telescope-results-iv-variability-morphology-and-0",
  },
  {
    label: "Riazuelo · Schwarzschild ray tracing",
    url: "https://arxiv.org/abs/1511.06025",
  },
] as const;

export function traceBlackHoleRay(impactRs: number, observerRs = 100) {
  const ray = traceSchwarzschildRay(impactRs, observerRs);
  return { ...ray, outcome: ray.outcome === "intercepted" ? ("captured" as const) : ray.outcome };
}
