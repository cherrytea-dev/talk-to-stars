import { describe, expect, it } from "vitest";

import {
  HOLD_PROGRESS_MIN_RADIUS_PIXELS,
  HOLD_PROGRESS_OUTER_RADIUS,
  resolveHoldProgressScale,
} from "./holdProgressVisual";

describe("hold progress visual policy", () => {
  it("uses a screen-space minimum for distant targets", () => {
    expect(resolveHoldProgressScale(0.25, 2)).toBe(2);
    expect(resolveHoldProgressScale(3, 2)).toBe(3);
  });

  it("keeps the distant-target loader visibly larger than 70 pixels", () => {
    expect(HOLD_PROGRESS_MIN_RADIUS_PIXELS * HOLD_PROGRESS_OUTER_RADIUS * 2).toBeGreaterThan(70);
  });
});
