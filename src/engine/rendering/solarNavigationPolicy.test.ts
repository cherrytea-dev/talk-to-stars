import { describe, expect, it } from "vitest";

import { arrivalDistanceForRadius } from "../camera/flightMath";
import { SOLAR_OBJECTS_BY_ID } from "../../features/solar/solarCatalog";
import { getSolarFigureBoundingRadius } from "../../features/solar/solarFigureCatalog";
import { getDisplayRadius, getReadableRadius } from "../../features/solar/solarScale";
import {
  getSolarArrivalDistance,
  getSolarCameraClearanceDistance,
  getSolarSelectionTransitionAction,
} from "./solarNavigationPolicy";

describe("cross-level Solar System navigation policy", () => {
  it("preserves a minor-moon destination across L6 through L3 until L2 becomes visible", () => {
    const destination = SOLAR_OBJECTS_BY_ID.get("s-2004-s7")!;
    expect(destination.type).toBe("moon");

    for (const atlasLevel of ["local-volume", "local-group", "galactic", "stellar"] as const) {
      expect(
        getSolarSelectionTransitionAction({
          atlasLevel,
          localStellarSystemId: "sun",
          selectedSolarId: destination.id,
          navigationTargetId: destination.id,
        }),
      ).toBe("preserve");
    }

    expect(
      getSolarSelectionTransitionAction({
        atlasLevel: "solar",
        localStellarSystemId: "sun",
        selectedSolarId: destination.id,
        navigationTargetId: destination.id,
      }),
    ).toBe("preserve");
  });

  it("keeps the Sun stable and collapses only a non-navigating hidden solar selection", () => {
    expect(
      getSolarSelectionTransitionAction({
        atlasLevel: "local-volume",
        localStellarSystemId: "sun",
        selectedSolarId: "sun",
        navigationTargetId: null,
      }),
    ).toBe("preserve");
    expect(
      getSolarSelectionTransitionAction({
        atlasLevel: "local-group",
        localStellarSystemId: "sun",
        selectedSolarId: "jupiter",
        navigationTargetId: null,
      }),
    ).toBe("select-sun");
  });

  it("derives Sun camera clearance from its canonical radius, not its distant marker size", () => {
    const sun = SOLAR_OBJECTS_BY_ID.get("sun")!;
    const canonicalRadius = getDisplayRadius(sun, "overview");
    const distantVisualRadius = getReadableRadius(canonicalRadius, 2_500_000_000, 62, 800, 8);
    const clearance = getSolarCameraClearanceDistance(sun, "overview");
    const arrival = arrivalDistanceForRadius(canonicalRadius, false);

    expect(distantVisualRadius).toBeGreaterThan(10_000_000);
    expect(clearance).toBeCloseTo(canonicalRadius * 1.03, 12);
    expect(clearance).toBeLessThan(arrival);
  });

  it("keeps camera clearance outside an oblate planet's equator", () => {
    const saturn = SOLAR_OBJECTS_BY_ID.get("saturn")!;

    expect(getSolarCameraClearanceDistance(saturn, "true")).toBeCloseTo(
      (60_268 / 1_000_000) * 1.03,
      12,
    );
  });

  it.each(["moon", "europa", "xiangliu"])("frames %s by its own size in either mode", (id) => {
    const moon = SOLAR_OBJECTS_BY_ID.get(id)!;
    for (const mode of ["overview", "true"] as const) {
      const radius = getSolarFigureBoundingRadius(moon, getDisplayRadius(moon, mode));
      expect(getSolarArrivalDistance(moon, mode)).toBeCloseTo(
        radius * (mode === "true" ? 6 : 5),
        12,
      );
    }
  });
});
