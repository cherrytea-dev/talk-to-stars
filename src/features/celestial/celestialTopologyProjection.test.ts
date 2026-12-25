import { describe, expect, it } from "vitest";

import {
  CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  type CelestialSystemTopology,
} from "./celestialSystemTopology";
import { createCelestialTopologyRegistry } from "./celestialTopologyRegistry";
import {
  getBodyObjectIdsForSystem,
  getContainingSystemPath,
  getProjectedAncestry,
  getProjectedDirectParent,
  projectCelestialTopology,
  resolveProjectedBodyNode,
} from "./celestialTopologyProjection";

const orbit = (orbiterId: string, centreId: string) => ({
  id: `${orbiterId}-around-${centreId}`,
  orbiterId,
  centreId,
  binding: "bound" as const,
  basis: "real" as const,
  geometry: { kind: "unknown" as const },
});

const satelliteSystem: CelestialSystemTopology = {
  schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  id: "planet-system",
  name: "Planet system",
  rootNodeId: "planet",
  spatialAnchor: { address: { systemId: "planet-system", nodeId: "planet" }, basis: "real" },
  completeness: "complete",
  nodes: [
    { id: "planet", kind: "body", name: "Planet", bodyKind: "planet", objectId: "planet" },
    { id: "moon", kind: "body", name: "Moon", bodyKind: "moon", objectId: "moon" },
  ],
  orbits: [orbit("moon", "planet")],
};

const rootSystem: CelestialSystemTopology = {
  schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  id: "root-system",
  name: "Root system",
  rootNodeId: "star",
  spatialAnchor: { address: { systemId: "root-system", nodeId: "star" }, basis: "real" },
  completeness: "complete",
  nodes: [
    { id: "star", kind: "body", name: "Star", bodyKind: "star", objectId: "star" },
    {
      id: "planet-system-ref",
      kind: "system-reference",
      name: "Planet system",
      systemId: "planet-system",
    },
    { id: "minor", kind: "body", name: "Minor", bodyKind: "minor-body", objectId: "minor" },
  ],
  orbits: [orbit("planet-system-ref", "star"), orbit("minor", "star")],
};

const registry = createCelestialTopologyRegistry([rootSystem, satelliteSystem]);

describe("celestial topology projection", () => {
  it("keeps child systems collapsed at depth zero and represents them by their resolved roots", () => {
    const projection = projectCelestialTopology(registry, "root-system", { expansionDepth: 0 });

    expect(projection.nodes.map(({ address }) => address.nodeId)).toEqual([
      "star",
      "planet-system-ref",
      "minor",
    ]);
    expect(projection.collapsedSystemIds).toEqual(["planet-system"]);
    expect(resolveProjectedBodyNode(registry, projection, "planet")?.resolvedRootAddress).toEqual({
      systemId: "planet-system",
      nodeId: "planet",
    });
  });

  it("expands to a requested depth in deterministic source order", () => {
    const projection = projectCelestialTopology(registry, "root-system", { expansionDepth: 1 });

    expect(projection.nodes.map(({ address }) => `${address.systemId}:${address.nodeId}`)).toEqual([
      "root-system:star",
      "planet-system:planet",
      "planet-system:moon",
      "root-system:minor",
    ]);
    expect(projection.bodyObjectIds).toEqual(["star", "planet", "moon", "minor"]);
    expect(projection.orbits.map(({ orbiterAddress }) => orbiterAddress.nodeId)).toEqual([
      "planet",
      "moon",
      "minor",
    ]);
  });

  it("provides direct-parent and ancestry queries across an expanded system boundary", () => {
    const projection = projectCelestialTopology(registry, "root-system", { expansionDepth: 1 });
    const planet = { systemId: "planet-system", nodeId: "planet" };
    const moon = { systemId: "planet-system", nodeId: "moon" };

    expect(getProjectedDirectParent(projection, planet)).toEqual({
      systemId: "root-system",
      nodeId: "star",
    });
    expect(getProjectedAncestry(projection, moon)).toEqual([
      planet,
      { systemId: "root-system", nodeId: "star" },
    ]);
  });

  it("supports body-to-system and recursive system-to-body lookup", () => {
    expect(getBodyObjectIdsForSystem(registry, "root-system")).toEqual([
      "star",
      "planet",
      "moon",
      "minor",
    ]);
    expect(getBodyObjectIdsForSystem(registry, "root-system", false)).toEqual(["star", "minor"]);
    expect(getContainingSystemPath(registry, "root-system", "moon")).toEqual([
      "root-system",
      "planet-system",
    ]);
    expect(registry.systemIdsByObjectId.get("moon")).toBe("planet-system");
  });

  it("does not mutate the registry while compiling projections", () => {
    const before = JSON.stringify(registry.systems);
    projectCelestialTopology(registry, "root-system", { expansionDepth: 1 });

    expect(JSON.stringify(registry.systems)).toBe(before);
  });
});
