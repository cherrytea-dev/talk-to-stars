import { describe, expect, it } from "vitest";

import { displayPositionToIcrs } from "../stellar/coordinates";
import {
  galacticComovingMpcToDisplay,
  PLANCK_2018_BASE_LCDM,
  SPEED_OF_LIGHT_KM_PER_SECOND,
  TWO_MRS_ATLAS_FRAME,
  twoMrsCzToComovingDistanceMpc,
  twoMrsTracerToAtlasPosition,
} from "./nearbyCosmicWebCoordinates";

describe("L9 nearby cosmic web coordinates", () => {
  it("pins the Planck 2018 flat base-Lambda-CDM projection", () => {
    expect(PLANCK_2018_BASE_LCDM).toEqual({
      id: "planck-2018-base-lcdm-v1",
      model: "flat-lambda-cdm",
      hubbleConstantKmPerSecondPerMpc: 67.4,
      matterDensityParameter: 0.315,
      darkEnergyDensityParameter: 0.685,
      sourceDoi: "10.1051/0004-6361/201833910",
    });
    expect(TWO_MRS_ATLAS_FRAME).toMatchObject({
      radialInput: "solar-system-barycentric-cz",
      cosmologyId: PLANCK_2018_BASE_LCDM.id,
      peculiarVelocityCorrectionId: null,
      nonPositiveCzPolicy: "catalogued-but-not-spatially-positioned",
    });
  });

  it("matches reference comoving distances across the 2MRS redshift range", () => {
    expect(twoMrsCzToComovingDistanceMpc(SPEED_OF_LIGHT_KM_PER_SECOND * 0.01)).toBeCloseTo(
      44.3743088623,
      8,
    );
    expect(twoMrsCzToComovingDistanceMpc(SPEED_OF_LIGHT_KM_PER_SECOND * 0.1)).toBeCloseTo(
      434.1109946355,
      8,
    );
    expect(twoMrsCzToComovingDistanceMpc(51_864)).toBeCloseTo(737.231800848, 8);
  });

  it("does not invent a Hubble-flow distance for missing or non-positive cz", () => {
    expect(twoMrsCzToComovingDistanceMpc(null)).toBeNull();
    expect(twoMrsCzToComovingDistanceMpc(0)).toBeNull();
    expect(twoMrsCzToComovingDistanceMpc(-300)).toBeNull();
    expect(() => twoMrsCzToComovingDistanceMpc(Number.NaN)).toThrow("2MRS cz must be finite");
  });

  it("aligns Galactic directions with the renderer ECLIPJ2000 frame", () => {
    const galacticCentre = displayPositionToIcrs(galacticComovingMpcToDisplay(0, 0, 1));
    expect(galacticCentre.raDegrees).toBeCloseTo(266.405, 2);
    expect(galacticCentre.decDegrees).toBeCloseTo(-28.936, 2);
    expect(galacticCentre.distanceParsecs).toBeCloseTo(1_000_000, 3);

    const galacticNorth = displayPositionToIcrs(galacticComovingMpcToDisplay(0, 90, 1));
    expect(galacticNorth.raDegrees).toBeCloseTo(192.859, 2);
    expect(galacticNorth.decDegrees).toBeCloseTo(27.128, 2);
  });

  it("returns a provenance-bearing Atlas position without changing the tracer", () => {
    const tracer = {
      galacticLongitudeDegrees: 180,
      galacticLatitudeDegrees: 5,
      czKmPerSecond: 5_000,
    } as const;
    const projected = twoMrsTracerToAtlasPosition(tracer);

    expect(projected).not.toBeNull();
    expect(projected).toMatchObject({
      cosmologyId: PLANCK_2018_BASE_LCDM.id,
      peculiarVelocityCorrectionId: null,
      redshift: 5_000 / SPEED_OF_LIGHT_KM_PER_SECOND,
    });
    expect(projected?.position.length()).toBeGreaterThan(0);
    expect(tracer.czKmPerSecond).toBe(5_000);
    expect(
      twoMrsTracerToAtlasPosition({
        galacticLongitudeDegrees: 180,
        galacticLatitudeDegrees: 5,
        czKmPerSecond: -300,
      }),
    ).toBeNull();
  });

  it("rejects invalid coordinates and non-flat v1 cosmologies", () => {
    expect(() => galacticComovingMpcToDisplay(0, 91, 1)).toThrow("Galactic latitude");
    expect(() => galacticComovingMpcToDisplay(0, 0, -1)).toThrow("Comoving distance");
    expect(() =>
      twoMrsCzToComovingDistanceMpc(1_000, {
        ...PLANCK_2018_BASE_LCDM,
        darkEnergyDensityParameter: 0.7,
      }),
    ).toThrow("spatially flat");
  });
});
