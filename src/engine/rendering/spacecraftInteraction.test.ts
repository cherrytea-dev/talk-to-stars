import { describe, expect, it } from "vitest";

import {
  getSpacecraftPickRadiusPixels,
  shouldEnableSpacecraftPicking,
} from "./spacecraftInteraction";

describe("spacecraft interaction", () => {
  it("gives the compact orbital observatories a touch-sized invisible hit area", () => {
    for (const id of ["iss", "hubble", "jwst"]) {
      expect(getSpacecraftPickRadiusPixels(id)).toBe(22);
    }
    expect(getSpacecraftPickRadiusPixels("voyager-1")).toBe(8);
  });

  it("keeps spacecraft selectable throughout the local Solar System levels", () => {
    for (const atlasLevel of ["body", "planetary", "solar"] as const) {
      expect(
        shouldEnableSpacecraftPicking({
          atlasLevel,
          humanMadeObjectsVisible: true,
          localStellarSystemId: "sun",
        }),
      ).toBe(true);
    }

    expect(
      shouldEnableSpacecraftPicking({
        atlasLevel: "stellar",
        humanMadeObjectsVisible: true,
        localStellarSystemId: "sun",
      }),
    ).toBe(false);
    expect(
      shouldEnableSpacecraftPicking({
        atlasLevel: "solar",
        humanMadeObjectsVisible: false,
        localStellarSystemId: "sun",
      }),
    ).toBe(false);
    expect(
      shouldEnableSpacecraftPicking({
        atlasLevel: "solar",
        humanMadeObjectsVisible: true,
        localStellarSystemId: "gaia-trappist-1",
      }),
    ).toBe(false);
  });
});
