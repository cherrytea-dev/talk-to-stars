import { describe, expect, it } from "vitest";

import {
  CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  type CelestialSystemTopology,
  type SystemBodyKind,
} from "./celestialSystemTopology";
import {
  createCelestialTopologyRegistry,
  getSystemForObjectId,
  getTopologyNode,
  resolvePhysicalNodeAddress,
  resolveSpatialAnchorAddress,
  resolveSystemRootAddress,
  validateCelestialTopologyRegistry,
} from "./celestialTopologyRegistry";

const body = (id: string, bodyKind: SystemBodyKind = "star") => ({
  id,
  kind: "body" as const,
  name: id.toUpperCase(),
  bodyKind,
  objectId: `catalog:${id}`,
});
const barycentre = (id: string) => ({
  id,
  kind: "barycentre" as const,
  name: id.toUpperCase(),
  role: "system" as const,
});
const reference = (id: string, systemId: string) => ({
  id,
  kind: "system-reference" as const,
  name: id.toUpperCase(),
  systemId,
});
const orbit = (orbiterId: string, centreId: string) => ({
  id: `${orbiterId}-around-${centreId}`,
  orbiterId,
  centreId,
  binding: "bound" as const,
  basis: "real" as const,
  geometry: { kind: "unknown" as const },
});
const system = (
  id: string,
  rootNodeId: string,
  nodes: CelestialSystemTopology["nodes"],
  orbits: CelestialSystemTopology["orbits"] = [],
): CelestialSystemTopology => ({
  schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  id,
  name: id,
  rootNodeId,
  spatialAnchor: { address: { systemId: id, nodeId: rootNodeId }, basis: "real" },
  completeness: "complete",
  nodes,
  orbits,
});

function composedSextuple() {
  const ab = system(
    "ab",
    "ab-centre",
    [barycentre("ab-centre"), body("a"), body("b")],
    [orbit("a", "ab-centre"), orbit("b", "ab-centre")],
  );
  const cd = system(
    "cd",
    "cd-centre",
    [barycentre("cd-centre"), body("c"), body("d")],
    [orbit("c", "cd-centre"), orbit("d", "cd-centre")],
  );
  const ef = system(
    "ef",
    "ef-centre",
    [barycentre("ef-centre"), body("e"), body("f")],
    [orbit("e", "ef-centre"), orbit("f", "ef-centre")],
  );
  const abcd = system(
    "abcd",
    "abcd-centre",
    [barycentre("abcd-centre"), reference("ab-ref", "ab"), reference("cd-ref", "cd")],
    [orbit("ab-ref", "abcd-centre"), orbit("cd-ref", "abcd-centre")],
  );
  const all = system(
    "abcdef",
    "all-centre",
    [barycentre("all-centre"), reference("abcd-ref", "abcd"), reference("ef-ref", "ef")],
    [orbit("abcd-ref", "all-centre"), orbit("ef-ref", "all-centre")],
  );
  all.spatialAnchor = { address: { systemId: "ab", nodeId: "a" }, basis: "real" };
  return [all, abcd, ab, cd, ef] as const;
}

describe("celestial topology registry", () => {
  it("validates a composed six-star hierarchy and resolves a nested spatial anchor", () => {
    const registry = createCelestialTopologyRegistry(composedSextuple());

    expect(validateCelestialTopologyRegistry(registry)).toEqual([]);
    expect(resolveSpatialAnchorAddress(registry, "abcdef")).toEqual({
      systemId: "ab",
      nodeId: "a",
    });
    expect(getSystemForObjectId(registry, "catalog:f")?.id).toBe("ef");
    expect(getTopologyNode(registry, { systemId: "abcd", nodeId: "ab-ref" })?.kind).toBe(
      "system-reference",
    );
  });

  it("makes a collapsed reference and the expanded child root resolve identically", () => {
    const registry = createCelestialTopologyRegistry(composedSextuple());

    expect(resolvePhysicalNodeAddress(registry, { systemId: "abcd", nodeId: "ab-ref" })).toEqual(
      resolveSystemRootAddress(registry, "ab"),
    );
  });

  it("rejects missing child references and containment cycles", () => {
    const missing = system("missing-parent", "missing-ref", [reference("missing-ref", "absent")]);
    const left = system("left", "right-ref", [reference("right-ref", "right")]);
    const right = system("right", "left-ref", [reference("left-ref", "left")]);
    const registry = createCelestialTopologyRegistry([missing, left, right]);
    const codes = validateCelestialTopologyRegistry(registry).map(({ code }) => code);

    expect(codes).toEqual(
      expect.arrayContaining(["missing-child-system", "containment-cycle", "unresolvable-root"]),
    );
  });

  it("rejects duplicate canonical physical-object membership", () => {
    const first = system("first", "a", [body("a")]);
    const duplicate = system("duplicate", "copy", [{ ...body("copy"), objectId: "catalog:a" }]);
    const codes = validateCelestialTopologyRegistry(
      createCelestialTopologyRegistry([first, duplicate]),
    ).map(({ code }) => code);

    expect(codes).toContain("duplicate-object-membership");
  });

  it("rejects stale nested anchors and anchors outside the containment tree", () => {
    const systems = composedSextuple();
    const stale = {
      ...systems[0],
      spatialAnchor: { address: { systemId: "ab", nodeId: "stale" }, basis: "real" as const },
    };
    const outsider = system("outsider", "x", [body("x")]);
    const outside = {
      ...systems[0],
      spatialAnchor: { address: { systemId: "outsider", nodeId: "x" }, basis: "real" as const },
    };

    expect(
      validateCelestialTopologyRegistry(
        createCelestialTopologyRegistry([stale, ...systems.slice(1)]),
      ).map(({ code }) => code),
    ).toContain("missing-spatial-anchor-node");
    expect(
      validateCelestialTopologyRegistry(
        createCelestialTopologyRegistry([outside, ...systems.slice(1), outsider]),
      ).map(({ code }) => code),
    ).toContain("spatial-anchor-outside-descendants");
  });
});
