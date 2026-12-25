import { describe, expect, it } from "vitest";
import { getCrabExpansionCentre } from "./crabNebula";
import {
  buildCrabCollapseProfile,
  evolveCrabParcels,
  getCrabEvolutionFrame,
  getCrabReplayRateDaysPerSecond,
  getCrabExpansionTransform,
  getCrabCollapseFactor,
  CRAB_START_MS,
  CRAB_END_MS,
  CRAB_EXPANSION_CALIBRATION,
  CRAB_REFERENCE_EXPANSION_PER_YEAR,
} from "./crabNebulaEvolution";
import { createCrabEvolutionMedium } from "./crabEvolutionMedium";

const target = new Float32Array([
  0.05, 0.03, 0.02, 0.35, 0.15, -0.22, -0.14, 0.3, 0.1, -0.23, -0.15, 0.18,
]);
describe("Crab nonlinear backward reconstruction", () => {
  it("derives presentation speed from the shared epoch, including restored middle and late phases", () => {
    expect(getCrabReplayRateDaysPerSecond(CRAB_START_MS)).toBe(5);
    expect(getCrabReplayRateDaysPerSecond(CRAB_START_MS + 86400000 * 100)).toBe(55);
    expect(getCrabReplayRateDaysPerSecond(Date.parse("1535-01-01T00:00:00Z"))).toBe(365.25 * 50);
    expect(getCrabReplayRateDaysPerSecond(CRAB_END_MS)).toBe(365.25 * 50);
  });

  it("changes normalized shape and relative parcel radii, independently of global expansion", () => {
    const seeds = buildCrabCollapseProfile(target);
    const early = new Float32Array(target.length),
      late = new Float32Array(target.length);
    evolveCrabParcels(
      target,
      seeds,
      getCrabEvolutionFrame(CRAB_START_MS + (CRAB_END_MS - CRAB_START_MS) * 0.03),
      early,
    );
    evolveCrabParcels(
      target,
      seeds,
      getCrabEvolutionFrame(CRAB_START_MS + (CRAB_END_MS - CRAB_START_MS) * 0.7),
      late,
    );
    const centre = getCrabExpansionCentre();
    const radius = (p: Float32Array, i: number) =>
      Math.hypot(...[0, 1, 2].map((axis) => p[i + axis] - centre[axis]));
    expect(
      Math.abs(radius(early, 0) / radius(early, 3) - radius(late, 0) / radius(late, 3)),
    ).toBeGreaterThan(0.02);
    expect(early).not.toEqual(late);
  });
  it("collapses the reference directly to its centre and never moves a parcel inward in forward time", () => {
    const centre = getCrabExpansionCentre();
    const points = new Float32Array(
      [0.006, 0, 0, 0.08, 0, 0, 0.4, 0, 0, 0, 0.15, 0.07].map(
        (value, index) => value + centre[index % 3],
      ),
    );
    const collapse = buildCrabCollapseProfile(points);
    const out = new Float32Array(points.length);
    const previous = new Float64Array(collapse.length);
    const previousPairs = new Float64Array(collapse.length * collapse.length);
    const world = new Float64Array(points.length);
    let previousWidth = 0;
    for (let step = 0; step <= 1000; step++) {
      const frame = getCrabEvolutionFrame(
        CRAB_START_MS + ((CRAB_END_MS - CRAB_START_MS) * step) / 1000,
      );
      evolveCrabParcels(points, collapse, frame, out);
      expect(frame.scale).toBeGreaterThanOrEqual(previousWidth);
      expect(frame.scale).toBeLessThanOrEqual(1);
      previousWidth = frame.scale;
      for (let k = 0; k < out.length; k++)
        world[k] = centre[k % 3] + frame.scale * (out[k] - centre[k % 3]);
      for (let i = 0; i < collapse.length; i++)
        for (let j = i + 1; j < collapse.length; j++) {
          const separation = Math.hypot(
            ...[0, 1, 2].map((axis) => world[i * 3 + axis] - world[j * 3 + axis]),
          );
          const key = i * collapse.length + j;
          expect(separation + 1e-8).toBeGreaterThanOrEqual(previousPairs[key]);
          previousPairs[key] = separation;
        }
      for (let i = 0; i < collapse.length; i++) {
        const radius =
          frame.scale * Math.hypot(...[0, 1, 2].map((axis) => out[i * 3 + axis] - centre[axis]));
        expect(radius + 1e-8).toBeGreaterThanOrEqual(previous[i]);
        if (step === 0) expect(radius).toBeLessThan(1e-10);
        previous[i] = radius;
      }
      expect(previous[0]).toBeLessThanOrEqual(previous[1] + 1e-8);
      expect(previous[1]).toBeLessThanOrEqual(previous[2] + 1e-8);
    }
    // A nonlinear collapse does not inflate near-centre material into a seed shell.
    const u = 0.001;
    expect(
      (0.006 * getCrabCollapseFactor(u, collapse[0])) /
        (0.4 * getCrabCollapseFactor(u, collapse[2])),
    ).toBeLessThan(0.01);
    for (const a of collapse) {
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(0.700001);
      expect((1 - getCrabCollapseFactor(1 - 1e-5, a)) / 1e-5).toBeCloseTo(
        CRAB_EXPANSION_CALIBRATION.exponent,
        4,
      );
    }
  });

  it("keeps late expansion positive and calibrates the endpoint velocity gradient to optical filaments", () => {
    expect(CRAB_REFERENCE_EXPANSION_PER_YEAR).toBeCloseTo(0.0011014, 7);
    for (const coefficient of [0, 0.35, 0.7]) {
      let previous = 0;
      for (const age of [0.5, 0.75, 0.9, 0.99, 1]) {
        const radius = getCrabCollapseFactor(age, coefficient);
        expect(radius).toBeGreaterThan(previous);
        previous = radius;
      }
      const slope =
        (getCrabCollapseFactor(1, coefficient) - getCrabCollapseFactor(0.99999, coefficient)) /
        0.00001;
      // v = (m / reference age) r: outer filaments move faster, with no endpoint easing to rest.
      expect(slope).toBeCloseTo(1.06, 4);
    }
  });

  it("does not add a physical expansion slowdown around 1100", () => {
    const speed = (year: number, coefficient: number) => {
      const before = (Date.UTC(year - 1, 0, 1) - CRAB_START_MS) / (CRAB_END_MS - CRAB_START_MS);
      const after = (Date.UTC(year + 1, 0, 1) - CRAB_START_MS) / (CRAB_END_MS - CRAB_START_MS);
      return (
        (getCrabCollapseFactor(after, coefficient) - getCrabCollapseFactor(before, coefficient)) /
        (after - before)
      );
    };
    for (const coefficient of [0, 0.35, 0.7]) {
      expect(speed(1100, coefficient)).toBeGreaterThanOrEqual(speed(1070, coefficient));
      expect(speed(1150, coefficient)).toBeGreaterThanOrEqual(speed(1100, coefficient));
    }
  });

  it("preserves source buffers and reaches the exact final gas positions and identity transform", () => {
    const copy = target.slice();
    const seeds = buildCrabCollapseProfile(target);
    const out = new Float32Array(target.length);
    for (const age of [0.7, 0.1, 1, 0.4, 1])
      evolveCrabParcels(
        target,
        seeds,
        getCrabEvolutionFrame(CRAB_START_MS + (CRAB_END_MS - CRAB_START_MS) * age),
        out,
      );
    expect(out).toEqual(target);
    expect(target).toEqual(copy);
    const transform = getCrabExpansionTransform(CRAB_END_MS);
    expect(transform.scale).toBe(1);
    expect(transform.offset.every((n) => n === 0)).toBe(true);
  });
  it("evolves flash and density without a late palette transition, and reproduces backward seeks", () => {
    const seed = buildCrabCollapseProfile(target),
      out = new Float32Array(target.length);
    const colors = new Float32Array(target.length).fill(0.4);
    const medium = createCrabEvolutionMedium(16);
    const render = (progress: number) => {
      const frame = getCrabEvolutionFrame(CRAB_START_MS + (CRAB_END_MS - CRAB_START_MS) * progress);
      evolveCrabParcels(target, seed, frame, out);
      medium.update(out, colors, frame, 1);
      return medium.rgba.slice();
    };
    for (const age of [0.05, 0.5, 0.9, 1]) {
      const rgba = render(age);
      let visible = 0;
      for (let i = 0; i < rgba.length; i += 4) {
        if (!rgba[i + 3]) continue;
        visible++;
        expect(rgba[i]).toBe(rgba[i + 1]);
        expect(rgba[i + 1]).toBe(rgba[i + 2]);
      }
      expect(visible).toBeGreaterThan(0);
    }
    const early = render(0.05);
    expect(render(0.7)).not.toEqual(early);
    expect(render(0.05)).toEqual(early);
    expect(getCrabEvolutionFrame(CRAB_START_MS).flash).toBe(0);
    expect(getCrabEvolutionFrame(CRAB_START_MS + 5 * 86400000).flash).toBe(1);
    expect(getCrabEvolutionFrame(CRAB_END_MS).flash).toBeLessThan(0.001);
    expect(getCrabEvolutionFrame(CRAB_END_MS).detail).toBe(1);
  });
});
