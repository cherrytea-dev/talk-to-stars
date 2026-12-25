import { describe, expect, it } from "vitest";

import { L11_LAST_SCATTERING_DISTANCE_MPC } from "../cosmology/observableUniverseTransition";

import {
  getL11BonusDistanceInLocalFrame,
  getL11BonusEntryRadiusMpc,
  getL11BonusReturnPosition,
  L11_BONUS_ENTRY_CAMERA_DISTANCE,
  L11_BONUS_RETURN_DISTANCE,
  L11_BONUS_RETURN_L11_RADIUS_FRACTION,
  L11_BONUS_UNIVERSE_SPHERE_RADIUS,
  L11_BONUS_UNIVERSE_SPHERE_LIFT,
  shouldEnterL11Bonus,
  shouldReturnFromL11Bonus,
} from "./observableUniverseBonusTransition";

describe("L11bonus boundary", () => {
  it("enters only from a complete, working L11 at the visible-sphere boundary", () => {
    const ready = {
      atlasLevel: "observable-universe" as const,
      distanceFromObserverMpc: getL11BonusEntryRadiusMpc(),
      l11RuntimeReady: true,
    };
    expect(shouldEnterL11Bonus(ready)).toBe(true);
    expect(shouldEnterL11Bonus({ ...ready, atlasLevel: "cosmological-survey" })).toBe(false);
    expect(shouldEnterL11Bonus({ ...ready, l11RuntimeReady: false })).toBe(false);
    expect(
      shouldEnterL11Bonus({ ...ready, distanceFromObserverMpc: getL11BonusEntryRadiusMpc() - 1 }),
    ).toBe(false);
    expect(getL11BonusEntryRadiusMpc()).toBe(L11_LAST_SCATTERING_DISTANCE_MPC);
  });

  it("arms the fictional entry pose outside the return threshold", () => {
    expect(L11_BONUS_UNIVERSE_SPHERE_RADIUS / L11_BONUS_ENTRY_CAMERA_DISTANCE).toBeGreaterThan(
      0.28,
    );
    expect(L11_BONUS_RETURN_DISTANCE).toBeLessThan(L11_BONUS_UNIVERSE_SPHERE_RADIUS);
    expect(L11_BONUS_UNIVERSE_SPHERE_LIFT).toBeLessThan(L11_BONUS_RETURN_DISTANCE);
    expect(shouldReturnFromL11Bonus(L11_BONUS_ENTRY_CAMERA_DISTANCE)).toBe(false);
    expect(shouldReturnFromL11Bonus(L11_BONUS_UNIVERSE_SPHERE_RADIUS)).toBe(false);
    expect(shouldReturnFromL11Bonus(L11_BONUS_RETURN_DISTANCE)).toBe(true);
    expect(shouldReturnFromL11Bonus(Number.NaN)).toBe(false);
  });

  it("measures the bonus flight in the local frame at cosmological coordinates", () => {
    const hugeOrigin = 4.474232375e17;
    expect(
      getL11BonusDistanceInLocalFrame(
        [0, 0, L11_BONUS_ENTRY_CAMERA_DISTANCE],
        [0, 0, hugeOrigin],
        [0, 0, hugeOrigin],
      ),
    ).toBe(L11_BONUS_ENTRY_CAMERA_DISTANCE);
  });

  it("restores angled exits safely inside the visible L11 sphere", () => {
    const restored = getL11BonusReturnPosition([80, 60, 0], 100);
    expect(Math.hypot(...restored)).toBeCloseTo(100 * L11_BONUS_RETURN_L11_RADIUS_FRACTION, 10);
    expect(restored[0] / restored[1]).toBeCloseTo(4 / 3, 10);
    expect(getL11BonusReturnPosition([20, 0, 0], 100)).toEqual([20, 0, 0]);
    expect(() => getL11BonusReturnPosition([Number.NaN, 0, 0], 100)).toThrow(/finite/);
  });
});
