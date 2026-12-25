import { describe, expect, it } from "vitest";
import { Vector3 } from "three/webgpu";
import { getGalacticCentrePosition } from "../../features/cosmos/galacticReference";
import {
  DEFAULT_BLACK_HOLE_SETTINGS,
  BLACK_HOLE_REFERENCE_INCLINATION_DEGREES,
} from "./blackHolePhysics";
import { getBlackHoleReferenceOrientation } from "./blackHoleReferenceView";

describe("approved black-hole reference view", () => {
  it("keeps the selected f907e90 thin-disk exposure and the requested 85 degree start", () => {
    expect(DEFAULT_BLACK_HOLE_SETTINGS.flow).toBe("thin");
    expect(DEFAULT_BLACK_HOLE_SETTINGS.exposure).toBe(1.05);
    expect(BLACK_HOLE_REFERENCE_INCLINATION_DEGREES).toBe(85);
  });
  it("sets a fixed world pole 85 degrees from the Solar sightline", () => {
    const centre = getGalacticCentrePosition();
    const before = centre.clone();
    const pole = new Vector3(0, 1, 0).applyQuaternion(getBlackHoleReferenceOrientation(centre));
    const observer = centre.clone().negate().normalize();
    expect((pole.angleTo(observer) * 180) / Math.PI).toBeCloseTo(85, 10);
    expect(centre).toEqual(before);
    const scaledPole = new Vector3(0, 1, 0).applyQuaternion(
      getBlackHoleReferenceOrientation(centre.clone().multiplyScalar(3)),
    );
    expect(pole.distanceTo(scaledPole)).toBeLessThan(1e-12);
  });
});
