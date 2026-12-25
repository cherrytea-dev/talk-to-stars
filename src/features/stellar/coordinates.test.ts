import { describe, expect, it } from "vitest";

import {
  displayPositionToIcrs,
  galacticCartesianParsecsToDisplay,
  icrsDistanceToDisplayPosition,
  icrsToDisplayPosition,
  icrsSkyOffsetToWorld,
  parallaxDistanceUncertaintyParsecs,
  parallaxMasToParsecs,
} from "./coordinates";

describe("stellar coordinate transforms", () => {
  it("transforms tangent offsets without translation or scaling at arbitrary sky anchors", () => {
    for (const [ra, dec] of [
      [0, 0],
      [90, 45],
      [266.416833, -29.007486],
      [359, -70],
    ]) {
      const offset = icrsSkyOffsetToWorld(0, 0, 1, ra, dec);
      const lineOfSight = icrsDistanceToDisplayPosition(ra, dec, 1).normalize();
      expect(offset.xAu).toBeCloseTo(lineOfSight.x, 12);
      expect(offset.yAu).toBeCloseTo(lineOfSight.y, 12);
      expect(offset.zAu).toBeCloseTo(lineOfSight.z, 12);
      const arbitrary = icrsSkyOffsetToWorld(3, -4, 12, ra, dec);
      expect(Math.hypot(arbitrary.xAu, arbitrary.yAu, arbitrary.zAu)).toBeCloseTo(13, 12);
    }
  });
  it("converts parallax to distance", () => {
    expect(parallaxMasToParsecs(100)).toBeCloseTo(10, 12);
    expect(parallaxDistanceUncertaintyParsecs(100, 0.2)).toBeCloseTo(0.02, 12);
  });

  it.each([
    [0, 0, 100],
    [217.392321472, -62.676075117, 768.066539187],
    [269.448502525, 4.739420051, 546.975939731],
    [43.269642477, 16.864373819, 260.98844068],
  ])("round-trips RA %s, Dec %s", (ra, dec, parallax) => {
    const result = displayPositionToIcrs(icrsToDisplayPosition(ra, dec, parallax));
    expect(result.raDegrees).toBeCloseTo(ra, 9);
    expect(result.decDegrees).toBeCloseTo(dec, 9);
    expect(result.distanceParsecs).toBeCloseTo(1_000 / parallax, 9);
  });

  it("rejects missing or negative parallaxes", () => {
    expect(() => parallaxMasToParsecs(0)).toThrow(RangeError);
    expect(() => parallaxMasToParsecs(-1)).toThrow(RangeError);
  });

  it("keeps Galactic Cartesian parsec distances through the frame rotation", () => {
    const centreDirection = galacticCartesianParsecsToDisplay(8_200, 0, 0);
    const northDirection = galacticCartesianParsecsToDisplay(0, 0, 1);
    expect(centreDirection.length() / northDirection.length()).toBeCloseTo(8_200, 6);
  });

  it("keeps the celestial basis right-handed instead of mirroring east and west", () => {
    const equinox = icrsDistanceToDisplayPosition(0, 0, 1).normalize();
    const raSixHours = icrsDistanceToDisplayPosition(90, 0, 1).normalize();
    const northPole = icrsDistanceToDisplayPosition(0, 90, 1).normalize();

    expect(equinox.clone().cross(raSixHours).dot(northPole)).toBeCloseTo(1, 12);
  });
});
