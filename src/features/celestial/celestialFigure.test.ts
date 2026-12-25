import { describe, expect, it } from "vitest";

import { resolveCelestialFigure } from "./celestialFigure";

describe("celestial figure resolver", () => {
  it("keeps an unspecified body spherical at the requested display radius", () => {
    const figure = resolveCelestialFigure(undefined, 10, 4);

    expect(figure.displaySemiAxes).toEqual({
      equatorialMajor: 4,
      polar: 4,
      equatorialMinor: 4,
    });
    expect(figure.boundingRadius).toBe(4);
  });

  it("preserves an oblate body's axis ratios across display scales", () => {
    const definition = {
      kind: "oblate-spheroid",
      unit: "km",
      equatorialRadius: 60_268,
      polarRadius: 54_364,
      evidence: { status: "Observed", basis: "test" },
    } as const;

    const scientific = resolveCelestialFigure(definition, 58_232, 58_232);
    const visual = resolveCelestialFigure(definition, 58_232, 2);

    expect(scientific.displaySemiAxes).toEqual({
      equatorialMajor: 60_268,
      polar: 54_364,
      equatorialMinor: 60_268,
    });
    expect(visual.axisRatios).toEqual(scientific.axisRatios);
    expect(visual.displaySemiAxes.polar / visual.displaySemiAxes.equatorialMajor).toBeCloseTo(
      54_364 / 60_268,
      12,
    );
  });

  it("uses the longest triaxial semi-axis for conservative bounds", () => {
    const figure = resolveCelestialFigure(
      {
        kind: "triaxial-ellipsoid",
        unit: "km",
        semiAxes: { equatorialMajor: 1_161, polar: 513, equatorialMinor: 852 },
        evidence: { status: "Derived", basis: "test" },
      },
      797.5,
      1,
    );

    expect(figure.boundingRadius).toBeCloseTo(1_161 / 797.5, 12);
    expect(figure.equivalentRadius).toBeCloseTo(1, 3);
  });
});
