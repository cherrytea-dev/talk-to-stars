import { describe, expect, it } from "vitest";

import { displayPositionToIcrs } from "../stellar/coordinates";
import {
  DESI_EDR_ATLAS_FRAME,
  desiEdrTracerToAtlasPosition,
  redshiftToLookbackTimeGyr,
} from "./cosmologicalSurveyCoordinates";

describe("L10 cosmological survey coordinates", () => {
  it("preserves the catalogue ICRS direction while using the source comoving radius", () => {
    const projected = desiEdrTracerToAtlasPosition({
      raDegrees: 218.13,
      decDegrees: 36.109,
      redshift: 0.8,
      xGlyr: -2.1,
      yGlyr: -1.65,
      zGlyr: 1.95,
    });
    const icrs = displayPositionToIcrs(projected.position);
    expect(icrs.raDegrees).toBeCloseTo(218.13, 6);
    expect(icrs.decDegrees).toBeCloseTo(36.109, 6);
    expect(projected.comovingDistanceMpc).toBeGreaterThan(900);
    expect(projected.lookbackTimeGyr).toBeCloseTo(7.04, 1);
    expect(projected.lookbackCosmologyId).toBe("planck-2018-base-lcdm-v1");
    expect(DESI_EDR_ATLAS_FRAME.sourceCartesianIsObserved).toBe(false);
  });

  it("maps redshift to a monotonic model-derived lookback time", () => {
    expect(redshiftToLookbackTimeGyr(0)).toBe(0);
    expect(redshiftToLookbackTimeGyr(0.5)).toBeCloseTo(5.21, 1);
    expect(redshiftToLookbackTimeGyr(1)).toBeCloseTo(7.95, 1);
    expect(redshiftToLookbackTimeGyr(3.5)).toBeCloseTo(12, 1);
    expect(() => redshiftToLookbackTimeGyr(-0.1)).toThrow(/non-negative/);
  });
});
