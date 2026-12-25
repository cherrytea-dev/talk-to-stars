import { describe, expect, it } from "vitest";

import type { DesiEdrBinaryPack, DesiEdrTracerKind } from "./desiEdrBinaryPack";
import { buildDesiRadialTracerMix, sampleDesiRadialTracerMix } from "./desiRadialTracerMix";

describe("DESI radial tracer mix", () => {
  it("builds a smooth, normalized class mix from observed comoving radii", () => {
    const mix = buildDesiRadialTracerMix(
      {
        tracers: [
          ...repeatTracer("BGS", 0.12, 12),
          ...repeatTracer("LRG", 0.42, 10),
          ...repeatTracer("ELG", 0.68, 10),
          ...repeatTracer("QSO", 0.92, 12),
        ],
      },
      1,
      { binCount: 32, smoothingSigmaBins: 1.5 },
    );

    const near = sampleDesiRadialTracerMix(mix, 0.12);
    const middle = sampleDesiRadialTracerMix(mix, 0.56);
    const far = sampleDesiRadialTracerMix(mix, 0.92);

    expect(near.BGS).toBeGreaterThan(near.LRG);
    expect(far.QSO).toBeGreaterThan(far.ELG);
    expect(middle.LRG).toBeGreaterThan(0);
    expect(middle.ELG).toBeGreaterThan(0);
    for (const sample of [near, middle, far]) {
      expect(Object.values(sample).reduce((total, fraction) => total + fraction, 0)).toBeCloseTo(1);
    }
  });

  it("is deterministic and ignores non-finite catalogue radii", () => {
    const pack = {
      tracers: [tracer("BGS", 0.2, "bgs"), tracer("QSO", Number.NaN, "invalid")],
    } satisfies Pick<DesiEdrBinaryPack, "tracers">;
    const first = buildDesiRadialTracerMix(pack, 1);

    expect(first.sampleCount).toBe(1);
    expect(first).toEqual(buildDesiRadialTracerMix(pack, 1));
  });

  it("rejects an invalid physical normalization", () => {
    expect(() => buildDesiRadialTracerMix({ tracers: [] }, 0)).toThrow(
      "positive normalization radius",
    );
  });
});

function repeatTracer(kind: DesiEdrTracerKind, radius: number, count: number) {
  return Array.from({ length: count }, (_, index) => tracer(kind, radius, `${kind}-${index}`));
}

function tracer(kind: DesiEdrTracerKind, radius: number, targetId: string) {
  return {
    targetId,
    raDegrees: 0,
    decDegrees: 0,
    redshift: radius,
    xGlyr: radius,
    yGlyr: 0,
    zGlyr: 0,
    tracer: kind,
    rosette: 0,
    lookbackTimeGyr: radius,
  };
}
