import { describe, expect, it } from "vitest";
import {
  fragmentPosition,
  julianToTimeMs,
  JUPITER_IMPACT_RADIUS_KM,
  SHOEMAKER_FRAGMENTS,
  SHOEMAKER_START_MS,
} from "./shoemakerLevy9";

describe("Shoemaker–Levy 9 fragment trajectories", () => {
  it("preserves 21 individually sourced fragment trajectories until their first impact", () => {
    expect(SHOEMAKER_FRAGMENTS).toHaveLength(21);
    expect(new Set(SHOEMAKER_FRAGMENTS.map((fragment) => fragment.fragment)).size).toBe(21);
    for (const fragment of SHOEMAKER_FRAGMENTS) {
      const impact = julianToTimeMs(fragment.impact.jdTdb);
      expect(fragmentPosition(fragment, SHOEMAKER_START_MS)).not.toBeNull();
      expect(fragmentPosition(fragment, impact + 1000)).toBeNull();
      expect(Math.hypot(...fragment.impact.positionKm)).toBeCloseTo(JUPITER_IMPACT_RADIUS_KM, 2);
      expect(Math.hypot(...fragmentPosition(fragment, impact - 1000)!)).toBeGreaterThan(
        JUPITER_IMPACT_RADIUS_KM - 1,
      );
    }
  });
  it("places G's Jupiter impact before the signal observed at Earth", () => {
    const g = SHOEMAKER_FRAGMENTS.find((fragment) => fragment.fragment === "G")!;
    const time = julianToTimeMs(g.impact.jdTdb);
    expect(time).toBeGreaterThan(Date.parse("1994-07-18T06:30:00Z"));
    expect(time).toBeLessThan(Date.parse("1994-07-18T07:15:00Z"));
  });
});
