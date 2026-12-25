import { describe, expect, it } from "vitest";
import { solveEllipticKepler } from "./ellipticKepler";

describe("elliptic Kepler propagation", () => {
  it("converges near periapsis without clipping high eccentricity", () => {
    for (const eccentricity of [0, 0.88441, 0.9693, 0.999, 0.999999]) {
      for (const mean of [-3, -0.1, -1e-7, 0, 1e-7, 0.1, 3]) {
        const anomaly = solveEllipticKepler(mean, eccentricity);
        expect(Math.abs(anomaly - eccentricity * Math.sin(anomaly) - mean)).toBeLessThan(4e-15);
      }
    }
  });
  it("handles negative times and many complete revolutions", () => {
    const base = solveEllipticKepler(0.1, 0.999);
    expect(solveEllipticKepler(0.1 + 200 * Math.PI, 0.999)).toBeCloseTo(base, 10);
    expect(solveEllipticKepler(-0.1, 0.999)).toBeCloseTo(-base, 12);
  });
  it("rejects unsupported rather than silently modifying orbital eccentricity", () => {
    for (const value of [-0.1, 1, 1.1, NaN, Infinity])
      expect(() => solveEllipticKepler(1, value)).toThrow(RangeError);
    expect(() => solveEllipticKepler(NaN, 0.5)).toThrow(RangeError);
  });
});
