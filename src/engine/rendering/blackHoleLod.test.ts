import { describe, expect, it } from "vitest";
import { getBlackHoleLod, BLACK_HOLE_FLOW_OUTER_RADIUS_RS } from "./blackHoleLod";
import { getSelectionCursorVisualState } from "./selectionCursor";
import {
  GALACTIC_LANDMARKS_BY_ID,
  getGalacticLandmarkArrivalDistance,
  getGalacticLandmarkPhysicalRadius,
} from "../../features/cosmos/galacticLandmarks";

describe("Atlas black hole handoff", () => {
  const object = GALACTIC_LANDMARKS_BY_ID.get("sagittarius-a-star")!;
  const radius = getGalacticLandmarkPhysicalRadius(object);
  it("keeps the distant symbol and resolves the physical shadow on arrival", () => {
    expect(getBlackHoleLod(radius * 1e6, radius, 95, 900).resolvedOpacity).toBe(0);
    const arrival = getBlackHoleLod(getGalacticLandmarkArrivalDistance(object), radius, 95, 900);
    expect(arrival.resolvedOpacity).toBe(1);
    expect(arrival.markerOpacity).toBe(0);
    // The modelled flow and largest cursor pulse fit inside the arrival view.
    expect(
      getGalacticLandmarkArrivalDistance(object) * Math.tan((95 * Math.PI) / 360),
    ).toBeGreaterThan(radius * 15);
  });
  it("crossfades continuously without changing physical scale", () => {
    let previous = 0;
    for (let distanceRs = 600; distanceRs >= 30; distanceRs -= 5) {
      const lod = getBlackHoleLod(distanceRs * radius, radius, 95, 900);
      expect(lod.resolvedOpacity).toBeGreaterThanOrEqual(previous);
      expect(lod.markerOpacity + lod.resolvedOpacity).toBeCloseTo(1, 12);
      previous = lod.resolvedOpacity;
    }
    expect(getBlackHoleLod(300, 10, 95, 900)).toEqual(getBlackHoleLod(600, 20, 95, 900));
  });
  it("keeps even the smallest cursor pulse outside the entire physical flow", () => {
    const cursorRadius = radius * BLACK_HOLE_FLOW_OUTER_RADIUS_RS * 1.05 * 1.25;
    for (let ms = 0; ms < 2600; ms += 50) {
      expect(cursorRadius * getSelectionCursorVisualState(ms).scale).toBeGreaterThan(
        radius * BLACK_HOLE_FLOW_OUTER_RADIUS_RS,
      );
    }
    expect(getSelectionCursorVisualState(650)).not.toEqual(getSelectionCursorVisualState(1950));
  });
});
