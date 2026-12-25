import { describe, expect, it } from "vitest";

import {
  comovingDistanceMpcToRedshift,
  createObservableUniverseRadialCoordinate,
  getCosmicAgeGyr,
  getParticleHorizonMpc,
  L11_OBSERVER_EVENT,
  lookbackTimeGyrToRedshift,
  PLANCK_2018_L11_COSMOLOGY,
  PLANCK_2018_LAST_SCATTERING_EVENT,
  redshiftToComovingDistanceMpc,
  redshiftToLookbackTimeGyr,
} from "./observableUniverseCoordinates";

describe("L11 observable-universe coordinates", () => {
  it("anchors every radial mode to one immutable observer event", () => {
    const modes = ["redshift", "lookback-time", "comoving-distance"] as const;
    const coordinates = modes.map((mode) => createObservableUniverseRadialCoordinate(1, mode));

    expect(L11_OBSERVER_EVENT).toMatchObject({
      frame: "observer-centred-past-light-cone",
      scaleFactor: 1,
      redshift: 0,
      cosmologyId: PLANCK_2018_L11_COSMOLOGY.id,
    });
    expect(new Set(coordinates.map(({ observerEventId }) => observerEventId))).toEqual(
      new Set([L11_OBSERVER_EVENT.id]),
    );
    expect(new Set(coordinates.map(({ redshift }) => redshift))).toEqual(new Set([1]));
    expect(coordinates.map(({ displayUnit }) => displayUnit)).toEqual(["z", "Gyr", "Mpc"]);
  });

  it("reproduces the published Planck last-scattering distance", () => {
    const distance = redshiftToComovingDistanceMpc(PLANCK_2018_LAST_SCATTERING_EVENT.redshift);
    expect(
      Math.abs(distance - PLANCK_2018_LAST_SCATTERING_EVENT.referenceComovingDistanceMpc),
    ).toBeLessThan(25);
    expect(redshiftToLookbackTimeGyr(PLANCK_2018_LAST_SCATTERING_EVENT.redshift)).toBeGreaterThan(
      13.79,
    );
  });

  it("derives a finite age and particle horizon from the radiation-aware model", () => {
    expect(getCosmicAgeGyr()).toBeCloseTo(13.797, 2);
    expect(getParticleHorizonMpc()).toBeGreaterThan(14_000);
    expect(getParticleHorizonMpc()).toBeLessThan(14_500);
  });

  it("round-trips redshift through both alternate radial coordinates", () => {
    for (const redshift of [0.01, 0.5, 3.5, 1089.92]) {
      expect(comovingDistanceMpcToRedshift(redshiftToComovingDistanceMpc(redshift))).toBeCloseTo(
        redshift,
        7,
      );
      expect(lookbackTimeGyrToRedshift(redshiftToLookbackTimeGyr(redshift))).toBeCloseTo(
        redshift,
        6,
      );
    }
  });

  it("rejects values outside the observable radial domain", () => {
    expect(() => redshiftToComovingDistanceMpc(-1)).toThrow(/Redshift/);
    expect(() => comovingDistanceMpcToRedshift(getParticleHorizonMpc())).toThrow(
      /particle horizon/,
    );
    expect(() => lookbackTimeGyrToRedshift(getCosmicAgeGyr())).toThrow(/younger/);
  });
});
