import { describe, expect, it } from "vitest";

import {
  COSMIC_HISTORY_SHELL_DEFINITIONS,
  createCosmicHistoryShells,
} from "./observableUniverseHistory";

describe("L11 cosmic-history shell model", () => {
  it("bridges the accepted L10 pilot to Planck reionization and last scattering", () => {
    expect(COSMIC_HISTORY_SHELL_DEFINITIONS).toEqual([
      expect.objectContaining({ id: "desi-pilot-limit", redshift: 3.5 }),
      expect.objectContaining({ id: "planck-reionization-midpoint", redshift: 7.67 }),
      expect.objectContaining({ id: "planck-last-scattering", redshift: 1089.92 }),
    ]);
  });

  it("derives every radial value from one pinned cosmology", () => {
    const shells = createCosmicHistoryShells();
    expect(new Set(shells.map(({ cosmologyId }) => cosmologyId))).toEqual(
      new Set(["planck-2018-base-lcdm-radiation-v1"]),
    );
    expect(shells.every(({ provenance }) => provenance === "model-derived")).toBe(true);
    expect(
      shells.every(({ displaySemantics }) => displaySemantics === "informational-radial-guide"),
    ).toBe(true);
    for (let index = 1; index < shells.length; index += 1) {
      expect(shells[index].lookbackTimeGyr).toBeGreaterThan(shells[index - 1].lookbackTimeGyr);
      expect(shells[index].comovingDistanceMpc).toBeGreaterThan(
        shells[index - 1].comovingDistanceMpc,
      );
      expect(shells[index].cosmicAgeGyr).toBeLessThan(shells[index - 1].cosmicAgeGyr);
    }
  });

  it("keeps the L10 boundary a survey limit rather than a physical cosmic event", () => {
    const [surveyBoundary, reionization, lastScattering] = createCosmicHistoryShells();
    expect(surveyBoundary.kind).toBe("survey-boundary");
    expect(surveyBoundary.sourceDoi).toBeNull();
    expect(reionization.kind).toBe("reionization-reference");
    expect(reionization.cosmicAgeGyr).toBeGreaterThan(0.5);
    expect(reionization.cosmicAgeGyr).toBeLessThan(1);
    expect(lastScattering.kind).toBe("last-scattering");
    expect(lastScattering.cosmicAgeGyr).toBeLessThan(0.001);
  });
});
