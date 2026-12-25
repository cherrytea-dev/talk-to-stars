import { describe, expect, it } from "vitest";

import {
  getObservableUniverseFlightTelemetry,
  getObservableUniverseJourneyProgress,
  getObservableUniverseSurveyContextWeight,
  getObservableUniverseTransition,
  getObservableUniverseWheelTravelScale,
  L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC,
  L10_DESI_PILOT_MAXIMUM_LOOKBACK_GYR,
  L10_DESI_PILOT_MAXIMUM_REDSHIFT,
  L11_BONUS_ENTRY_DISTANCE_MPC,
  L11_LAST_SCATTERING_DISTANCE_MPC,
  L11_LAST_SCATTERING_LOOKBACK_GYR,
  L11_REIONIZATION_MIDPOINT_DISTANCE_MPC,
  OBSERVABLE_UNIVERSE_BLEND_END_MPC,
  OBSERVABLE_UNIVERSE_BLEND_START_MPC,
  OBSERVABLE_UNIVERSE_BOUNDARY_WHEEL_TRAVEL_SCALE,
  OBSERVABLE_UNIVERSE_FINAL_APPROACH_DISTANCE_MPC,
  OBSERVABLE_UNIVERSE_ENTER_PROGRESS,
  OBSERVABLE_UNIVERSE_EXIT_PROGRESS,
  OBSERVABLE_UNIVERSE_PRELOAD_DISTANCE_MPC,
  OBSERVABLE_UNIVERSE_WHEEL_TRAVEL_SCALE,
  shouldPreloadObservableUniverse,
  updateObservableUniverseLevel,
} from "./observableUniverseTransition";

describe("L10↔L11 flight transition", () => {
  it("anchors the route to DESI, reionization and the visible last-scattering sphere", () => {
    expect(L10_DESI_PILOT_MAXIMUM_REDSHIFT).toBe(3.5);
    expect(L10_DESI_PILOT_MAXIMUM_LOOKBACK_GYR).toBeGreaterThan(11);
    expect(L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC).toBeLessThan(
      L11_REIONIZATION_MIDPOINT_DISTANCE_MPC,
    );
    expect(L11_REIONIZATION_MIDPOINT_DISTANCE_MPC).toBeLessThan(L11_LAST_SCATTERING_DISTANCE_MPC);
    expect(L11_BONUS_ENTRY_DISTANCE_MPC).toBe(L11_LAST_SCATTERING_DISTANCE_MPC);
    expect(L11_LAST_SCATTERING_LOOKBACK_GYR).toBeGreaterThan(L10_DESI_PILOT_MAXIMUM_LOOKBACK_GYR);
  });

  it("reveals early matter from the DESI boundary, well before the bonus exit", () => {
    expect(OBSERVABLE_UNIVERSE_BLEND_START_MPC).toBe(L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC);
    expect(OBSERVABLE_UNIVERSE_BLEND_END_MPC).toBe(L11_REIONIZATION_MIDPOINT_DISTANCE_MPC);
    expect(OBSERVABLE_UNIVERSE_BLEND_END_MPC).toBeLessThan(L11_BONUS_ENTRY_DISTANCE_MPC);
    expect(
      getObservableUniverseTransition(L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC * 0.99).progress,
    ).toBe(0);
    expect(getObservableUniverseTransition(OBSERVABLE_UNIVERSE_BLEND_START_MPC)).toMatchObject({
      from: "cosmological-survey",
      to: "observable-universe",
      progress: 0,
    });
    expect(getObservableUniverseTransition(OBSERVABLE_UNIVERSE_BLEND_END_MPC)).toMatchObject({
      fromWeight: 0,
      toWeight: 1,
      progress: 1,
    });
    const midpoint = (OBSERVABLE_UNIVERSE_BLEND_START_MPC + OBSERVABLE_UNIVERSE_BLEND_END_MPC) / 2;
    expect(getObservableUniverseTransition(midpoint).progress).toBeCloseTo(0.5, 10);
    expect(getObservableUniverseTransition(Number.NaN).progress).toBe(0);
    expect(OBSERVABLE_UNIVERSE_BLEND_END_MPC / L11_BONUS_ENTRY_DISTANCE_MPC).toBeLessThan(0.75);
  });

  it("keeps the L10 matter field visible through L11 and restores it on return", () => {
    expect(getObservableUniverseSurveyContextWeight(0)).toBe(1);
    let previous = 1;
    for (let step = 0; step <= 100; step += 1) {
      const weight = getObservableUniverseSurveyContextWeight(step / 100);
      expect(weight).toBeGreaterThanOrEqual(0.55);
      expect(weight).toBeLessThanOrEqual(previous);
      previous = weight;
    }
    expect(getObservableUniverseSurveyContextWeight(1)).toBeCloseTo(0.55);
    expect(getObservableUniverseSurveyContextWeight(Number.NaN)).toBe(1);
  });

  it("turns outward travel into monotonic epoch and horizon progress", () => {
    const distances = [
      L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC,
      L11_REIONIZATION_MIDPOINT_DISTANCE_MPC,
      L11_LAST_SCATTERING_DISTANCE_MPC,
    ];
    const telemetry = distances.map(getObservableUniverseFlightTelemetry);
    expect(telemetry.map(({ phase }) => phase)).toEqual([
      "evolving-structure",
      "reionization-and-dark-ages",
      "last-scattering",
    ]);
    expect(telemetry[0].redshift).toBeCloseTo(3.5, 5);
    expect(telemetry[2].redshift).toBeCloseTo(1089.92, 1);
    expect(getObservableUniverseJourneyProgress(L11_BONUS_ENTRY_DISTANCE_MPC)).toBe(1);
    for (let index = 1; index < telemetry.length; index += 1) {
      expect(telemetry[index].redshift).toBeGreaterThan(telemetry[index - 1].redshift);
      expect(telemetry[index].lookbackTimeGyr).toBeGreaterThan(
        telemetry[index - 1].lookbackTimeGyr,
      );
    }
    expect(getObservableUniverseJourneyProgress(0)).toBe(0);
    expect(getObservableUniverseJourneyProgress(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("preloads before the boundary and preserves semantic hysteresis", () => {
    expect(OBSERVABLE_UNIVERSE_PRELOAD_DISTANCE_MPC).toBeLessThan(
      OBSERVABLE_UNIVERSE_BLEND_START_MPC,
    );
    expect(shouldPreloadObservableUniverse(OBSERVABLE_UNIVERSE_PRELOAD_DISTANCE_MPC - 1)).toBe(
      false,
    );
    expect(shouldPreloadObservableUniverse(OBSERVABLE_UNIVERSE_PRELOAD_DISTANCE_MPC)).toBe(true);
    expect(OBSERVABLE_UNIVERSE_ENTER_PROGRESS).toBeGreaterThan(OBSERVABLE_UNIVERSE_EXIT_PROGRESS);
    expect(
      updateObservableUniverseLevel(
        "cosmological-survey",
        L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC * 1.06,
      ),
    ).toBe("cosmological-survey");
    expect(
      updateObservableUniverseLevel("cosmological-survey", OBSERVABLE_UNIVERSE_BLEND_END_MPC),
    ).toBe("observable-universe");
    expect(
      updateObservableUniverseLevel("observable-universe", OBSERVABLE_UNIVERSE_BLEND_START_MPC),
    ).toBe("cosmological-survey");
    expect(
      updateObservableUniverseLevel("cosmological-survey", L11_LAST_SCATTERING_DISTANCE_MPC * 0.93),
    ).toBe("observable-universe");
    expect(
      updateObservableUniverseLevel(
        "observable-universe",
        (OBSERVABLE_UNIVERSE_BLEND_START_MPC + OBSERVABLE_UNIVERSE_BLEND_END_MPC) / 2,
      ),
    ).toBe("cosmological-survey");
    const hysteresisDistance =
      OBSERVABLE_UNIVERSE_BLEND_START_MPC +
      (OBSERVABLE_UNIVERSE_BLEND_END_MPC - OBSERVABLE_UNIVERSE_BLEND_START_MPC) * 0.58;
    for (const level of ["cosmological-survey", "observable-universe"] as const) {
      expect(updateObservableUniverseLevel(level, hysteresisDistance)).toBe(level);
    }
  });

  it("progressively slows wheel travel through the visible L11 boundary", () => {
    expect(
      getObservableUniverseWheelTravelScale(OBSERVABLE_UNIVERSE_PRELOAD_DISTANCE_MPC - 1),
    ).toBe(1);
    expect(getObservableUniverseWheelTravelScale(OBSERVABLE_UNIVERSE_PRELOAD_DISTANCE_MPC)).toBe(
      OBSERVABLE_UNIVERSE_WHEEL_TRAVEL_SCALE,
    );
    const approachDistances = [
      OBSERVABLE_UNIVERSE_PRELOAD_DISTANCE_MPC,
      OBSERVABLE_UNIVERSE_BLEND_START_MPC,
      OBSERVABLE_UNIVERSE_BLEND_END_MPC,
      OBSERVABLE_UNIVERSE_FINAL_APPROACH_DISTANCE_MPC,
      L11_BONUS_ENTRY_DISTANCE_MPC * 0.99,
      L11_BONUS_ENTRY_DISTANCE_MPC,
    ];
    const scales = approachDistances.map(getObservableUniverseWheelTravelScale);
    for (let index = 1; index < scales.length; index += 1) {
      expect(scales[index]).toBeLessThan(scales[index - 1]);
    }
    expect(scales.at(-1)).toBe(OBSERVABLE_UNIVERSE_BOUNDARY_WHEEL_TRAVEL_SCALE);
    expect(getObservableUniverseWheelTravelScale(L11_BONUS_ENTRY_DISTANCE_MPC + 1)).toBe(
      OBSERVABLE_UNIVERSE_BOUNDARY_WHEEL_TRAVEL_SCALE,
    );
    expect(OBSERVABLE_UNIVERSE_BOUNDARY_WHEEL_TRAVEL_SCALE).toBe(0.005);
    const beforeFinal = getObservableUniverseWheelTravelScale(
      OBSERVABLE_UNIVERSE_FINAL_APPROACH_DISTANCE_MPC,
    );
    expect(beforeFinal).toBeGreaterThanOrEqual(0.05);
    expect(
      getObservableUniverseWheelTravelScale(L11_BONUS_ENTRY_DISTANCE_MPC * 0.999),
    ).toBeLessThan(beforeFinal / 8);
  });
});
