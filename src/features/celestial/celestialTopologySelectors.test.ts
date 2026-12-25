import { describe, expect, it } from "vitest";

import { CURRENT_CELESTIAL_TOPOLOGY_REGISTRY } from "./currentCelestialTopologyRegistry";
import {
  getBodyObjectIdsByKind,
  getContainingAnchorObjectId,
  getImmediateCentreIdForObject,
  getObjectTopologyAddress,
  getTopologyAncestryForObject,
} from "./celestialTopologySelectors";

describe("celestial topology selectors", () => {
  it("indexes body addresses and immediate centres without registry scans", () => {
    expect(getObjectTopologyAddress(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY, "titan")).toEqual({
      systemId: "saturn-system",
      nodeId: "titan",
    });
    expect(getImmediateCentreIdForObject(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY, "titan")).toBe(
      "saturn",
    );
    expect(getImmediateCentreIdForObject(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY, "charon")).toBe(
      "pluto-system-barycenter",
    );
  });

  it("crosses child-root placement while resolving dynamical ancestry", () => {
    expect(
      getTopologyAncestryForObject(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY, "moon").map(
        ({ nodeId }) => nodeId,
      ),
    ).toEqual(["earth", "sun"]);
    expect(
      getTopologyAncestryForObject(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY, "charon").map(
        ({ nodeId }) => nodeId,
      ),
    ).toEqual(["pluto-system-barycenter", "sun"]);
  });

  it("separates stable containment grouping from barycentric dynamics", () => {
    expect(getContainingAnchorObjectId(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY, "charon")).toBe(
      "pluto",
    );
    expect(getContainingAnchorObjectId(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY, "hiiaka")).toBe(
      "haumea",
    );
  });

  it("derives luminous component membership recursively", () => {
    expect(
      getBodyObjectIdsByKind(
        CURRENT_CELESTIAL_TOPOLOGY_REGISTRY,
        "alpha-centauri",
        new Set(["star"]),
      ),
    ).toEqual(["alpha-centauri-a", "alpha-centauri-b", "gaia-proxima-centauri"]);
  });
});
