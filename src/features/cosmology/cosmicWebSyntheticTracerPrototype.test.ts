import { describe, expect, it } from "vitest";

import type { DesiEdrBinaryPack } from "./desiEdrBinaryPack";
import { buildCosmicWebSyntheticTracerPrototype } from "./cosmicWebSyntheticTracerPrototype";

const pack: Pick<DesiEdrBinaryPack, "tracers"> = {
  tracers: [tracer("BGS", 0.1), tracer("LRG", 0.35), tracer("ELG", 0.7), tracer("QSO", 1)],
};

describe("cosmic web synthetic tracer prototype", () => {
  it("preserves morphology directions while applying DESI radial class quantiles", () => {
    const result = buildCosmicWebSyntheticTracerPrototype(
      {
        wallPositions: new Float32Array([0.1, 0, 0]),
        filamentPositions: new Float32Array([0, 0.4, 0]),
        nodePositions: new Float32Array([0, 0, 0.7, -0.9, 0, 0]),
      },
      pack,
      [],
    );

    expect(result.sampleCount).toBe(4);
    expect(result.observedReplacementCount).toBe(0);
    expect(result.positions.BGS).toHaveLength(3);
    expect(result.positions.LRG).toHaveLength(3);
    expect(result.positions.ELG).toHaveLength(3);
    expect(result.positions.QSO).toHaveLength(3);
    expect(Math.hypot(...result.positions.BGS)).toBeCloseTo(0.1, 4);
    expect(Math.hypot(...result.positions.QSO)).toBeCloseTo(0.9, 4);
    expect(result.positions.BGS[0]).toBeGreaterThan(0);
    expect(result.positions.QSO[0]).toBeLessThan(0);
    expect(result.positionsByRole.wall.BGS).toHaveLength(3);
    expect(result.positionsByRole.filament.LRG).toHaveLength(3);
    expect(result.positionsByRole.node.ELG).toHaveLength(3);
    expect(result.positionsByRole.node.QSO).toHaveLength(3);
    expect(
      Object.values(result.positionsByRole).reduce(
        (roleTotal, role) =>
          roleTotal +
          Object.values(role).reduce((tracerTotal, positions) => tracerTotal + positions.length, 0),
        0,
      ) / 3,
    ).toBe(result.sampleCount);
  });

  it("leaves protected observed footprints empty for exact catalogue points", () => {
    const result = buildCosmicWebSyntheticTracerPrototype(
      {
        wallPositions: new Float32Array([0.2, 0, 0, -0.2, 0, 0]),
        filamentPositions: new Float32Array(),
        nodePositions: new Float32Array(),
      },
      { tracers: [tracer("BGS", 0.2), tracer("QSO", 1)] },
      [
        {
          centreIcrsDegrees: { ra: 0, dec: 0 },
          angularRadiusDegrees: 2,
        },
      ],
      0,
    );

    expect(result.sampleCount).toBe(2);
    expect(result.excludedByFootprint).toBe(1);
    expect(result.observedReplacementCount).toBe(1);
    expect(result.observedReplacementPositions.QSO).toHaveLength(3);
    expect(result.positionsByRole.wall.QSO).toHaveLength(3);
    expect(
      Object.values(result.positions).reduce((total, positions) => total + positions.length, 0) / 3,
    ).toBe(1);
  });

  it("is deterministic", () => {
    const morphology = {
      wallPositions: new Float32Array([0.1, 0.2, 0.3]),
      filamentPositions: new Float32Array([0.4, 0.5, 0.6]),
      nodePositions: new Float32Array([0.7, 0.8, 0.9]),
    };
    expect(buildCosmicWebSyntheticTracerPrototype(morphology, pack, [])).toEqual(
      buildCosmicWebSyntheticTracerPrototype(morphology, pack, []),
    );
  });

  it("accepts survey-sized calibration inputs without spreading them onto the stack", () => {
    const largePack = {
      tracers: Array.from({ length: 170_000 }, (_, index) =>
        tracer(index % 2 === 0 ? "ELG" : "BGS", 0.1 + index / 170_000),
      ),
    };
    const result = buildCosmicWebSyntheticTracerPrototype(
      {
        wallPositions: new Float32Array([0.2, 0, 0]),
        filamentPositions: new Float32Array(),
        nodePositions: new Float32Array(),
      },
      largePack,
      [],
    );
    expect(result.sampleCount).toBe(1);
  });
});

function tracer(tracerKind: "QSO" | "ELG" | "LRG" | "BGS", radius: number) {
  return {
    targetId: `${tracerKind}-${radius}`,
    raDegrees: 0,
    decDegrees: 0,
    redshift: radius,
    xGlyr: radius,
    yGlyr: 0,
    zGlyr: 0,
    tracer: tracerKind,
    rosette: 0,
    lookbackTimeGyr: radius,
  };
}
