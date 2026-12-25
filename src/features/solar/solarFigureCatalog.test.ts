import { describe, expect, it } from "vitest";

import { SOLAR_OBJECTS_BY_ID } from "./solarCatalog";
import { resolveSolarFigure, SOLAR_FIGURES } from "./solarFigureCatalog";

describe("solar figure catalogue", () => {
  it("renders Saturn with its measured flattening", () => {
    const saturn = SOLAR_OBJECTS_BY_ID.get("saturn")!;
    const figure = resolveSolarFigure(saturn, saturn.physicalRadiusKm);

    expect(figure.kind).toBe("oblate-spheroid");
    expect(figure.displaySemiAxes.equatorialMajor).toBe(60_268);
    expect(figure.displaySemiAxes.polar).toBe(54_364);
    expect(1 - figure.displaySemiAxes.polar / figure.displaySemiAxes.equatorialMajor).toBeCloseTo(
      0.09796,
      5,
    );
  });

  it("keeps Haumea triaxial instead of reducing it to a sphere", () => {
    const haumea = SOLAR_OBJECTS_BY_ID.get("haumea")!;
    const figure = resolveSolarFigure(haumea, haumea.physicalRadiusKm);

    expect(SOLAR_FIGURES.haumea.kind).toBe("triaxial-ellipsoid");
    expect(figure.displaySemiAxes.equatorialMajor).toBeCloseTo(1_161, 8);
    expect(figure.displaySemiAxes.equatorialMinor).toBeCloseTo(852, 8);
    expect(figure.displaySemiAxes.polar).toBeCloseTo(513, 8);
  });
});
