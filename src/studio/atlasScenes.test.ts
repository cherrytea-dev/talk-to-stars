import { describe, it, expect } from "vitest";
import crab from "../../studio/crab-flight.json";
import sgr from "../../studio/invisible-centre.json";
import moons from "../../studio/first-exomoons.json";
import { compileMovie } from "./timeline";
import { blockedFraction, transitDepth } from "./transit";
import { CRAB_START_MS, CRAB_END_MS } from "../features/cosmos/crabNebulaEvolution";
import { STORM_58, STORM_58_MOONS } from "../features/stellar/exomoonCatalog";

describe("Offline Atlas shots", () => {
  it.each([
    [crab, 28],
    [sgr, 25],
    [moons, 21],
  ] as const)("replays dated shot list %s for %i seconds", (film, length) => {
    for (const fps of [30, 60]) {
      const { frames, sample } = compileMovie(film, fps);
      expect(frames).toBe(length * fps);
      const first = sample(0);
      let previous = first.timeMs;
      for (let i = 0; i < frames; i++) {
        const frame = sample(i);
        if (frame.timeMs < previous || !frame.pose?.eye.every(Number.isFinite))
          throw new Error("Invalid frame " + i);
        previous = frame.timeMs;
      }
      expect(sample(0)).toEqual(first);
    }
  });
  it.each([30, 60])("keeps orbital years moving through the lens approach at %i fps", (fps) => {
    const { frames, sample } = compileMovie(sgr, fps);
    const first = sample(0);
    expect(Math.hypot(...first.pose!.eye)).toBeLessThan(4000);
    const steps = Array.from(
      { length: frames - 1 },
      (_, i) => ((sample(i + 1).timeMs - sample(i).timeMs) * fps) / 86400000,
    );
    // Days of orbital motion per film second, even at the last close-up.
    expect(Math.min(...steps)).toBeGreaterThan(30);
    expect(Math.max(...steps)).toBeLessThan(450);
    expect(Math.max(...steps.slice(1).map((value, i) => Math.abs(value - steps[i])))).toBeLessThan(
      10,
    );
  });
  it("matches camera velocity across connected keys and holds a constant epoch", () => {
    const { sample } = compileMovie(crab, 60);
    for (const seconds of [4, 6, 8, 11, 14, 16.5, 23]) {
      const poses = [-1, 0, 1].map((offset) => sample(seconds * 60 + offset).pose!);
      // One shared key, no duplicate or abrupt stop at a change of arc.
      const distance = (pose: (typeof poses)[number]) =>
        Math.log(Math.hypot(...pose.eye.map((x, i) => x - pose.target[i])));
      const values = poses.map((p) => [distance(p), p.roll, p.fov]);
      const speeds = values[1].map((v, i) => [v - values[0][i], values[2][i] - v]);
      expect(speeds.some(([a, b]) => Math.abs(a) > 0.001 && Math.abs(b) > 0.001)).toBe(true);
      for (const [a, b] of speeds) expect(Math.abs(a - b)).toBeLessThan(0.02);
    }
    expect(sample(23 * 60).timeMs).toBe(CRAB_END_MS);
  });
  it("passes the gas reference to the pulsar camera without running the historical clock on", () => {
    const { sample } = compileMovie(crab, 30);
    expect(sample(0).timeMs).toBe(CRAB_START_MS);
    expect(sample(30).timeMs).toBe(Date.UTC(1055, 0));
    expect(sample(569)).toMatchObject({ view: 0, timeMs: CRAB_END_MS });
    expect(sample(570)).toMatchObject({ view: 1, timeMs: CRAB_END_MS });
    expect(sample(839).timeMs).toBe(CRAB_END_MS);
  });
  it("rejects incompatible clocks, chapters and cross-system transits", () => {
    for (const changes of [
      { eventTime: [0, 1] },
      { view: "Pulsar" },
      { epochs: ["1054-02-31T00:00:00Z", "1055-01-01T00:00:00Z"] },
      { transit: STORM_58_MOONS[0].id },
      { from: undefined },
    ]) {
      expect(() =>
        compileMovie({ ...crab, shots: [{ ...crab.shots[0], ...changes }] }, 30),
      ).toThrow(/shot 1/);
    }
  });
  it("uses a geometric midpoint for a logarithmic dolly", () => {
    const shot = {
      ...sgr.shots[0],
      duration: 1,
      travel: "log",
      from: { eye: [0, 0, 100], target: [0, 0, 0], fov: 60 },
      to: { eye: [0, 0, 1], target: [0, 0, 0], fov: 60 },
    };
    expect(compileMovie({ ...sgr, shots: [shot] }, 3).sample(1).pose?.eye[2]).toBeCloseTo(10);
  });
  it("computes partial overlap and all three candidate silhouettes, excluding superior conjunction", () => {
    expect(blockedFraction(1.3, 0.3)).toBe(0);
    expect(blockedFraction(1, 0.3)).toBeGreaterThan(0);
    expect(blockedFraction(1, 0.3)).toBeLessThan(0.09);
    for (const moon of STORM_58_MOONS) {
      const shot = moons.shots.find((s) => s.transit === moon.id)!;
      const { frames, sample } = compileMovie({ ...moons, shots: [shot] }, 30);
      const middle = sample(Math.floor(frames / 2));
      expect(middle.moon?.id).toBe(moon.id);
      expect(transitDepth(moon, middle.timeMs)).toBeCloseTo(
        (moon.radiusEarth / STORM_58.radiusEarth) ** 2,
        7,
      );
      expect(transitDepth(moon, middle.timeMs + moon.orbitalPeriodDays * 43200000)).toBe(0);
    }
  });
});
