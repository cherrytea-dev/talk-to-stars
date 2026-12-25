import { describe, expect, it } from "vitest";

import { CONSTELLATION_STELLAR_OBJECTS } from "../features/cosmos/constellationCatalog";
import { CONSTELLATION_FIGURE_STELLAR_OBJECTS } from "../features/cosmos/constellationSkyFigures";
import { getInitialStellarRuntimeObjects } from "./stellarRuntimeCatalog";

describe("initial stellar runtime catalogue", () => {
  it("materializes canonical figure vertices without legacy named duplicates", () => {
    const runtimeObjects = getInitialStellarRuntimeObjects();
    const runtimeIds = new Set(runtimeObjects.map((object) => object.id));

    expect(runtimeObjects).toHaveLength(CONSTELLATION_FIGURE_STELLAR_OBJECTS.length);
    expect(CONSTELLATION_STELLAR_OBJECTS).toHaveLength(19);
    expect(CONSTELLATION_STELLAR_OBJECTS.every((object) => !runtimeIds.has(object.id))).toBe(true);
  });
});
