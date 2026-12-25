import { describe, expect, it } from "vitest";

import { getStellarDistance } from "../stellar/stellarCatalog";
import {
  CONSTELLATION_FIGURE_STAR_RECORDS,
  CONSTELLATION_FIGURE_STAR_RECORDS_BY_ID,
  CONSTELLATION_FIGURE_STELLAR_OBJECTS,
  CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID,
  CONSTELLATION_SKY_FIGURES,
  CONSTELLATION_SKY_STARS,
  CONSTELLATION_SKY_STARS_BY_ID,
  CURATED_CONSTELLATION_FIGURE_IDS,
  getConstellationFigureMarkerStyle,
  getConstellationSkyStarPosition,
} from "./constellationSkyFigures";

describe("complete constellation sky figures", () => {
  it("contains one line figure for every IAU constellation", () => {
    expect(CONSTELLATION_SKY_FIGURES).toHaveLength(88);
    expect(new Set(CONSTELLATION_SKY_FIGURES.map((figure) => figure.id)).size).toBe(88);
    expect(CONSTELLATION_SKY_FIGURES.every((figure) => figure.segments.length > 0)).toBe(true);
  });

  it("keeps every figure endpoint tied to a compact 3D stellar record", () => {
    const endpointIds = new Set(
      CONSTELLATION_SKY_FIGURES.flatMap((figure) => figure.segments.flat()),
    );
    expect(endpointIds.size).toBeGreaterThan(650);
    expect(endpointIds.size).toBe(CONSTELLATION_SKY_STARS.length);
    expect([...endpointIds].every((id) => CONSTELLATION_SKY_STARS_BY_ID.has(id))).toBe(true);
    expect([...endpointIds].every((id) => CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.has(id))).toBe(
      true,
    );
    expect(
      CONSTELLATION_SKY_STARS.every((star) => getConstellationSkyStarPosition(star).length() > 0),
    ).toBe(true);
  });

  it("keeps the independent L2 figure-marker style stable", () => {
    const visualBright = getConstellationFigureMarkerStyle(0, true);
    const visualFaint = getConstellationFigureMarkerStyle(6, true);
    const scientificBright = getConstellationFigureMarkerStyle(0, false);
    const scientificFaint = getConstellationFigureMarkerStyle(6, false);

    expect(visualBright.diameterPixels).toBeCloseTo(4.18);
    expect(visualBright.opacity).toBe(1);
    expect(visualFaint.diameterPixels).toBeCloseTo(3.1);
    expect(visualFaint.opacity).toBeCloseTo(0.905);
    expect(scientificBright.diameterPixels).toBeCloseTo(3.32);
    expect(scientificBright.opacity).toBe(1);
    expect(scientificFaint.diameterPixels).toBeCloseTo(1.4);
    expect(scientificFaint.opacity).toBeCloseTo(0.45);
  });

  it("has one quality-controlled stellar record for every line vertex and no extras", () => {
    expect(CONSTELLATION_SKY_STARS).toHaveLength(691);
    expect(CONSTELLATION_FIGURE_STAR_RECORDS).toHaveLength(691);
    expect(CONSTELLATION_FIGURE_STELLAR_OBJECTS).toHaveLength(691);
    expect(
      CONSTELLATION_FIGURE_STELLAR_OBJECTS.every(
        (star) =>
          getStellarDistance(star).parsecs > 0 &&
          Number.isFinite(star.apparentMagnitudeG) &&
          Number.isFinite(star.bpRp),
      ),
    ).toBe(true);
  });

  it("never directly inverts a low-significance parallax", () => {
    expect(
      CONSTELLATION_FIGURE_STAR_RECORDS.filter(
        (entry) =>
          entry.distanceSource === "gaia-dr3-parallax" ||
          entry.distanceSource === "hipparcos-new-reduction",
      ).every((entry) => (entry.parallaxSignalToNoise ?? 0) >= 5),
    ).toBe(true);
    expect(
      CONSTELLATION_FIGURE_STAR_RECORDS.filter(
        (entry) => entry.distanceSource === "reviewed-distance-override",
      ),
    ).toHaveLength(6);
    expect(
      CONSTELLATION_FIGURE_STAR_RECORDS.filter(
        (entry) => entry.distanceSource === "gaia-edr3-photogeometric-distance",
      ),
    ).toHaveLength(4);
  });

  it("uses the reviewed double-star solution and scientific name for HIP 5165", () => {
    const betaPhoenicis = CONSTELLATION_FIGURE_STAR_RECORDS_BY_ID.get("hip-5165");
    expect(betaPhoenicis?.star.name).toBe("β Phe");
    expect(betaPhoenicis?.distanceSource).toBe("reviewed-distance-override");
    expect(betaPhoenicis?.star.parallaxMas).toBe(0.12);
    expect(betaPhoenicis?.star.parallaxErrorMas).toBe(14.62);
    expect(getStellarDistance(betaPhoenicis!.star).parsecs).toBeCloseTo(56.72, 2);
    expect(getStellarDistance(betaPhoenicis!.star).parsecs).toBeLessThan(100);
  });

  it("prefers IAU proper names, then Bayer/Flamsteed names, over catalogue IDs", () => {
    expect(CONSTELLATION_FIGURE_STAR_RECORDS_BY_ID.get("hip-14135")?.star.name).toBe("Menkar");
    expect(
      CONSTELLATION_FIGURE_STELLAR_OBJECTS.filter((star) => /^(?:HIP|Gaia DR3) /.test(star.name)),
    ).toHaveLength(0);
  });

  it("uses Stellarium's canonical western HIP topology for Leo", () => {
    const leo = CONSTELLATION_SKY_FIGURES.find((figure) => figure.id === "Leo");
    expect(leo?.segments).toContainEqual(["hip-57632", "hip-54879"]);
    expect(leo?.segments).toContainEqual(["hip-50583", "hip-50335"]);
  });

  it("keeps the curated navigable figures inside the complete sky set", () => {
    expect([...CURATED_CONSTELLATION_FIGURE_IDS]).toEqual(["Ori", "Sgr", "UMa"]);
    expect(
      [...CURATED_CONSTELLATION_FIGURE_IDS].every((id) =>
        CONSTELLATION_SKY_FIGURES.some((figure) => figure.id === id),
      ),
    ).toBe(true);
  });
});
