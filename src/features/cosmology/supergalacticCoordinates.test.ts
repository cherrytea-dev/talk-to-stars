import { describe, expect, it } from "vitest";

import { displayPositionToIcrs } from "../stellar/coordinates";
import { supergalacticMpcHToDisplay } from "./supergalacticCoordinates";

describe("supergalactic coordinates", () => {
  it("maps the published CF4 Laniakea attractor to its equatorial direction", () => {
    const position = supergalacticMpcHToDisplay(-62, -8, 39, 0.74);
    const equatorial = displayPositionToIcrs(position);

    expect(equatorial.raDegrees).toBeCloseTo(263, 0);
    expect(equatorial.decDegrees).toBeCloseTo(-39, 0);
    expect(equatorial.distanceParsecs / 1_000_000).toBeCloseTo(99.5, 0);
  });

  it("keeps the Sun at the supergalactic origin", () => {
    expect(supergalacticMpcHToDisplay(0, 0, 0, 0.74).length()).toBe(0);
  });
});
