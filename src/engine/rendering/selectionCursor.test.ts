import { describe, expect, it } from "vitest";

import {
  getSelectionCursorRadius,
  getSelectionCursorVisualState,
  getSelectionCursorInnerRadius,
} from "./selectionCursor";

describe("selection cursor visual guard", () => {
  it("keeps large cursors thin in screen space without thickening small target rings", () => {
    for (const radius of [20, 100, 300, 800]) {
      expect((1 - getSelectionCursorInnerRadius(radius)) * radius).toBeCloseTo(1.2);
    }
    expect(getSelectionCursorInnerRadius(5)).toBe(0.92);
  });
  it("uses the screen-space interaction radius instead of a fixed world-space floor", () => {
    expect(getSelectionCursorRadius(0.006, 0.008)).toBeCloseTo(0.0081, 12);
    expect(getSelectionCursorRadius(0.0002, 0.001)).toBe(0.001);
    expect(getSelectionCursorRadius(1e-12, 1e-12)).toBe(1e-8);
  });

  it("continuously changes size and opacity independently of simulation state", () => {
    const start = getSelectionCursorVisualState(0);
    const expanded = getSelectionCursorVisualState(650);
    const contracted = getSelectionCursorVisualState(1_950);

    expect(expanded.scale).toBeGreaterThan(start.scale);
    expect(contracted.scale).toBeLessThan(start.scale);
    expect(expanded.scale - contracted.scale).toBeGreaterThan(0.2);
    expect(expanded.opacity).toBeGreaterThan(contracted.opacity);
  });

  it("keeps the pulse readable without swallowing the selected body", () => {
    const samples = Array.from({ length: 32 }, (_, index) =>
      getSelectionCursorVisualState(index * 100),
    );
    expect(Math.min(...samples.map((sample) => sample.scale))).toBeGreaterThanOrEqual(0.87);
    expect(Math.max(...samples.map((sample) => sample.scale))).toBeLessThanOrEqual(1.13);
    expect(Math.min(...samples.map((sample) => sample.opacity))).toBeGreaterThanOrEqual(0.63);
    expect(Math.max(...samples.map((sample) => sample.opacity))).toBeLessThanOrEqual(0.87);
  });
});
