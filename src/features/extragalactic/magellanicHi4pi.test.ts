import { describe, expect, it } from "vitest";

import {
  MAGELLANIC_HI4PI_SAMPLES,
  MAGELLANIC_HI4PI_SNAPSHOT,
  magellanicStreamToGalacticCoordinates,
} from "./magellanicHi4pi";

describe("HI4PI Magellanic PPV dataset", () => {
  it("keeps the sampled FITS summary internally consistent", () => {
    expect(MAGELLANIC_HI4PI_SAMPLES).toHaveLength(MAGELLANIC_HI4PI_SNAPSHOT.summary.records);
    expect(MAGELLANIC_HI4PI_SNAPSHOT.summary.components).toEqual({
      bridge: 181,
      "lmc-envelope": 326,
      "smc-envelope": 280,
      stream: 1_511,
    });
  });

  it("reproduces the documented LMC and SMC directions", () => {
    const lmc = magellanicStreamToGalacticCoordinates(0, 2.42584);
    const smc = magellanicStreamToGalacticCoordinates(-15.3912, -11.5859);

    expect(lmc.longitudeDegrees).toBeCloseTo(280.4652, 2);
    expect(lmc.latitudeDegrees).toBeCloseTo(-32.8884, 2);
    expect(smc.longitudeDegrees).toBeCloseTo(302.8, 0);
    expect(smc.latitudeDegrees).toBeCloseTo(-44.3, 0);
  });

  it("preserves GSR velocity as a spectral coordinate", () => {
    expect(MAGELLANIC_HI4PI_SAMPLES.every((sample) => Number.isFinite(sample.velocityGsrKmS))).toBe(
      true,
    );
    expect(MAGELLANIC_HI4PI_SNAPSHOT.sampling.caveat).toContain("never converted into distance");
  });
});
