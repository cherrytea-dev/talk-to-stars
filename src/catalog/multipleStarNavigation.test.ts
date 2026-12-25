import { describe, expect, it } from "vitest";
import {
  buildNavigatorTree,
  flattenNavigatorTree,
  getDefaultExpandedNavigatorIds,
  searchNavigatorTree,
} from "./navigatorTree";
import {
  getCataloguedStellarSystemForObject,
  materializeCataloguedStellarSystem,
  searchCataloguedStellarSystems,
} from "../features/stellar/cataloguedStellarSystem";

describe("catalogue multiple-system navigation", () => {
  it("finds a system by an inner component name before materialization", () => {
    for (const query of ["Castor Aa", "Sirius A", "KELT-4 Ba"]) {
      const descriptors = searchCataloguedStellarSystems(query);
      expect(descriptors.length).toBeGreaterThan(0);
      const tree = buildNavigatorTree("stellar", "all", [], "sun", false, descriptors);
      expect(
        searchNavigatorTree(tree, query).some(
          (result) => result.node.entity.id === descriptors[0].id,
        ),
      ).toBe(true);
    }
  });

  it("reveals stellar hierarchy without requiring any planets", () => {
    const descriptor = searchCataloguedStellarSystems("Castor")[0];
    const system = materializeCataloguedStellarSystem(descriptor.id)!;
    const tree = buildNavigatorTree(
      "solar",
      "all",
      [],
      descriptor.id,
      false,
      [descriptor],
      [system],
    );
    const component = searchNavigatorTree(tree, "Castor Aa").find(
      (r) => r.node.entity.id === "msc:07346+3153:Aa",
    )!;
    const rows = flattenNavigatorTree(tree, getDefaultExpandedNavigatorIds(tree), {
      compactSingletonGroups: true,
    });
    expect(rows[0].node).toMatchObject({
      id: "solar:group:root",
      kind: "object",
      entity: system.descriptor,
    });
    expect(rows[0].breadcrumb).toEqual(["Castor"]);
    expect(rows.length).toBeGreaterThan(1);
    expect(
      searchNavigatorTree(tree, "Castor").filter((r) => r.node.entity.id === descriptor.id),
    ).toHaveLength(1);
    expect(component.breadcrumb).toContain("Castor A");
    expect(component.breadcrumb).not.toContain("Exoplanets");
    expect(
      searchNavigatorTree(tree, "Castor").filter((r) => "sourceId" in r.node.entity),
    ).toHaveLength(7);
  });

  it("does not duplicate an unresolved source when its catalogue system is found", () => {
    const descriptor = searchCataloguedStellarSystems("Castor")[0];
    const source = {
      ...materializeCataloguedStellarSystem(descriptor.id)!.stars[0],
      id: "hip-36850",
      name: "Castor",
    };
    const results = searchNavigatorTree(
      buildNavigatorTree("stellar", "all", [source], "sun", false, [descriptor]),
      "Castor",
    );
    expect(results.map((r) => r.node.entity.id)).toEqual([descriptor.id]);
  });

  it("finds Sirius B once under its system without adding a standalone L3 destination", () => {
    const descriptor = getCataloguedStellarSystemForObject("gaia-sirius-b")!;
    const system = materializeCataloguedStellarSystem(descriptor.id)!;
    const tree = buildNavigatorTree(
      "stellar",
      "all",
      system.stars,
      "sun",
      false,
      [descriptor],
      [system],
    );
    const results = searchNavigatorTree(tree, "Sirius");
    expect(results.map((r) => r.node.entity.id)).toEqual([descriptor.id, "gaia-sirius-b"]);
    expect(results[1].ancestorIds).toContain(results[0].node.id);
  });

  it("exposes the existing Galactic-centre anchor and a planet-free system below it", () => {
    const results = searchNavigatorTree(buildNavigatorTree("milky-way", "all"), "S29");
    expect(results[0].node.entity.id).toBe("sgr-a-star-system");
    expect(results[0].breadcrumb).toContain("Sagittarius A*");
  });
});
