import { describe, expect, it } from "vitest";
import { calculateCometDust } from "./cometDust";
import { getCometEphemerisCoverage, getCometState } from "./cometEphemeris";

describe("Atlas comet dust", () => {
  it("uses dated trajectories and retains a finite deterministic 3D cloud", () => {
    const time = Date.parse("2015-08-13T00:00:00Z");
    const first = calculateCometDust("67p", time, 300)!;
    expect(first).toHaveLength(900);
    expect(first).toEqual(calculateCometDust("67p", time, 300));
    expect(Array.from(first).every(Number.isFinite)).toBe(true);
    expect(first).not.toEqual(calculateCometDust("67p", time + 30 * 86400000, 300));
  });
  it("orients most modeled dust roughly away from the Sun in the renderer frame", () => {
    const time = Date.parse("2015-08-13T00:00:00Z");
    const dust = calculateCometDust("67p", time, 500)!;
    const [x, y, z] = getCometState("67p", time)!.positionKm;
    let outward = 0;
    for (let i = 0; i < dust.length; i += 3)
      if (dust[i] * x + dust[i + 1] * z - dust[i + 2] * y > 0) outward++;
    expect(outward).toBeGreaterThan(450);
  });
  it("does not fabricate past emission beyond ephemeris coverage", () => {
    const start = getCometEphemerisCoverage("3i-atlas").startTimeMs;
    expect(calculateCometDust("3i-atlas", start, 10)).toBeNull();
  });
});
