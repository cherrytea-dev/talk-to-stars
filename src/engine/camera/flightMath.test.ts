import { describe, expect, it } from "vitest";
import { Euler, Quaternion, Vector3 } from "three/webgpu";

import {
  MAX_PITCH,
  applyLocalFlightRotation,
  applyLocalOrbitRotation,
  applyLocalRollRotation,
  arrivalDistanceForRadius,
  clampPitch,
  computeOrbitOffset,
  dampingAlpha,
  farPlaneForDistance,
  limitTravelAtSphere,
  nearPlaneForTarget,
  relativeFlightRateForSpeed,
  scaleOrbitDistance,
  speedForPreset,
  suggestedSpeedForDistance,
} from "./flightMath";

describe("flight math", () => {
  it("stops a step that crosses the entire body at first contact, while allowing misses and retreat", () => {
    const centre = new Vector3(12, -3, 5);
    const start = centre.clone().add(new Vector3(0.6, 0, 3));
    const inward = new Vector3(0, 0, -1);
    expect(limitTravelAtSphere(start, inward, 10, centre, 1)).toBeCloseTo(2.2, 12);
    expect(limitTravelAtSphere(start, inward, 2, centre, 1)).toBe(2);
    expect(limitTravelAtSphere(start, inward, 10, centre, 0.5)).toBe(10);
    expect(limitTravelAtSphere(start, inward.negate(), 10, centre, 1)).toBe(10);
  });

  it("clamps pitch before the camera singularity", () => {
    expect(clampPitch(Math.PI)).toBe(MAX_PITCH);
    expect(clampPitch(-Math.PI)).toBe(-MAX_PITCH);
  });

  it("rotates free flight around the camera's current up axis near the vertical pole", () => {
    const orientation = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0, "YXZ"));
    const forwardBefore = new Vector3(0, 0, -1).applyQuaternion(orientation);
    const rightBefore = new Vector3(1, 0, 0).applyQuaternion(orientation);

    applyLocalFlightRotation(orientation, 0.25, 0);

    const forwardAfter = new Vector3(0, 0, -1).applyQuaternion(orientation);
    const screenHorizontalTurn = forwardAfter.clone().sub(forwardBefore).dot(rightBefore);

    expect(Math.abs(screenHorizontalTurn)).toBeGreaterThan(0.2);
    expect(orientation.length()).toBeCloseTo(1, 10);
  });

  it("orbits around the target using the camera's current screen axes", () => {
    const orientation = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0, "YXZ"));
    const forwardBefore = new Vector3(0, 0, -1).applyQuaternion(orientation);
    const rightBefore = new Vector3(1, 0, 0).applyQuaternion(orientation);
    const offset = forwardBefore.clone().multiplyScalar(-10);

    applyLocalOrbitRotation(orientation, offset, 0.25, 0);

    const forwardAfter = new Vector3(0, 0, -1).applyQuaternion(orientation);
    const offsetTurn = offset.clone().addScaledVector(forwardBefore, 10).dot(rightBefore);

    expect(Math.abs(offsetTurn)).toBeGreaterThan(2);
    expect(offset.length()).toBeCloseTo(10, 10);
    expect(forwardAfter.dot(offset.clone().normalize())).toBeCloseTo(-1, 10);
  });

  it("rolls around the current view axis without changing the view direction", () => {
    const orientation = new Quaternion().setFromEuler(new Euler(-0.4, 0.7, 0.2, "YXZ"));
    const forwardBefore = new Vector3(0, 0, -1).applyQuaternion(orientation);
    const upBefore = new Vector3(0, 1, 0).applyQuaternion(orientation);

    applyLocalRollRotation(orientation, Math.PI / 2);

    const forwardAfter = new Vector3(0, 0, -1).applyQuaternion(orientation);
    const upAfter = new Vector3(0, 1, 0).applyQuaternion(orientation);
    expect(forwardAfter.distanceTo(forwardBefore)).toBeLessThan(1e-10);
    expect(Math.abs(upAfter.dot(upBefore))).toBeLessThan(1e-10);
    expect(orientation.length()).toBeCloseTo(1, 10);
  });

  it("produces frame-rate independent damping coefficients", () => {
    const oneStep = dampingAlpha(8, 1 / 30);
    const halfStep = dampingAlpha(8, 1 / 60);
    const composed = halfStep + (1 - halfStep) * halfStep;

    expect(composed).toBeCloseTo(oneStep, 10);
  });

  it("scales suggested speed with distance and caps extremes", () => {
    expect(suggestedSpeedForDistance(1)).toBe(0.5);
    expect(suggestedSpeedForDistance(500)).toBe(100);
    expect(suggestedSpeedForDistance(10_000_000)).toBe(2_000_000);
    expect(suggestedSpeedForDistance(100_000_000)).toBe(20_000_000);
  });

  it("computes an orbit offset at the requested distance", () => {
    const offset = computeOrbitOffset(250, Math.PI / 3, Math.PI / 6);

    expect(offset.length()).toBeCloseTo(250, 8);
  });

  it("does not force kilometre-scale orbit distance around tiny bodies", () => {
    expect(computeOrbitOffset(0.000036, 0, 0).length()).toBeCloseTo(0.000036, 12);
  });

  it("maps numeric speed presets logarithmically from slowest to fastest", () => {
    expect(speedForPreset(1)).toBeCloseTo(0.25, 8);
    expect(speedForPreset(9)).toBeCloseTo(50_000_000_000, 1);
    expect(speedForPreset(5)).toBeGreaterThan(speedForPreset(4));
  });

  it("maps speed presets to logarithmic scale-relative flight rates", () => {
    expect(relativeFlightRateForSpeed(speedForPreset(1))).toBeCloseTo(0.02, 8);
    expect(relativeFlightRateForSpeed(speedForPreset(9))).toBeCloseTo(4, 8);
    expect(relativeFlightRateForSpeed(speedForPreset(5))).toBeCloseTo(Math.sqrt(0.02 * 4), 8);
  });

  it("does not impose a hidden interstellar ceiling on orbit dolly", () => {
    const previousCeiling = 100_000_000;
    expect(scaleOrbitDistance(previousCeiling, 600)).toBeGreaterThan(previousCeiling);
    expect(scaleOrbitDistance(1e12, 600)).toBeGreaterThan(1e12);
  });

  it("expands the far plane for galactic camera distances", () => {
    expect(farPlaneForDistance(100)).toBe(2_000_000_000);
    expect(farPlaneForDistance(1e12)).toBe(2.5e12);
  });

  it("approaches Scientific bodies in physical-radius units", () => {
    const kerberosRadius = 6 / 1_000_000;

    expect(arrivalDistanceForRadius(kerberosRadius, true)).toBeCloseTo(0.000036, 12);
    expect(arrivalDistanceForRadius(kerberosRadius, false)).toBe(1.2);
  });

  it("adapts the near plane to tiny Scientific targets", () => {
    const kerberosRadius = 6 / 1_000_000;

    expect(nearPlaneForTarget(kerberosRadius * 6, kerberosRadius, true)).toBeCloseTo(
      kerberosRadius * 0.05,
      12,
    );
    expect(nearPlaneForTarget(1, kerberosRadius, false)).toBe(0.0005);
  });
});
