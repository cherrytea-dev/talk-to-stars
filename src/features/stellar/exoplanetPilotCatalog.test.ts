import { describe, expect, it } from "vitest";

import { EXOPLANET_PILOT_PLANETS } from "./exoplanetPilotCatalog";

describe("representative exoplanet import pilot", () => {
  it("covers every visualization basis without duplicating an external record", () => {
    expect(EXOPLANET_PILOT_PLANETS).toHaveLength(4);
    expect(new Set(EXOPLANET_PILOT_PLANETS.map(({ externalId }) => externalId)).size).toBe(4);
    expect(
      new Set(EXOPLANET_PILOT_PLANETS.map(({ visualizationBasis }) => visualizationBasis)),
    ).toEqual(new Set(["real", "modelled", "illustrative"]));
  });

  it("retains the exact basis of each fallback independently", () => {
    const modelled = EXOPLANET_PILOT_PLANETS.find(({ name }) => name === "AU Mic d")!;
    const circular = EXOPLANET_PILOT_PLANETS.find(({ name }) => name === "GJ 887 d")!;
    const barycentric = EXOPLANET_PILOT_PLANETS.find(({ name }) => name === "eps Ind A b")!;

    expect(modelled).toMatchObject({
      semimajorAxisBasis: "modelled",
      orbitalPeriodBasis: "real",
      visualizationBasis: "modelled",
    });
    expect(circular).toMatchObject({
      eccentricity: 0,
      eccentricityBasis: "illustrative",
      visualizationBasis: "illustrative",
    });
    expect(barycentric).toMatchObject({
      orbitCentreKind: "stellar-component",
      orbitCentreBasis: "real",
      visualizationBasis: "real",
    });
  });
});
