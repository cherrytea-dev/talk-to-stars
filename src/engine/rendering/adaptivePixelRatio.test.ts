import { describe, expect, it } from "vitest";
import { AdaptivePixelRatio } from "./adaptivePixelRatio";

function runFrames(ratio: AdaptivePixelRatio, count: number, ms: number) {
  let changes = 0;
  for (let i = 0; i < count; i++) {
    if (ratio.sample(ms, false)) changes++;
  }
  return changes;
}

describe("Atlas adaptive pixel ratio", () => {
  it("reduces resolution one step at a time and requires sustained headroom to recover", () => {
    const ratio = new AdaptivePixelRatio(3);
    expect(ratio.current).toBe(1.75);
    expect(runFrames(ratio, 49, 40)).toBe(0);
    expect(ratio.sample(40, false)).toBe(true);
    expect(ratio.current).toBe(1.25);
    expect(runFrames(ratio, 150, 40)).toBe(1);
    expect(ratio.current).toBe(1);
    expect(runFrames(ratio, 399, 20)).toBe(0);
    expect(ratio.sample(20, false)).toBe(true);
    expect(ratio.current).toBe(1.25);
    expect(runFrames(ratio, 800, 20)).toBe(1);
    expect(ratio.current).toBe(1.75);
  });

  it("ignores isolated stalls, hidden tabs and suspended animation loops", () => {
    const ratio = new AdaptivePixelRatio(2);
    for (const [ms, hidden] of [
      [40, true],
      [2_000, false],
    ] as const) {
      runFrames(ratio, 25, 40);
      ratio.sample(ms, hidden);
      runFrames(ratio, 25, 40);
      runFrames(ratio, 30, 34);
    }
    for (let i = 0; i < 5; i++) {
      ratio.sample(400, false);
      runFrames(ratio, 45, 20);
    }
    expect(ratio.current).toBe(1.75);
  });

  it("never supersamples a low-density display or adds duplicate steps", () => {
    for (const dpr of [0.8, 1, 1.1, 1.25]) {
      const ratio = new AdaptivePixelRatio(dpr);
      expect(runFrames(ratio, 100, 50)).toBe(dpr > 1 ? 1 : 0);
      expect(ratio.current).toBe(Math.min(1, dpr));
      runFrames(ratio, 400, 20);
      expect(ratio.current).toBe(dpr);
    }
  });
});
