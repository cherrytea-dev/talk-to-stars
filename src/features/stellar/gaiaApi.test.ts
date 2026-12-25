import { describe, expect, it, vi } from "vitest";

import snapshot from "../../../public/catalog/gaia-dr4/sources.json";
import {
  fetchGaiaSource,
  gaiaApiSourceToStellarObject,
  gaiaTileRecordToStellarObject,
} from "./gaiaApi";

it("resolves a changed DR4 identifier locally through its stable DR3 address", async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify(snapshot)));
  vi.stubGlobal("fetch", fetcher);
  try {
    const source = await fetchGaiaSource("4472832130942575872");
    expect(source).toMatchObject({
      sourceId: "4472832130942575872",
      designation: "Gaia DR4 4472832822427129472",
      parallaxMas: 546.9887,
      dr4DataProduct: "nearest_stars_dynamics",
    });
    expect(gaiaApiSourceToStellarObject(source!)).toMatchObject({
      id: "gaia-catalog-4472832130942575872",
      catalogLabel: "Gaia DR4",
    });
    expect(fetcher.mock.calls).toEqual([["/catalog/gaia-dr4/sources.json"]]);
  } finally {
    vi.unstubAllGlobals();
  }
});

describe("gaiaApiSourceToStellarObject", () => {
  it("creates a selectable stellar record with safe fallbacks", () => {
    const object = gaiaApiSourceToStellarObject({
      sourceId: "1234567890123456789",
      designation: "Gaia DR3 1234567890123456789",
      raDegrees: 12,
      decDegrees: -3,
      parallaxMas: 20,
      parallaxErrorMas: null,
      apparentMagnitudeG: null,
      bpRp: null,
      temperatureKelvin: null,
    });

    expect(object.id).toBe("gaia-catalog-1234567890123456789");
    expect(object.parallaxMas).toBe(20);
    expect(object.apparentMagnitudeG).toBe(15);
    expect(object.summary).toContain("on demand");
  });
});

describe("gaiaTileRecordToStellarObject", () => {
  it("preserves the catalogue astrometry used by the rendered point", () => {
    const object = gaiaTileRecordToStellarObject([
      "2635476908753563008",
      1,
      2,
      3,
      346.626375,
      -5.043461,
      80.45,
      0.12,
      null,
      null,
      null,
      15.6451,
      4.2,
      2566,
      69,
      -56,
      1.01,
    ]);

    expect(object.id).toBe("gaia-catalog-2635476908753563008");
    expect(object.raDegrees).toBe(346.626375);
    expect(object.parallaxMas).toBe(80.45);
    expect(object.temperatureKelvin).toBe(2566);
  });
});
