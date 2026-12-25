import { describe, expect, it } from "vitest";
import { TRAPPIST_1_TOPOLOGY } from "./knownStellarSystemTopologies";
import { evaluateCataloguedTopologyOffsets } from "./cataloguedTopologyMotion";
import {
  materializeCataloguedExoplanetSystem,
  searchCataloguedExoplanetSystems,
} from "./cataloguedExoplanetSystem";
import { getStellarTopologyVisualLayout } from "./stellarTopologyVisualLayout";

const TEST_TIME_MS = Date.UTC(2026, 10, 12);

describe("stellar topology Visual layout", () => {
  it("keeps KELT-4's outer architecture physical while revealing both nested subsystems", () => {
    const descriptor = searchCataloguedExoplanetSystems("KELT-4")[0];
    const materialized = materializeCataloguedExoplanetSystem(descriptor.id)!;
    const physical = evaluateCataloguedTopologyOffsets(materialized.topology, TEST_TIME_MS);
    const visual = getStellarTopologyVisualLayout(materialized.topology, physical);

    expect(distance(visual.offsets, "msc-root", "msc-component-A")).toBeCloseTo(
      distance(physical, "msc-root", "msc-component-A"),
      8,
    );
    expect(distance(visual.offsets, "msc-root", "msc-subsystem-B")).toBeCloseTo(
      distance(physical, "msc-root", "msc-subsystem-B"),
      8,
    );
    expect(distance(visual.offsets, "msc-subsystem-B", "msc-component-Ba")).toBeGreaterThan(
      distance(physical, "msc-subsystem-B", "msc-component-Ba") * 10,
    );

    const planetNode = materialized.topology.nodes.find(
      (node) => node.kind === "body" && node.name === "KELT-4 A b",
    )!;
    expect(distance(visual.offsets, "msc-component-A", planetNode.id)).toBeGreaterThan(
      distance(physical, "msc-component-A", planetNode.id) * 100,
    );
  });

  it("uses one factor for sibling planets so their orbital proportions stay intact", () => {
    const physical = evaluateCataloguedTopologyOffsets(TRAPPIST_1_TOPOLOGY, TEST_TIME_MS);
    const visual = getStellarTopologyVisualLayout(TRAPPIST_1_TOPOLOGY, physical);
    const orbitScales = TRAPPIST_1_TOPOLOGY.orbits.map((orbit) => visual.orbitScales.get(orbit.id));

    expect(new Set(orbitScales).size).toBe(1);
    expect(orbitScales[0]).toBeGreaterThan(1);
  });
});

function distance(
  offsets: ReadonlyMap<string, { xAu: number; yAu: number; zAu: number }>,
  leftId: string,
  rightId: string,
) {
  const left = offsets.get(leftId)!;
  const right = offsets.get(rightId)!;
  return Math.hypot(left.xAu - right.xAu, left.yAu - right.yAu, left.zAu - right.zAu);
}
