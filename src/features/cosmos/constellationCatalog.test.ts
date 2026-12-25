import { describe, expect, it } from "vitest";

import { createAtlasHostChain } from "../atlas/atlasHostChain";
import {
  areConstellationLayersAvailable,
  CONSTELLATIONS,
  CONSTELLATIONS_BY_ID,
  CONSTELLATION_STELLAR_OBJECTS,
  getConstellationFiguresVisible,
  getConstellationFigureSegments,
  getConstellationStarPosition,
} from "./constellationCatalog";

describe("constellation catalogue", () => {
  it("ships named figures with stable catalogue star identities", () => {
    expect(CONSTELLATIONS.map((item) => item.id)).toEqual(["orion", "sagittarius", "ursa-major"]);
    expect(CONSTELLATIONS.every((item) => item.stars.length > 0 && item.figure.length > 0)).toBe(
      true,
    );
    expect(CONSTELLATIONS[0].stars.every((star) => star.catalogueId.startsWith("hip-"))).toBe(true);
  });

  it("keeps figure endpoints in measured 3D positions rather than a sky shell", () => {
    const orion = CONSTELLATIONS_BY_ID.get("orion")!;
    const segments = getConstellationFigureSegments(orion);
    const betelgeuse = getConstellationStarPosition(orion.stars[0]);
    const rigel = getConstellationStarPosition(orion.stars[7]);

    expect(segments).toHaveLength(orion.figure.length);
    expect(segments[0].fromPosition.length()).toBeGreaterThan(0);
    expect(betelgeuse.distanceTo(rigel)).toBeGreaterThan(0);
    expect(betelgeuse.length() / rigel.length()).not.toBeCloseTo(1, 2);
  });

  it("exposes figure stars through the ordinary stellar object contract", () => {
    expect(CONSTELLATION_STELLAR_OBJECTS).toHaveLength(
      CONSTELLATIONS.reduce((total, item) => total + item.stars.length, 0),
    );
    expect(CONSTELLATION_STELLAR_OBJECTS[0]).toMatchObject({
      id: "orion-betelgeuse",
      sourceId: "HIP-27989",
      name: "Betelgeuse",
      catalogLabel: "Hipparcos New Reduction (I/311)",
    });
  });

  it.each([
    ["solar", true, true, true],
    ["stellar", false, true, true],
    ["galactic", false, true, true],
    ["planetary", true, true, true],
    ["body", true, true, true],
    ["solar", false, true, false],
    ["planetary", false, true, false],
    ["body", false, true, false],
    ["local-group", true, true, false],
    ["solar", true, false, false],
    ["stellar", false, false, false],
  ] as const)(
    "sets figure visibility at %s with solar host=%s and enabled=%s to %s",
    (level, solarHost, enabled, visible) => {
      const host = createAtlasHostChain({ stellarSystemId: solarHost ? "sun" : "alpha-centauri" });
      expect(getConstellationFiguresVisible(level, host, enabled)).toBe(visible);
    },
  );

  it("hides sky controls and figures inside an external local structure", () => {
    const host = createAtlasHostChain({ localStructureId: "crab-nebula" });
    expect(areConstellationLayersAvailable("solar", host)).toBe(false);
    expect(getConstellationFiguresVisible("solar", host, true)).toBe(false);
    expect(areConstellationLayersAvailable("stellar", host)).toBe(true);
  });
});
