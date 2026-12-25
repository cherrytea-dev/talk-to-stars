import { describe, expect, it } from "vitest";
import {
  BLACK_HOLE_SHADOW_RADIUS_RS,
  SGR_A_BLACK_HOLE_MODEL,
  blackHoleImpactParameter,
  stepBlackHoleGeodesic,
  traceBlackHoleRay,
} from "./blackHolePhysics";

describe("Schwarzschild ray reconstruction", () => {
  it("calibrates the horizon and plasma clock to the shared Sgr A* mass", () => {
    expect(SGR_A_BLACK_HOLE_MODEL.massSolar).toBe(4_300_000);
    expect(SGR_A_BLACK_HOLE_MODEL.schwarzschildRadiusKm / 1e6).toBeCloseTo(12.7, 1);
    expect(SGR_A_BLACK_HOLE_MODEL.gravitationalTimeSeconds).toBeCloseTo(21.18, 1);
    expect(traceBlackHoleRay(0.001, 26).outcome).toBe("captured");
  });
  it("separates captured and escaping rays at the analytic shadow radius", () => {
    expect(traceBlackHoleRay(BLACK_HOLE_SHADOW_RADIUS_RS * 0.999).outcome).toBe("captured");
    expect(traceBlackHoleRay(BLACK_HOLE_SHADOW_RADIUS_RS * 1.001).outcome).toBe("escaped");
    expect(traceBlackHoleRay(1).outcome).toBe("captured");
    expect(traceBlackHoleRay(12).outcome).toBe("escaped");
  });
  it("preserves the photon sphere circular null orbit", () => {
    expect(stepBlackHoleGeodesic(1 / 1.5, 0)).toEqual({ u: 1 / 1.5, v: 0 });
  });
  it("conserves the null-ray energy through a strong deflection", () => {
    let u = 0.01;
    let v = Math.sqrt(1 / 2.7 ** 2 - u ** 2 + u ** 3);
    const energy = v ** 2 + u ** 2 - u ** 3;
    for (let i = 0; i < 220; i++) {
      ({ u, v } = stepBlackHoleGeodesic(u, v));
      expect(Math.abs(v ** 2 + u ** 2 - u ** 3 - energy)).toBeLessThan(2e-8);
    }
  });
  it("approaches Einstein's weak-field deflection of 2Rs/b", () => {
    const b = 40;
    const observer = 10_000;
    const result = traceBlackHoleRay(b, observer);
    expect(result.outcome).toBe("escaped");
    expect(result.phi + Math.asin(b / observer) - Math.PI).toBeCloseTo(2 / b, 2);
  });
  it("uses the static observer's finite-distance lapse", () => {
    const radius = 26;
    const alpha = Math.asin((BLACK_HOLE_SHADOW_RADIUS_RS * Math.sqrt(1 - 1 / radius)) / radius);
    expect(blackHoleImpactParameter(radius, alpha)).toBeCloseTo(BLACK_HOLE_SHADOW_RADIUS_RS, 12);
  });
});
