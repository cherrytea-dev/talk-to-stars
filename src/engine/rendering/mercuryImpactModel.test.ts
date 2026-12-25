import { describe, expect, it } from "vitest";
import type { Vector3 } from "three";

import {
  createMercuryImpactFrame,
  MERCURY_IMPACT_PHASES,
  sampleMercuryImpact,
} from "./mercuryImpactModel";

const toSourcePixels = ({ x, y }: Vector3) => [640 + 11 * x, 359 - 11 * y];

describe("Mercury impact reconstruction", () => {
  it("places the intact bodies and contact in the source projection", () => {
    const frame = createMercuryImpactFrame();
    sampleMercuryImpact(0, frame);
    expect(toSourcePixels(frame.venus.center)).toEqual([622.5, 369]);
    expect(toSourcePixels(frame.mercury.center)).toEqual([699, 329.5]);
    expect(frame.stripping).toBe(0);
    expect(frame.wakeEnergy).toBe(0);

    sampleMercuryImpact(MERCURY_IMPACT_PHASES[1].progress, frame);
    expect(frame.mercury.center.distanceTo(frame.venus.center)).toBeCloseTo(
      frame.venus.radii.x + frame.mercury.radii.x,
    );
  });

  it("retains the traced hook of the silicate sheet and the separate iron stream", () => {
    const frame = createMercuryImpactFrame();
    sampleMercuryImpact(MERCURY_IMPACT_PHASES[2].progress, frame);
    expect(toSourcePixels(frame.venus.center)).toEqual([657, 341]);
    expect(frame.stripping).toBe(1);

    const [, silicates, iron] = frame.wakes;
    expect(silicates.map(toSourcePixels)).toEqual([
      [670, 341],
      [627, 396],
      [570, 447],
      [541, 421],
    ]);
    expect(iron.map(toSourcePixels)).toEqual([
      [608, 384],
      [598, 404],
      [583, 424],
      [566, 436],
    ]);
    expect(silicates[2].z).toBeGreaterThan(5 * iron[2].z);
  });

  it("keeps all sampled flows within the camera bounds and clears them on rewind", () => {
    const frame = createMercuryImpactFrame();
    for (let step = 0; step <= 100; step++) {
      sampleMercuryImpact(step / 100, frame);
      expect(frame.halfExtent.x).toBeGreaterThan(0);
      expect(frame.halfExtent.y).toBeGreaterThan(0);
      if (frame.wakeEnergy === 0) continue;
      for (const knot of frame.wakes.flat()) {
        expect(Math.abs(knot.x - frame.focus.x) + knot.z).toBeLessThanOrEqual(
          frame.halfExtent.x + 1e-10,
        );
        expect(Math.abs(knot.y - frame.focus.y) + knot.z).toBeLessThanOrEqual(
          frame.halfExtent.y + 1e-10,
        );
      }
    }

    expect(toSourcePixels(frame.venus.center)).toEqual([694.5, 302.5]);
    expect(toSourcePixels(frame.mercury.center)).toEqual([435, 558]);
    sampleMercuryImpact(0, frame);
    expect(frame.wakeEnergy).toBe(0);
    expect(frame.wakes.flat().every((knot) => knot.z === 0)).toBe(true);
  });
});
