import { describe, expect, it } from "vitest";
import {
  buildGlobalNavigatorSearchTree,
  getNavigatorEntityTypeLabel,
  searchGlobalNavigatorTree,
} from "./globalNavigatorSearch";
import { searchCataloguedStellarSystems } from "../features/stellar/cataloguedStellarSystem";
import { canNavigateStellarEntity } from "../features/stellar/stellarSystemTargets";

const tree = buildGlobalNavigatorSearchTree("solar", "key");
const find = (query: string, id: string) =>
  searchGlobalNavigatorTree(tree, query).find(({ node }) => node.entity.id === id)!;

describe("global navigator search", () => {
  it("finds 3C 273 when pasted with typographic spacing or entered by alias", () => {
    for (const query of ["3C\u202f273", "3C\u00a0273", "3C   273", "3C273", "Квазар"]) {
      expect(searchGlobalNavigatorTree(tree, query)[0]?.node.entity.id, query).toBe("3c-273");
    }
  });

  it("retains a system whose source identity points to itself", () => {
    const castor = searchCataloguedStellarSystems("Castor")[0];
    const selfBound = {
      ...castor,
      sourceObjectIds: [castor.id, ...(castor.sourceObjectIds ?? [])],
    };
    const selfBoundTree = buildGlobalNavigatorSearchTree("solar", "all", [], "sun", false, [
      selfBound,
    ]);
    expect(
      searchGlobalNavigatorTree(selfBoundTree, "Castor").map(({ node }) => node.entity.id),
    ).toContain(castor.id);
  });

  it("finds objects across levels and reports their kinds independently of the active scope", () => {
    for (const [query, id, scope, kind] of [
      ["Earth", "earth", "solar", "Planet"],
      ["Moon", "moon", "solar", "Moon · natural satellite"],
      ["Proxima Centauri", "gaia-proxima-centauri", "milky-way", "Star"],
      ["Orion", "constellation-ori", "constellations", "Constellation"],
      ["Sgr A*", "sagittarius-a-star", "milky-way", "Black hole"],
      ["M31", "andromeda-galaxy", "galaxy", "Galaxy"],
      ["Virgo galaxy cluster", "virgo-cluster", "cluster-scale", "Galaxy cluster"],
      ["Laniakea", "laniakea", "supercluster-basin", "Supercluster basin"],
    ]) {
      const result = find(query, id);
      expect(result, query).toBeDefined();
      expect(result.scope).toBe(scope);
      expect(getNavigatorEntityTypeLabel(result.node.entity)).toBe(kind);
      expect(result.ancestorIds[0]).toBe(`${scope}:group:root`);
    }
  });

  it("deduplicates the same entity across scopes and ranks an exact name first", () => {
    const results = searchGlobalNavigatorTree(tree, "Andromeda");
    expect(new Set(results.map(({ node }) => node.entity.id)).size).toBe(results.length);
    expect(results.filter(({ node }) => node.entity.id === "andromeda-galaxy")).toHaveLength(1);
    expect(searchGlobalNavigatorTree(tree, "Earth")[0].node.entity.id).toBe("earth");
    expect(searchGlobalNavigatorTree(tree, "  ")).toEqual([]);
  });

  it("includes lazy catalogue systems from any starting level with their original capabilities", () => {
    const castor = searchCataloguedStellarSystems("Castor")[0];
    const structureOnly = searchCataloguedStellarSystems("WDS 00017-3059")[0];
    const globalTree = buildGlobalNavigatorSearchTree("galaxy", "key", [], "sun", false, [
      castor,
      structureOnly,
    ]);
    const [result] = searchGlobalNavigatorTree(globalTree, "Castor");
    expect(result.node.entity.id).toBe(castor.id);
    expect(
      searchGlobalNavigatorTree(globalTree, "Castor").filter(({ node }) => node.label === "Castor"),
    ).toHaveLength(1);
    expect(result.scope).toBe("stellar");
    expect(getNavigatorEntityTypeLabel(result.node.entity)).toBe("Stellar system");
    expect(canNavigateStellarEntity(result.node.entity)).toBe(true);
    const [inspection] = searchGlobalNavigatorTree(globalTree, "WDS 00017-3059");
    expect(canNavigateStellarEntity(inspection.node.entity)).toBe(false);
  });

  it("keeps home objects searchable from another host without exposing undiscovered objects", () => {
    const distantTree = buildGlobalNavigatorSearchTree(
      "solar",
      "all",
      [],
      "wds:system:07346+3153",
      false,
      [],
      [],
      "andromeda-galaxy",
    );
    expect(searchGlobalNavigatorTree(distantTree, "Earth")[0].node.entity.id).toBe("earth");
    expect(searchGlobalNavigatorTree(distantTree, "Sgr A*")[0].node.entity.id).toBe(
      "sagittarius-a-star",
    );
    expect(searchGlobalNavigatorTree(distantTree, "Мяуса")).toEqual([]);
  });
});
