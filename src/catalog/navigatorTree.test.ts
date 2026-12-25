import { gaiaBinaries } from "../features/compact-objects/gaiaDormant";
import { BLACK_HOLE_CATALOG } from "../features/cosmos/blackHoleCatalog";
import { describe, expect, it } from "vitest";

import {
  buildNavigatorTree,
  countNavigatorObjects,
  flattenNavigatorTree,
  getDefaultExpandedNavigatorIds,
  searchNavigatorTree,
} from "./navigatorTree";
import {
  materializeCataloguedExoplanetSystem,
  searchCataloguedExoplanetSystems,
} from "../features/stellar/cataloguedExoplanetSystem";

const additionalBinaries =
  gaiaBinaries.length + BLACK_HOLE_CATALOG.filter((hole) => hole.id.startsWith("xrb:")).length;

describe("navigator tree", () => {
  it("enriches a curated system with admitted planets in both local and stellar views", () => {
    const system = materializeCataloguedExoplanetSystem("alpha-centauri")!;
    for (const scope of ["solar", "stellar"] as const) {
      const tree = buildNavigatorTree(
        scope,
        "all",
        [],
        system.descriptor.id,
        false,
        [system.descriptor],
        [system],
      );
      const results = searchNavigatorTree(tree, "Proxima Cen b");
      expect(results.map((entry) => entry.node.entity.id)).toContain("nea:planet:proxima cen b");
      expect(
        searchNavigatorTree(tree, "Proxima Cen d").map((entry) => entry.node.entity.id),
      ).toContain("nea:planet:proxima cen d");
    }
  });

  it("finds Crab aliases under nebulae rather than the Galactic centre in Key and All", () => {
    for (const mode of ["key", "all"] as const) {
      const tree = buildNavigatorTree("milky-way", mode);
      for (const query of ["M1", "NGC 1952", "Крабовидная", "supernova remnant"]) {
        const result = searchNavigatorTree(tree, query).find(
          ({ node }) => node.entity.id === "crab-nebula",
        );
        expect(result?.breadcrumb).toEqual([
          "Milky Way",
          "Nebulae & supernova remnants",
          "Crab Nebula",
        ]);
      }
    }
  });
  it("adds a lazily searched exoplanet system without registering it manually", () => {
    const kelt = searchCataloguedExoplanetSystems("KELT-4")[0];
    const materialized = materializeCataloguedExoplanetSystem(kelt.id)!;
    const searchTree = buildNavigatorTree("stellar", "all", [], "sun", false, [kelt]);
    const [result] = searchNavigatorTree(searchTree, "KELT-4");

    expect(result.node.entity.id).toBe(kelt.id);
    const localTree = buildNavigatorTree(
      "solar",
      "all",
      [],
      kelt.id,
      false,
      [kelt],
      [materialized],
    );
    expect(searchNavigatorTree(localTree, "KELT-4 A b")[0]?.node.entity.name).toBe("KELT-4 A b");
    expect(
      searchNavigatorTree(localTree, "KELT-4 Ba").some(
        ({ node }) => node.entity.name === "KELT-4 Ba",
      ),
    ).toBe(true);
  });

  it("nests Jupiter's moons below the Solar System taxonomy", () => {
    const tree = buildNavigatorTree("solar", "all");
    const allExpanded = new Set<string>();
    const collect = (nodes: typeof tree) => {
      for (const node of nodes) {
        allExpanded.add(node.id);
        collect(node.children);
      }
    };
    collect(tree);

    const europa = flattenNavigatorTree(tree, allExpanded).find(
      (row) => row.node.kind === "object" && row.node.entity.id === "europa",
    );
    expect(europa?.breadcrumb).toEqual([
      "Solar System",
      "Planets",
      "Jupiter",
      "Major moons",
      "Europa",
    ]);
    const thiazzi = flattenNavigatorTree(tree, allExpanded).find(
      (row) => row.node.kind === "object" && row.node.entity.id === "thiazzi",
    );
    expect(thiazzi?.breadcrumb).toEqual([
      "Solar System",
      "Planets",
      "Saturn",
      "Minor moons",
      "Thiazzi",
    ]);
  });

  it("returns flat search results with a revealable breadcrumb", () => {
    const result = searchNavigatorTree(buildNavigatorTree("stellar", "all"), "TRAPPIST-1 e");
    expect(result).toHaveLength(1);
    expect(result[0].breadcrumb).toEqual([
      "Stellar neighbourhood",
      "Catalogue stars",
      "TRAPPIST-1",
      "Exoplanets",
      "TRAPPIST-1 e",
    ]);
    expect(result[0].ancestorIds.length).toBe(4);
  });

  it("exposes Kepler-16 as a binary system with a circumbinary planet", () => {
    const result = searchNavigatorTree(buildNavigatorTree("stellar", "all"), "Kepler-16 b");
    const planet = result.find(({ node }) => node.entity.id === "kepler-16-b-planet");
    expect(planet?.breadcrumb).toEqual([
      "Stellar neighbourhood",
      "Catalogue stars",
      "Kepler-16",
      "Exoplanets",
      "Kepler-16 b",
    ]);
  });

  it("represents a multiple-star destination by its system at L3", () => {
    const tree = buildNavigatorTree("stellar", "all");
    const result = searchNavigatorTree(tree, "Kepler-16 A");
    const allExpanded = new Set<string>();
    const collect = (nodes: typeof tree) => {
      for (const node of nodes) {
        allExpanded.add(node.id);
        collect(node.children);
      }
    };
    collect(tree);
    const visibleObjectIds = flattenNavigatorTree(tree, allExpanded)
      .filter((row) => row.node.kind === "object")
      .map((row) => (row.node.kind === "object" ? row.node.entity.id : ""));

    expect(result.map(({ node }) => node.entity.id)).toContain("kepler-16");
    expect(result.map(({ node }) => node.entity.id)).not.toContain("kepler-16-a");
    expect(result.map(({ node }) => node.entity.id)).not.toContain("kepler-16-b-star");
    expect(visibleObjectIds).toContain("kepler-16");
    expect(visibleObjectIds).not.toContain("kepler-16-a");
    expect(visibleObjectIds).not.toContain("kepler-16-b-star");
  });

  it("represents Proxima as part of one Alpha Centauri destination at L3", () => {
    const result = searchNavigatorTree(buildNavigatorTree("stellar", "all"), "Proxima Centauri");
    expect(result.map(({ node }) => node.entity.id)).toEqual(["alpha-centauri"]);
  });

  it("expands Alpha Centauri into three component stars at L2", () => {
    const tree = buildNavigatorTree("solar", "all", [], "alpha-centauri");
    const results = searchNavigatorTree(tree, "Centauri");

    expect(tree[0].label).toBe("Alpha Centauri");
    expect(tree[0]).toMatchObject({
      id: "solar:group:root",
      kind: "object",
      entity: { id: "alpha-centauri" },
    });
    expect(results.map(({ node }) => node.entity.id)).toEqual([
      "alpha-centauri",
      "alpha-centauri-a",
      "alpha-centauri-b",
      "gaia-proxima-centauri",
    ]);
  });

  it("compacts singleton UI groups without changing the catalog tree", () => {
    const tree = buildNavigatorTree("solar", "all");
    const allExpanded = new Set<string>();
    const collect = (nodes: typeof tree) => {
      for (const node of nodes) {
        allExpanded.add(node.id);
        collect(node.children);
      }
    };
    collect(tree);

    const canonicalRows = flattenNavigatorTree(tree, allExpanded);
    const compactRows = flattenNavigatorTree(tree, allExpanded, {
      compactSingletonGroups: true,
    });
    const canonicalSun = canonicalRows.find(
      (row) => row.node.kind === "object" && row.node.entity.id === "sun",
    );
    const compactSun = compactRows.find(
      (row) => row.node.kind === "object" && row.node.entity.id === "sun",
    );
    const compactMoon = compactRows.find(
      (row) => row.node.kind === "object" && row.node.entity.id === "moon",
    );
    const compactEuropa = compactRows.find(
      (row) => row.node.kind === "object" && row.node.entity.id === "europa",
    );

    expect(canonicalSun?.breadcrumb).toEqual(["Solar System", "Stars", "Sun"]);
    expect(compactSun?.breadcrumb).toEqual(["Solar System", "Sun"]);
    expect(compactMoon?.breadcrumb).toEqual(["Solar System", "Planets", "Earth", "Moon"]);
    expect(compactEuropa?.breadcrumb).toEqual([
      "Solar System",
      "Planets",
      "Jupiter",
      "Major moons",
      "Europa",
    ]);
    expect(tree[0].children[0].label).toBe("Stars");
  });

  it("uses one tree contract for L3-L5", () => {
    for (const scope of ["stellar", "milky-way", "galaxy"] as const) {
      const tree = buildNavigatorTree(scope, "all");
      const rows = flattenNavigatorTree(tree, getDefaultExpandedNavigatorIds(tree));
      expect(rows[0].node.kind).toBe("group");
      expect(countNavigatorObjects(rows[0].node)).toBeGreaterThan(0);
    }
  });

  it("reuses canonical galaxy anchors inside the McConnachie hierarchy", () => {
    const [andromeda] = searchNavigatorTree(buildNavigatorTree("galaxy", "all"), "Andromeda");

    expect(andromeda.node.entity).toMatchObject({
      id: "andromeda-galaxy",
      distanceParsecs: 765_000,
      distanceNote: "765 kpc representative redshift-independent distance",
    });
    expect(andromeda.breadcrumb).toEqual(["Local Group", "Andromeda subgroup", "Andromeda Galaxy"]);
  });

  it("reveals the fictional family system only in Andromeda's discovered L4 catalog", () => {
    const hiddenL4Results = searchNavigatorTree(buildNavigatorTree("milky-way", "all"), "Мяуса");
    const discoveredL4Results = searchNavigatorTree(
      buildNavigatorTree("milky-way", "all", [], "sun", true),
      "Мяуса",
    );
    const localGroupResults = searchNavigatorTree(buildNavigatorTree("galaxy", "all"), "Мяуса");
    const localVolumeResults = searchNavigatorTree(
      buildNavigatorTree("local-volume", "all"),
      "Мяуса",
    );
    const stellarResults = searchNavigatorTree(buildNavigatorTree("stellar", "all"), "Мяуса");

    expect(hiddenL4Results).toHaveLength(0);
    expect(discoveredL4Results).toHaveLength(1);
    expect(discoveredL4Results[0].breadcrumb).toEqual([
      "Andromeda Galaxy",
      "Family easter egg",
      "Система Мяусы",
    ]);
    expect(localGroupResults).toHaveLength(0);
    expect(localVolumeResults).toHaveLength(0);
    expect(stellarResults).toHaveLength(0);
  });

  it.each(["local-volume", "galaxy"] as const)(
    "lists every new Gaia binary exactly once under the Milky Way at %s",
    (scope) => {
      const results = searchNavigatorTree(buildNavigatorTree(scope, "all"), "Gaia BH");
      for (const binary of gaiaBinaries) {
        const matches = results.filter(({ node }) => node.entity.id === binary.id);
        expect(matches, binary.id).toHaveLength(1);
        expect(matches[0].breadcrumb).toContain("Milky Way");
      }
    },
  );

  it("exposes the distance-qualified Local Volume census as an L6 hierarchy", () => {
    const tree = buildNavigatorTree("local-volume", "all");
    const results = searchNavigatorTree(tree, "M81");

    expect(countNavigatorObjects(tree[0])).toBe(619 + additionalBinaries);
    expect(results.some((result) => result.node.entity.id === "m81-pilot")).toBe(true);
    expect(searchNavigatorTree(tree, "LMC")[0]?.node.entity.id).toBe("large-magellanic-cloud");
  });

  it("exposes bright Virgo and Fornax members only on the L7 cluster scale", () => {
    const tree = buildNavigatorTree("cluster-scale", "all");
    expect(countNavigatorObjects(tree[0])).toBe(89);
    expect(tree[0].children.map((node) => [node.label, countNavigatorObjects(node)])).toEqual([
      ["Virgo Cluster", 72],
      ["Fornax Cluster", 17],
    ]);
    expect(searchNavigatorTree(tree, "Virgo galaxy cluster")[0]?.node.entity.id).toBe(
      "virgo-cluster",
    );
    expect(searchNavigatorTree(buildNavigatorTree("local-volume", "all"), "VCC 1316")).toHaveLength(
      0,
    );
  });

  it("keeps the L8 basin and its attractor distinct from L7 catalogue objects", () => {
    const tree = buildNavigatorTree("supercluster-basin", "all");

    expect(countNavigatorObjects(tree[0])).toBe(2);
    expect(searchNavigatorTree(tree, "Laniakea")[0]?.node.entity.id).toBe("laniakea");
    expect(searchNavigatorTree(tree, "Great Attractor")[0]?.node.entity.id).toBe("great-attractor");
    expect(
      searchNavigatorTree(buildNavigatorTree("cluster-scale", "all"), "Laniakea"),
    ).toHaveLength(0);
  });

  it("exposes all McConnachie records under their scientific subgroups", () => {
    const tree = buildNavigatorTree("galaxy", "all");
    expect(countNavigatorObjects(tree[0])).toBe(113 + additionalBinaries);
    expect(tree[0].children.map((node) => [node.label, countNavigatorObjects(node)])).toEqual([
      ["Milky Way subgroup", 36 + additionalBinaries],
      ["Andromeda subgroup", 36],
      ["Local Group field & nearby neighbours", 41],
    ]);

    const andromedaI = searchNavigatorTree(tree, "Andromeda I");
    expect(andromedaI[0]?.breadcrumb).toEqual(["Local Group", "Andromeda subgroup", "Andromeda I"]);
    expect(andromedaI[0]?.node.entity.id).toBe("mcconnachie-andromeda-i");
    expect(searchNavigatorTree(tree, "dwarf-spheroidal").length).toBeGreaterThan(40);
  });

  it("lists all 88 constellation figures as navigable Earth-sky targets", () => {
    const tree = buildNavigatorTree("constellations", "all");
    expect(tree[0].children).toHaveLength(88);

    const orionTarget = searchNavigatorTree(tree, "Orion");
    expect(orionTarget).toHaveLength(1);
    expect(orionTarget[0].node.entity).toMatchObject({
      id: "constellation-ori",
      targetType: "constellation",
      abbreviation: "Ori",
    });
    if ("direction" in orionTarget[0].node.entity) {
      expect(Math.hypot(...orionTarget[0].node.entity.direction)).toBeCloseTo(1, 8);
    }
  });

  it("nests only the real line endpoints below each constellation target", () => {
    const tree = buildNavigatorTree("constellations", "all");
    const betelgeuse = searchNavigatorTree(tree, "Betelgeuse");

    expect(betelgeuse).toHaveLength(1);
    expect(betelgeuse[0].breadcrumb).toEqual(["Constellations · Earth sky", "Orion", "Betelgeuse"]);
    expect(betelgeuse[0].node.entity.id).toBe("hip-27989");
  });
});
