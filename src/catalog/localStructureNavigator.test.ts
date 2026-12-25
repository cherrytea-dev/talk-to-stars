import { describe, expect, it } from "vitest";
import { buildNavigatorTree, findNavigatorTarget } from "./navigatorTree";

describe("resolved non-stellar Navigator context", () => {
  for (const scope of ["solar", "stellar"] as const) {
    it(`shows the remnant in ${scope} scope without a fictional Solar hierarchy`, () => {
      const tree = buildNavigatorTree(scope, "all", [], "crab-nebula");
      expect(tree[0].label).toBe("Crab Nebula · Remnant structure");
      expect(findNavigatorTarget(tree, "crab-nebula")).toBeDefined();
      expect(findNavigatorTarget(tree, "sun")).toBeUndefined();
      expect(findNavigatorTarget(tree, "earth")).toBeUndefined();
    });
  }
});
