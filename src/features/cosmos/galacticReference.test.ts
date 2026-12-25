import { Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";

import { getDistanceFromGalacticCentre, getGalacticCentrePosition } from "./galacticReference";

describe("Milky Way reference frame", () => {
  it("keeps L4 distance centred on the Galaxy rather than the Sun", () => {
    const centre = getGalacticCentrePosition();
    const radius = 950_000_000_000;
    const nearSide = centre.clone().add(new Vector3(radius, 0, 0));
    const farSide = centre.clone().add(new Vector3(-radius, 0, 0));

    expect(getDistanceFromGalacticCentre(nearSide)).toBeCloseTo(radius, 3);
    expect(getDistanceFromGalacticCentre(farSide)).toBeCloseTo(radius, 3);
    expect(nearSide.length()).not.toBeCloseTo(farSide.length(), 3);
  });
});
