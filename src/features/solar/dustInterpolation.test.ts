import { describe, expect, it } from "vitest";
import { DustInterpolation } from "./dustInterpolation";
import { calculateCometDust } from "./cometDust";
import { getCometEphemerisCoverage } from "./cometEphemeris";

describe("dust snapshot interpolation", () => {
  it("moves particles continuously and reuses shared boundary samples", () => {
    const calls: number[] = [];
    const dust = new DustInterpolation((time) => {
      calls.push(time);
      return new Float32Array([time, 2 * time, -time]);
    });
    const at = (time: number) => Array.from(dust.at(time, 5, 0, 20)!);
    expect(at(0).every((value) => value === 0)).toBe(true);
    expect(at(2.5)).toEqual([2.5, 5, -2.5]);
    expect(at(4.999)[0]).toBeCloseTo(4.999);
    expect(at(5)[0]).toBe(5);
    expect(calls.filter((time) => time === 5)).toHaveLength(1);
    expect(at(17.5)).toEqual([17.5, 35, -17.5]);
    expect(at(20)).toEqual([20, 40, -20]);
    expect(dust.at(21, 5, 0, 20)).toBeNull();
  });
  it("returns no fabricated positions if a source sample is missing", () => {
    const dust = new DustInterpolation((time) => (time === 5 ? null : new Float32Array([0])));
    expect(dust.at(2, 5, 0, 10)).toBeNull();
  });
  it("keeps modeled 67P particles continuous across a five-day boundary", () => {
    const day = 86_400_000;
    const step = 5 * day;
    const boundary = Math.floor(Date.parse("2015-08-13T00:00:00Z") / step) * step;
    const coverage = getCometEphemerisCoverage("67p");
    const dust = new DustInterpolation((time) => calculateCometDust("67p", time, 150));
    const before = Array.from(
      dust.at(boundary - 1000, step, coverage.startTimeMs + 80 * day, coverage.endTimeMs)!,
    );
    const after = Array.from(
      dust.at(boundary + 1000, step, coverage.startTimeMs + 80 * day, coverage.endTimeMs)!,
    );
    expect(Math.max(...before.map((value, i) => Math.abs(value - after[i])))).toBeLessThan(0.001);
  });
});
