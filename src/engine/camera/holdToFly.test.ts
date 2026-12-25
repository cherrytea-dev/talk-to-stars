import { describe, expect, it } from "vitest";

import {
  getHoldToFlyProgress,
  HOLD_TO_FLY_DELAY_SECONDS,
  HOLD_TO_FLY_FILL_SECONDS,
} from "./holdToFly";

describe("hold-to-fly timing", () => {
  it("waits briefly before revealing progress", () => {
    expect(getHoldToFlyProgress(0)).toBe(0);
    expect(getHoldToFlyProgress(HOLD_TO_FLY_DELAY_SECONDS)).toBe(0);
  });

  it("fills over wall-clock time and clamps at completion", () => {
    expect(
      getHoldToFlyProgress(HOLD_TO_FLY_DELAY_SECONDS + HOLD_TO_FLY_FILL_SECONDS / 2),
    ).toBeCloseTo(0.5, 12);
    expect(getHoldToFlyProgress(HOLD_TO_FLY_DELAY_SECONDS + HOLD_TO_FLY_FILL_SECONDS)).toBe(1);
    expect(getHoldToFlyProgress(Number.POSITIVE_INFINITY)).toBe(0);
  });
});
