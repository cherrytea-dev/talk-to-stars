import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeSavedNavigatorTargets } from "../../catalog/savedNavigatorTargets";
import { KNOWN_STELLAR_SYSTEMS } from "../stellar/stellarSystemCatalog";
import { validateQueryDataset } from "./queryDataset";
import { confirmedPlanetCount, planetCountLabel } from "./systemPlanetCounts";

const dataset: unknown = JSON.parse(
  readFileSync(
    new URL("../../../public/catalog/query/planetary-systems-v1.json", import.meta.url),
    "utf8",
  ),
);
validateQueryDataset(dataset);
const systems = dataset.systems.filter((row) => row.id !== "sun");

describe("confirmed planet counts across Navigator and Object", () => {
  it("uses the combined query pack's exact nullable count for every exoplanet system", () => {
    expect(
      systems.filter(
        (row) => confirmedPlanetCount(row.id) !== row.catalogued_confirmed_planet_count,
      ),
    ).toEqual([]);
    const unresolved = systems.find((row) => row.catalogued_confirmed_planet_count === null)!;
    expect(planetCountLabel(unresolved.id)).toBe("confirmed count unknown");
    expect(planetCountLabel("not-in-catalogue")).toBeUndefined();
    expect(confirmedPlanetCount("constructor")).toBeUndefined();
  });

  it("refreshes old Saved labels for every shared curated system while retaining the target", () => {
    const shared = KNOWN_STELLAR_SYSTEMS.filter((s) => systems.some((row) => row.id === s.id));
    expect(shared.map((s) => s.name)).toEqual(
      expect.arrayContaining(["AU Mic", "GJ 887", "Alpha Centauri"]),
    );
    for (const { id, name } of shared) {
      const count = systems.find((row) => row.id === id)!.catalogued_confirmed_planet_count;
      const saved = {
        id,
        label: name,
        scope: "stellar",
        meta: "Stars · 0 confirmed planets",
        color: "red",
        breadcrumb: [],
        savedAt: 1,
      };
      const targets = decodeSavedNavigatorTargets(JSON.stringify([saved]));
      expect(targets).toEqual([
        { ...saved, meta: `Stars · ${count} confirmed ${count === 1 ? "planet" : "planets"}` },
      ]);
    }
  });
});
