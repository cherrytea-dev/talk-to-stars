import { Quaternion, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";

import {
  MAX_CAMERA_REFOCUS_DURATION_SECONDS,
  MIN_CAMERA_REFOCUS_DURATION_SECONDS,
  cameraRefocusDuration,
  easeInOutCubic,
  interpolateCameraRefocus,
} from "./cameraRefocus";

describe("camera refocus", () => {
  it("scales duration with angular distance and remains comfortably below two seconds", () => {
    const shortTurn = cameraRefocusDuration(Math.PI / 12);
    const quarterTurn = cameraRefocusDuration(Math.PI / 2);
    const reverseTurn = cameraRefocusDuration(Math.PI);

    expect(shortTurn).toBeGreaterThanOrEqual(MIN_CAMERA_REFOCUS_DURATION_SECONDS);
    expect(shortTurn).toBeLessThan(quarterTurn);
    expect(quarterTurn).toBeLessThan(reverseTurn);
    expect(reverseTurn).toBe(MAX_CAMERA_REFOCUS_DURATION_SECONDS);
    expect(reverseTurn).toBeLessThan(2);
  });

  it("starts and finishes gently while staying responsive through the midpoint", () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.25)).toBeLessThan(0.25);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(0.75)).toBeGreaterThan(0.75);
    expect(easeInOutCubic(1)).toBe(1);
  });

  it("slerps along the shortest quaternion arc", () => {
    const axis = new Vector3(0, 1, 0);
    const from = new Quaternion();
    const to = new Quaternion().setFromAxisAngle(axis, Math.PI / 2);
    const halfway = interpolateCameraRefocus(new Quaternion(), from, to, 0.5);

    expect(from.angleTo(halfway)).toBeCloseTo(Math.PI / 4, 10);
    expect(halfway.angleTo(to)).toBeCloseTo(Math.PI / 4, 10);
    expect(halfway.length()).toBeCloseTo(1, 10);
  });
});
