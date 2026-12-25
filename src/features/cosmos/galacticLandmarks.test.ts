import { describe, expect, it } from "vitest";

import {
  GALACTIC_LANDMARKS,
  GALACTIC_LANDMARKS_BY_ID,
  getGalacticLandmarkArrivalDistance,
  getGalacticLandmarkDistanceLightYears,
  getGalacticLandmarkPosition,
} from "./galacticLandmarks";

describe("Milky Way landmark catalogue", () => {
  it("distinguishes Sagittarius A from Sagittarius A*", () => {
    expect(GALACTIC_LANDMARKS_BY_ID.get("sagittarius-a")?.landmarkType).toBe("radio-complex");
    expect(GALACTIC_LANDMARKS_BY_ID.get("sagittarius-a-star")?.landmarkType).toBe("black-hole");
  });

  it("places both entries at the measured Galactic-centre direction", () => {
    const positions = GALACTIC_LANDMARKS.map((object) => getGalacticLandmarkPosition(object));
    expect(positions[0].distanceTo(positions[1])).toBeLessThan(1e-3);
    expect(getGalacticLandmarkDistanceLightYears(GALACTIC_LANDMARKS[0])).toBeCloseTo(27_000, -2);
  });

  it("approaches Sgr A* at a resolvable physical-shadow scale", () => {
    const object = GALACTIC_LANDMARKS_BY_ID.get("sagittarius-a-star");
    expect(object).toBeDefined();
    expect(getGalacticLandmarkArrivalDistance(object!)).toBeCloseTo(381, 5);
  });
});
