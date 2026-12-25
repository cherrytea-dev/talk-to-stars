import { icrsDistanceToDisplayPosition } from "./coordinates";
import { describe, expect, it } from "vitest";

import {
  getStellarFigureOrientation,
  getVisibleStellarPole,
  getStellarGravityDarkening,
  getStellarFigureProfile,
  resolveStellarFigure,
  STELLAR_FIGURES,
} from "./stellarFigureCatalog";

describe("stellar figure catalogue", () => {
  it("keeps Altair and Achernar oblate with disclosed gravity darkening", () => {
    const altair = resolveStellarFigure("star-altair", 1.8483, 1.8483);
    const achernar = resolveStellarFigure("star-achernar", 8.28591, 8.28591);

    expect(altair.displaySemiAxes.equatorialMajor).toBeCloseTo(2.008, 4);
    expect(altair.displaySemiAxes.polar).toBeCloseTo(1.566, 4);
    expect(achernar.displaySemiAxes.equatorialMajor).toBeCloseTo(9.16, 4);
    expect(achernar.displaySemiAxes.polar).toBeCloseTo(6.78, 4);
    expect(getStellarGravityDarkening("star-altair")?.equatorIntensity).toBeLessThan(1);
    expect(STELLAR_FIGURES["star-achernar"].figure.evidence.sourceUrl).toContain("aanda.org");
  });

  it("reuses the physical profiles for the real Hipparcos catalogue objects", () => {
    const achernar = resolveStellarFigure("hip-7588", 8, 8 * 0.6957);
    const altair = resolveStellarFigure("hip-97649", 1.8, 1.8 * 0.6957);

    expect(achernar.displaySemiAxes.equatorialMajor).toBeCloseTo(9.16 * 0.6957, 5);
    expect(achernar.displaySemiAxes.polar).toBeCloseTo(6.78 * 0.6957, 5);
    expect(altair.displaySemiAxes.equatorialMajor).toBeCloseTo(2.008 * 0.6957, 5);
    expect(getStellarGravityDarkening("hip-7588")?.equatorIntensity).toBe(0.7);
    expect(getStellarFigureOrientation("hip-7588")).toMatchObject({
      inclinationDegrees: 60.6,
      positionAngleDegrees: 216.9,
    });
    expect(getStellarFigureProfile("hip-7588")).toBe(STELLAR_FIGURES["star-achernar"]);
  });

  it("leaves unconfigured catalogue stars spherical", () => {
    expect(resolveStellarFigure("alpha-centauri-a", 1.2234, 2).displaySemiAxes).toEqual({
      equatorialMajor: 2,
      polar: 2,
      equatorialMinor: 2,
    });
  });
});

it.each([
  ["hip-97649", 297.7, 8.9],
  ["hip-7588", 24.4, -57.2],
] as const)("recovers the published inclination and sky position angle for %s", (id, ra, dec) => {
  const orientation = getStellarFigureOrientation(id)!;
  const pole = getVisibleStellarPole(ra, dec, orientation);
  const sightline = icrsDistanceToDisplayPosition(ra, dec, 1).normalize();
  const east = icrsDistanceToDisplayPosition(ra + 90, 0, 1).normalize();
  const north = sightline.clone().cross(east).normalize();
  const pa = (Math.atan2(pole.dot(east), pole.dot(north)) * 180) / Math.PI;
  expect((pa + 360) % 360).toBeCloseTo(orientation.positionAngleDegrees, 7);
  expect((pole.angleTo(sightline.negate()) * 180) / Math.PI).toBeCloseTo(
    orientation.inclinationDegrees,
    7,
  );
});
