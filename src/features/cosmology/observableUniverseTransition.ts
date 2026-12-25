import { createAtlasTransition, type AtlasLevel } from "../atlas/atlasLevels";
import { DESI_EDR_EPOVIZ_SOURCE } from "./cosmologicalSurveyContract";
import {
  comovingDistanceMpcToRedshift,
  getParticleHorizonMpc,
  PLANCK_2018_LAST_SCATTERING_EVENT,
  redshiftToComovingDistanceMpc,
  redshiftToLookbackTimeGyr,
} from "./observableUniverseCoordinates";

export type ObservableUniverseFlightPhase =
  | "survey-boundary"
  | "evolving-structure"
  | "reionization-and-dark-ages"
  | "last-scattering"
  | "particle-horizon";

export interface ObservableUniverseFlightTelemetry {
  distanceFromObserverMpc: number;
  redshift: number;
  lookbackTimeGyr: number;
  journeyProgress: number;
  phase: ObservableUniverseFlightPhase;
}

export const L10_DESI_PILOT_MAXIMUM_REDSHIFT = Math.max(
  DESI_EDR_EPOVIZ_SOURCE.selection.QSO.maximumRedshift,
  DESI_EDR_EPOVIZ_SOURCE.selection.ELG.maximumRedshift,
  DESI_EDR_EPOVIZ_SOURCE.selection.LRG.maximumRedshift,
  DESI_EDR_EPOVIZ_SOURCE.selection.BGS.maximumRedshift,
);
export const L10_DESI_PILOT_MAXIMUM_LOOKBACK_GYR = redshiftToLookbackTimeGyr(
  L10_DESI_PILOT_MAXIMUM_REDSHIFT,
);
export const L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC = redshiftToComovingDistanceMpc(
  L10_DESI_PILOT_MAXIMUM_REDSHIFT,
);
export const L11_REIONIZATION_MIDPOINT_DISTANCE_MPC = redshiftToComovingDistanceMpc(7.67);
export const L11_LAST_SCATTERING_LOOKBACK_GYR = redshiftToLookbackTimeGyr(
  PLANCK_2018_LAST_SCATTERING_EVENT.redshift,
);
export const L11_LAST_SCATTERING_DISTANCE_MPC = redshiftToComovingDistanceMpc(
  PLANCK_2018_LAST_SCATTERING_EVENT.redshift,
);
export const L11_PARTICLE_HORIZON_DISTANCE_MPC = getParticleHorizonMpc();
export const L11_BONUS_ENTRY_DISTANCE_MPC = L11_LAST_SCATTERING_DISTANCE_MPC;

// Reveal early epochs from the survey boundary, leaving a full L11 journey
// before last scattering rather than a brief shell immediately before bonus.
export const OBSERVABLE_UNIVERSE_BLEND_START_MPC = L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC;
export const OBSERVABLE_UNIVERSE_BLEND_END_MPC = L11_REIONIZATION_MIDPOINT_DISTANCE_MPC;
export const OBSERVABLE_UNIVERSE_PRELOAD_DISTANCE_MPC = OBSERVABLE_UNIVERSE_BLEND_START_MPC * 0.9;
export const OBSERVABLE_UNIVERSE_WHEEL_TRAVEL_SCALE = 0.4;
export const OBSERVABLE_UNIVERSE_APPROACH_WHEEL_TRAVEL_SCALE = 0.05;
export const OBSERVABLE_UNIVERSE_FINAL_APPROACH_DISTANCE_MPC = L11_BONUS_ENTRY_DISTANCE_MPC * 0.97;
export const OBSERVABLE_UNIVERSE_BOUNDARY_WHEEL_TRAVEL_SCALE = 0.005;
export const OBSERVABLE_UNIVERSE_ENTER_PROGRESS = 0.72;
export const OBSERVABLE_UNIVERSE_EXIT_PROGRESS = 0.58;

/**
 * The camera is a visualization probe moving through one frozen rendering of
 * the observer event's past light cone. Its radial distance selects the epoch;
 * it never becomes a second physical observer or a simultaneous spatial slice.
 */
export function getObservableUniverseTransition(distanceFromObserverMpc: number) {
  return createAtlasTransition(
    "cosmological-survey",
    "observable-universe",
    smootherstep(
      OBSERVABLE_UNIVERSE_BLEND_START_MPC,
      OBSERVABLE_UNIVERSE_BLEND_END_MPC,
      finiteOr(distanceFromObserverMpc, 0),
    ),
  );
}

/** Retain the existing inner matter field as context throughout the L11 journey. */
export function getObservableUniverseSurveyContextWeight(transitionProgress: number) {
  return 1 - smootherstep(0, 1, finiteOr(transitionProgress, 0)) * 0.45;
}

export function getObservableUniverseJourneyProgress(distanceFromObserverMpc: number) {
  return clamp01(
    (finiteOr(distanceFromObserverMpc, 0) - L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC) /
      (L11_BONUS_ENTRY_DISTANCE_MPC - L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC),
  );
}

export function getObservableUniverseWheelTravelScale(distanceFromObserverMpc: number) {
  const distance = finiteOr(distanceFromObserverMpc, 0);
  if (distance < OBSERVABLE_UNIVERSE_PRELOAD_DISTANCE_MPC) return 1;
  const approach = smootherstep(
    OBSERVABLE_UNIVERSE_PRELOAD_DISTANCE_MPC,
    L11_BONUS_ENTRY_DISTANCE_MPC,
    distance,
  );
  const approachScale =
    OBSERVABLE_UNIVERSE_WHEEL_TRAVEL_SCALE * (1 - approach) +
    OBSERVABLE_UNIVERSE_APPROACH_WHEEL_TRAVEL_SCALE * approach;
  const finalApproach = smootherstep(
    OBSERVABLE_UNIVERSE_FINAL_APPROACH_DISTANCE_MPC,
    L11_BONUS_ENTRY_DISTANCE_MPC,
    distance,
  );
  // Keep a positive floor: the final stretch takes deliberate repeated input,
  // but crossing the fictional boundary must remain possible.
  return (
    approachScale * (1 - finalApproach) +
    OBSERVABLE_UNIVERSE_BOUNDARY_WHEEL_TRAVEL_SCALE * finalApproach
  );
}

export function getObservableUniverseFlightTelemetry(
  distanceFromObserverMpc: number,
): ObservableUniverseFlightTelemetry {
  const distance = Math.min(
    Math.max(finiteOr(distanceFromObserverMpc, 0), 0),
    L11_PARTICLE_HORIZON_DISTANCE_MPC * (1 - 1e-9),
  );
  const redshift = comovingDistanceMpcToRedshift(distance);
  return {
    distanceFromObserverMpc: Math.max(finiteOr(distanceFromObserverMpc, 0), 0),
    redshift,
    lookbackTimeGyr: redshiftToLookbackTimeGyr(redshift),
    journeyProgress: getObservableUniverseJourneyProgress(distance),
    phase: getObservableUniverseFlightPhase(distance),
  };
}

export function getObservableUniverseFlightPhase(
  distanceFromObserverMpc: number,
): ObservableUniverseFlightPhase {
  const distance = finiteOr(distanceFromObserverMpc, 0);
  if (distance < L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC) return "survey-boundary";
  if (distance < L11_REIONIZATION_MIDPOINT_DISTANCE_MPC) return "evolving-structure";
  if (distance < L11_LAST_SCATTERING_DISTANCE_MPC) return "reionization-and-dark-ages";
  if (distance <= L11_LAST_SCATTERING_DISTANCE_MPC) return "last-scattering";
  return "particle-horizon";
}

export function shouldPreloadObservableUniverse(distanceFromObserverMpc: number) {
  return finiteOr(distanceFromObserverMpc, 0) >= OBSERVABLE_UNIVERSE_PRELOAD_DISTANCE_MPC;
}

export function updateObservableUniverseLevel(level: AtlasLevel, distanceFromObserverMpc: number) {
  const progress = getObservableUniverseTransition(distanceFromObserverMpc).progress;
  if (level === "cosmological-survey" && progress >= OBSERVABLE_UNIVERSE_ENTER_PROGRESS) {
    return "observable-universe";
  }
  if (level === "observable-universe" && progress <= OBSERVABLE_UNIVERSE_EXIT_PROGRESS) {
    return "cosmological-survey";
  }
  return level;
}

function smootherstep(edge0: number, edge1: number, value: number) {
  if (edge0 === edge1) return value < edge0 ? 0 : 1;
  const normalized = clamp01((finiteOr(value, edge0) - edge0) / (edge1 - edge0));
  return normalized * normalized * normalized * (normalized * (normalized * 6 - 15) + 10);
}

function clamp01(value: number) {
  return Math.min(Math.max(value, 0), 1);
}

function finiteOr(value: number, fallback: number) {
  return Number.isFinite(value) ? value : fallback;
}
