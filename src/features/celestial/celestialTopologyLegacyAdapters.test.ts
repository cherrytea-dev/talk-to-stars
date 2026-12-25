import { describe, expect, it } from "vitest";

import {
  CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  type CelestialSystemTopology,
} from "./celestialSystemTopology";
import { createCelestialTopologyRegistry } from "./celestialTopologyRegistry";
import { createLegacySystemAdapter } from "./celestialTopologyLegacyAdapters";

const child: CelestialSystemTopology = {
  schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  id: "child",
  name: "Child",
  rootNodeId: "planet",
  spatialAnchor: { address: { systemId: "child", nodeId: "planet" }, basis: "real" },
  completeness: "complete",
  nodes: [
    { id: "planet", kind: "body", name: "Planet", bodyKind: "planet", objectId: "planet" },
    { id: "moon", kind: "body", name: "Moon", bodyKind: "moon", objectId: "moon" },
  ],
  orbits: [
    {
      id: "moon-orbit",
      orbiterId: "moon",
      centreId: "planet",
      binding: "bound",
      basis: "real",
      geometry: { kind: "unknown" },
    },
  ],
};
const parent: CelestialSystemTopology = {
  schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  id: "parent",
  name: "Parent",
  rootNodeId: "star",
  spatialAnchor: { address: { systemId: "parent", nodeId: "star" }, basis: "real" },
  completeness: "complete",
  nodes: [
    { id: "star", kind: "body", name: "Star", bodyKind: "star", objectId: "star" },
    { id: "child-ref", kind: "system-reference", name: "Child", systemId: "child" },
  ],
  orbits: [
    {
      id: "child-orbit",
      orbiterId: "child-ref",
      centreId: "star",
      binding: "bound",
      basis: "real",
      geometry: { kind: "unknown" },
    },
  ],
};

describe("legacy celestial topology adapters", () => {
  it("derives flat parent fields without creating a second relationship graph", () => {
    const adapter = createLegacySystemAdapter(
      createCelestialTopologyRegistry([parent, child]),
      "parent",
      1,
    );

    expect(adapter.memberIds).toEqual(["star", "planet", "moon"]);
    expect(adapter.members).toEqual([
      { id: "star", systemId: "parent", parentId: undefined },
      { id: "planet", systemId: "child", parentId: "star" },
      { id: "moon", systemId: "child", parentId: "planet" },
    ]);
  });
});
