import { describe, expect, it } from "vitest";
import {
  buildGlobalNavigatorSearchTree,
  getNavigatorEntityTypeLabel,
  searchGlobalNavigatorTree,
} from "../../catalog/globalNavigatorSearch";
import { buildNavigatorTree } from "../../catalog/navigatorTree";
import { getImmediateCentreIdForObject } from "../celestial/celestialTopologySelectors";
import { CURRENT_CELESTIAL_TOPOLOGY_REGISTRY as registry } from "../celestial/currentCelestialTopologyRegistry";
import {
  getAllCurrentExoplanets,
  getCurrentStellarSystemForObject,
  getCurrentSystemAnchorObjectId,
  getCurrentSystemExomoons,
  getCurrentSystemLightVisibility,
  getCurrentSystemStars,
  isPlanetarySystemRoot,
} from "../celestial/currentCelestialSystemSelectors";
import { AU_DISPLAY_UNITS } from "../solar/solarUnits";
import { EXOMOON_SYSTEMS, STORM_58, STORM_58_MOONS } from "./exomoonCatalog";
import { getExoplanetOffset, getExoplanetRadiusDisplayUnits } from "./stellarSystemCatalog";

describe("planetary satellite hierarchy", () => {
  it("uses topology membership in Navigator and preserves the parent frame of nested systems", () => {
    expect(registry.systemsById.get("earth-system")?.rootNodeId).toBe("earth");
    expect(isPlanetarySystemRoot("earth-system")).toBe(false);
    for (const { host, moons } of EXOMOON_SYSTEMS) {
      expect(isPlanetarySystemRoot(host.id)).toBe(true);
      expect(getCurrentSystemExomoons(host.id)).toEqual(moons);
      const [root] = buildNavigatorTree("solar", "key", [], host.id);
      expect(root.children.map((node) => "entity" in node && node.entity.id)).toEqual(
        moons.map(({ id }) => id),
      );
    }
  });
});

describe("STORM 58 transit hypothesis", () => {
  it("uses a planetary root with three candidate satellites outside the confirmed catalogue", () => {
    const topology = registry.systemsById.get(STORM_58.id)!;
    expect(topology.nodes.map((node) => node.kind === "body" && node.bodyKind)).toEqual([
      "planet",
      "moon",
      "moon",
      "moon",
    ]);
    expect(getCurrentSystemAnchorObjectId(STORM_58.id)).toBe(STORM_58.id);
    expect(getCurrentSystemStars(STORM_58.id)).toEqual([]);
    expect(getCurrentSystemLightVisibility(STORM_58.id)).toEqual({
      sun: false,
      componentIds: [STORM_58.id],
    });
    expect(topology.orbits).toHaveLength(3);
    for (const moon of STORM_58_MOONS) {
      expect(getCurrentStellarSystemForObject(moon.id)).toBe(STORM_58);
      expect(getImmediateCentreIdForObject(registry, moon.id)).toBe(STORM_58.id);
      expect(topology.orbits.find((orbit) => orbit.orbiterId === moon.id)).toMatchObject({
        binding: "candidate",
        basis: "modelled",
        sourceId: moon.sourceUrl,
      });
    }
    expect(getAllCurrentExoplanets().some((body) => body.systemId === STORM_58.id)).toBe(false);
  });

  it("preserves the Table 2 fits and completes each model orbit outside the host", () => {
    expect(
      STORM_58_MOONS.map((m) => [m.radiusEarth, m.orbitalPeriodDays, m.semimajorAxisAu]),
    ).toEqual([
      [4.56, 0.81707, 0.00344],
      [6.52, 1.64, 0.0056],
      [8.88, 2.81, 0.008],
    ]);
    expect(STORM_58_MOONS[0].alternativePeriods).toEqual([1.2256, 2.4512]);
    for (const moon of STORM_58_MOONS) {
      const time = Date.UTC(2026, 11, 22);
      const offset = getExoplanetOffset(moon, time);
      expect(offset.length()).toBeCloseTo(moon.semimajorAxisAu * AU_DISPLAY_UNITS, 8);
      expect(offset.length()).toBeGreaterThan(
        getExoplanetRadiusDisplayUnits(STORM_58) + getExoplanetRadiusDisplayUnits(moon),
      );
      expect(
        offset.distanceTo(getExoplanetOffset(moon, time + moon.orbitalPeriodDays * 86400000)),
      ).toBeLessThan(1e-8);
    }
  });

  it("finds all three candidates from home and inside the system without confirmed labels", () => {
    for (const host of ["sun", STORM_58.id]) {
      const tree = buildGlobalNavigatorSearchTree("solar", "all", [], host);
      for (const query of ["экзолуны", "exomoon"]) {
        const found = searchGlobalNavigatorTree(tree, query);
        expect(found.map(({ node }) => node.entity.id)).toEqual(STORM_58_MOONS.map((m) => m.id));
        for (const { node } of found)
          expect(getNavigatorEntityTypeLabel(node.entity)).toBe("Exomoon candidate");
      }
      expect(
        searchGlobalNavigatorTree(tree, "confirmed exoplanet").some(({ node }) =>
          node.entity.id.startsWith("storm-58"),
        ),
      ).toBe(false);
    }
    const [root] = buildNavigatorTree("solar", "key", [], STORM_58.id);
    expect(root.label).toBe("STORM 58");
    expect(root.children.map((node) => node.label)).toEqual(STORM_58_MOONS.map((m) => m.name));
  });
});
