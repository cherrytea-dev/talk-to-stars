import { describe, expect, it } from "vitest";
import { COMET_OBJECTS } from "./cometCatalog";
import { getCometEphemerisPath } from "./cometEphemeris";
import { SOLAR_SYSTEM_TOPOLOGY } from "./solarSystemTopology";
import { buildNavigatorTree, searchNavigatorTree } from "../../catalog/navigatorTree";

describe("Atlas comet catalogue", () => {
  it("includes six uniquely named comets in the navigator", () => {
    expect(COMET_OBJECTS).toHaveLength(6);
    expect(new Set(COMET_OBJECTS.map(({ id }) => id)).size).toBe(6);
    const nodes = buildNavigatorTree("solar", "key");
    for (const object of COMET_OBJECTS) {
      expect(
        searchNavigatorTree(nodes, object.name).some(({ node }) => node.entity.id === object.id),
      ).toBe(true);
      expect(object.physicalRadiusKm).toBeGreaterThan(0);
    }
  });
  it("marks unknown sizes as placeholders and the interstellar orbit as unbound", () => {
    expect(COMET_OBJECTS.find(({ id }) => id === "3i-atlas")?.physicalRadiusIsPlaceholder).toBe(
      true,
    );
    expect(COMET_OBJECTS.find(({ id }) => id === "neowise")?.physicalRadiusIsPlaceholder).toBe(
      true,
    );
    expect(
      SOLAR_SYSTEM_TOPOLOGY.orbits.find(({ orbiterId }) => orbiterId === "3i-atlas")?.binding,
    ).toBe("unbound");
  });
  it("provides a finite open path for the interstellar visitor", () => {
    const path = getCometEphemerisPath("3i-atlas", 64);
    expect(path).toHaveLength(65);
    expect(path[0]).not.toEqual(path.at(-1));
    expect(path.flat().every(Number.isFinite)).toBe(true);
  });
});
