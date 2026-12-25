import { describe, expect, it } from "vitest";

import {
  getMissionReplayRateDaysPerSecond,
  shouldShowScaleIndicators,
} from "./missionReplay";

describe("mission replay", () => {
  it("holds a slow launch reveal before accelerating through days, months and years", () => {
    expect(getMissionReplayRateDaysPerSecond(0)).toBe(0.05);
    expect(getMissionReplayRateDaysPerSecond(2)).toBe(0.05);
    expect(getMissionReplayRateDaysPerSecond(6)).toBe(1);
    expect(getMissionReplayRateDaysPerSecond(11)).toBe(30);
    expect(getMissionReplayRateDaysPerSecond(20)).toBeCloseTo(365.25, 8);
    expect(getMissionReplayRateDaysPerSecond(60)).toBeCloseTo(365.25, 8);

    const samples = Array.from({ length: 201 }, (_, index) =>
      getMissionReplayRateDaysPerSecond(index / 10),
    );
    expect(samples.every((value, index) => index === 0 || value >= samples[index - 1])).toBe(true);
  });

  it.each([true, false])("respects scale visibility and replay state when paused=%s", (paused) => {
    expect(shouldShowScaleIndicators(true, false, paused)).toBe(paused);
    expect(shouldShowScaleIndicators(true, true, paused)).toBe(false);
    expect(shouldShowScaleIndicators(false, true, paused)).toBe(false);
    expect(shouldShowScaleIndicators(false, false, paused)).toBe(false);
  });
});
