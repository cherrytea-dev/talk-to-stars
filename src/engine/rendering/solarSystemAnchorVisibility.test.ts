import { describe, expect, it } from "vitest";

import { getSolarSystemAnchorVisibility } from "./solarSystemAnchorVisibility";

describe("Solar System anchor visibility", () => {
  it("shows the collapsed Solar System marker at stellar and galactic scales", () => {
    expect(getSolarSystemAnchorVisibility("stellar", true)).toEqual({
      marker: true,
      halo: true,
    });
    expect(getSolarSystemAnchorVisibility("galactic", false)).toEqual({
      marker: true,
      halo: false,
    });
  });

  it("hides both marker layers at every extragalactic scale", () => {
    for (const level of [
      "local-group",
      "local-volume",
      "galaxy-cluster",
      "supercluster-basin",
      "nearby-cosmic-web",
      "cosmological-survey",
      "observable-universe",
    ] as const) {
      for (const visualMode of [true, false]) {
        expect(getSolarSystemAnchorVisibility(level, visualMode)).toEqual({
          marker: false,
          halo: false,
        });
      }
    }
  });

  it("hides the catalogue marker at every local level in both modes", () => {
    for (const level of ["body", "planetary", "solar"] as const) {
      for (const visualMode of [true, false]) {
        expect(getSolarSystemAnchorVisibility(level, visualMode)).toEqual({
          marker: false,
          halo: false,
        });
      }
    }
  });
});
