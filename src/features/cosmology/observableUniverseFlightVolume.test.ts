import { describe, expect, it } from "vitest";

import { buildObservableUniverseFlightVolume } from "./observableUniverseFlightVolume";
import {
  L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC,
  L11_LAST_SCATTERING_DISTANCE_MPC,
  L11_REIONIZATION_MIDPOINT_DISTANCE_MPC,
} from "./observableUniverseTransition";

describe("model-derived L11 flight volume", () => {
  it("deterministically fills the deep-time radial intervals", () => {
    const first = buildObservableUniverseFlightVolume();
    const second = buildObservableUniverseFlightVolume();

    expect(first.wallPositionsMpc.length).toBeGreaterThan(300);
    expect(first.filamentPositionsMpc.length).toBeGreaterThan(3_000);
    expect(first.structurePositionsMpc.length).toBeGreaterThan(300);
    expect(first.earlyUniversePositionsMpc).toHaveLength(14_000 * 3);
    expect(first.filamentPositionsMpc).toEqual(second.filamentPositionsMpc);
    expect(first.structurePositionsMpc).toEqual(second.structurePositionsMpc);
    expectRadiusRange(
      first.structurePositionsMpc,
      L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC * 0.96,
      L11_REIONIZATION_MIDPOINT_DISTANCE_MPC,
    );
    // Filaments are a distributed point field with voids, not paired radial line vertices.
    expectRadiusRange(
      first.filamentPositionsMpc,
      L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC * 0.96,
      L11_REIONIZATION_MIDPOINT_DISTANCE_MPC,
    );
    expect(first.filamentColors).toHaveLength(first.filamentPositionsMpc.length);
    let innerBrightness = 0;
    let outerBrightness = 0;
    for (let offset = 0; offset < first.filamentPositionsMpc.length; offset += 3) {
      const radius = Math.hypot(...first.filamentPositionsMpc.slice(offset, offset + 3));
      if (radius < L11_REIONIZATION_MIDPOINT_DISTANCE_MPC * 0.88)
        innerBrightness = Math.max(innerBrightness, first.filamentColors[offset]);
      if (radius > L11_REIONIZATION_MIDPOINT_DISTANCE_MPC * 0.98)
        outerBrightness = Math.max(outerBrightness, first.filamentColors[offset]);
    }
    expect(innerBrightness).toBeGreaterThan(0.5);
    expect(outerBrightness).toBeLessThan(innerBrightness * 0.3);
    expectRadiusRange(
      first.earlyUniversePositionsMpc,
      L11_REIONIZATION_MIDPOINT_DISTANCE_MPC * 0.94,
      L11_LAST_SCATTERING_DISTANCE_MPC,
    );
  });
});

function expectRadiusRange(positions: Float32Array, minimum: number, maximum: number) {
  for (let index = 0; index < positions.length; index += 137 * 3) {
    const radius = Math.hypot(positions[index], positions[index + 1], positions[index + 2]);
    expect(radius).toBeGreaterThanOrEqual(minimum * 0.99999);
    expect(radius).toBeLessThanOrEqual(maximum * 1.00001);
  }
}
