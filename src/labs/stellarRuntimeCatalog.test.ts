import { describe, expect, it } from "vitest";

import { readFlightSnapshot } from "../engine/state/urlState";
import { materializeCataloguedExoplanetSystem } from "../features/stellar/cataloguedExoplanetSystem";
import { CONSTELLATION_STELLAR_OBJECTS } from "../features/cosmos/constellationCatalog";
import { CONSTELLATION_FIGURE_STELLAR_OBJECTS } from "../features/cosmos/constellationSkyFigures";
import {
  getInitialCataloguedSystemId,
  getInitialStellarRuntimeObjects,
} from "./stellarRuntimeCatalog";

describe("initial stellar runtime catalogue", () => {
  it("restores explicitly loaded planets even when their system is built in", () => {
    const view = "?p=1,2,3&q=0,0,0,1&s=1&target=gaia-proxima-centauri";
    const host = "&hosts=local-group,milky-way,solar-neighbourhood,alpha-centauri";
    expect(getInitialCataloguedSystemId(readFlightSnapshot(view + host))).toBeUndefined();
    for (const camera of [host, "&host=sun"]) {
      const snapshot = readFlightSnapshot(view + camera + "&catalogSystem=alpha-centauri");
      const id = getInitialCataloguedSystemId(snapshot);
      expect(id).toBe("alpha-centauri");
      const system = materializeCataloguedExoplanetSystem(id!)!;
      expect(system.planets.map((planet) => planet.orbitCentreId)).toEqual([
        "gaia-proxima-centauri",
        "gaia-proxima-centauri",
      ]);
    }
  });

  it("retains the host fallback for older links to catalogue-only systems", () => {
    const snapshot = readFlightSnapshot("?p=1,2,3&q=0,0,0,1&s=1&host=msc-system");
    expect(getInitialCataloguedSystemId(snapshot)).toBe("msc-system");
  });

  it("materializes canonical figure vertices without legacy named duplicates", () => {
    const runtimeObjects = getInitialStellarRuntimeObjects();
    const runtimeIds = new Set(runtimeObjects.map((object) => object.id));

    expect(runtimeObjects).toHaveLength(CONSTELLATION_FIGURE_STELLAR_OBJECTS.length);
    expect(CONSTELLATION_STELLAR_OBJECTS).toHaveLength(19);
    expect(CONSTELLATION_STELLAR_OBJECTS.every((object) => !runtimeIds.has(object.id))).toBe(true);
  });
});
