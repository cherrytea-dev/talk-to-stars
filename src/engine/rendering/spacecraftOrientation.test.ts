import { describe, expect, it } from "vitest";
import { Vector3 } from "three/webgpu";

import { getEarthPointingOrientation } from "./spacecraftOrientation";

const NORTH = new Vector3(0, 1, 0);

describe("spacecraft orientation", () => {
  it("points the configured antenna axis exactly toward Earth", () => {
    const earthDirection = new Vector3(-4, 2, 7).normalize();
    const orientation = getEarthPointingOrientation({
      modelAntennaAxis: [0, 1, 0],
      modelReferenceAxis: [0, 0, 1],
      earthDirection,
      celestialNorth: NORTH,
    });

    const renderedAntenna = new Vector3(0, 1, 0).applyQuaternion(orientation);
    expect(renderedAntenna.dot(earthDirection)).toBeCloseTo(1, 10);
  });

  it("supports a different antenna axis for the Pioneer model", () => {
    const earthDirection = new Vector3(1, -3, -2).normalize();
    const orientation = getEarthPointingOrientation({
      modelAntennaAxis: [0, 0, -1],
      modelReferenceAxis: [0, 1, 0],
      earthDirection,
      celestialNorth: NORTH,
    });

    const renderedAntenna = new Vector3(0, 0, -1).applyQuaternion(orientation);
    expect(renderedAntenna.dot(earthDirection)).toBeCloseTo(1, 10);
  });

  it("uses celestial north to keep roll stable around the antenna axis", () => {
    const earthDirection = new Vector3(1, 0.2, -2).normalize();
    const orientation = getEarthPointingOrientation({
      modelAntennaAxis: [0, 1, 0],
      modelReferenceAxis: [0, 0, 1],
      earthDirection,
      celestialNorth: NORTH,
    });
    const expectedReference = NORTH.clone()
      .addScaledVector(earthDirection, -NORTH.dot(earthDirection))
      .normalize();
    const renderedReference = new Vector3(0, 0, 1).applyQuaternion(orientation);

    expect(renderedReference.dot(expectedReference)).toBeCloseTo(1, 10);
  });
});
