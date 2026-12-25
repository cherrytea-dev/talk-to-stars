import { describe, expect, it } from "vitest";

import {
  CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
  assertValidCelestialSystemTopology,
  type CelestialSystemTopology,
  type SystemBodyKind,
  validateCelestialSystemTopology,
} from "./celestialSystemTopology";

const UNKNOWN_ORBIT = { kind: "unknown" } as const;

const body = (id: string, bodyKind: SystemBodyKind = "star") => ({
  id,
  kind: "body" as const,
  name: id.toUpperCase(),
  bodyKind,
  objectId: `catalog:${id}`,
});
const barycentre = (id: string, role: "system" | "subsystem" = "subsystem") => ({
  id,
  kind: "barycentre" as const,
  name: id.toUpperCase(),
  role,
});
const orbit = (orbiterId: string, centreId: string) => ({
  id: `${orbiterId}-around-${centreId}`,
  orbiterId,
  centreId,
  binding: "bound" as const,
  basis: "real" as const,
  geometry: UNKNOWN_ORBIT,
});

function system(
  id: string,
  rootNodeId: string,
  nodes: CelestialSystemTopology["nodes"],
  orbits: CelestialSystemTopology["orbits"] = [],
  completeness: CelestialSystemTopology["completeness"] = "complete",
): CelestialSystemTopology {
  return {
    schemaVersion: CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION,
    id,
    name: id,
    rootNodeId,
    spatialAnchor: { address: { systemId: id, nodeId: rootNodeId }, basis: "real" },
    completeness,
    nodes,
    orbits,
  };
}

function directSextuple() {
  return system(
    "sextuple",
    "abcdef",
    [
      barycentre("abcdef", "system"),
      barycentre("abcd"),
      barycentre("ab"),
      barycentre("cd"),
      barycentre("ef"),
      ...["a", "b", "c", "d", "e", "f"].map((id) => body(id)),
    ],
    [
      orbit("abcd", "abcdef"),
      orbit("ef", "abcdef"),
      orbit("ab", "abcd"),
      orbit("cd", "abcd"),
      orbit("a", "ab"),
      orbit("b", "ab"),
      orbit("c", "cd"),
      orbit("d", "cd"),
      orbit("e", "ef"),
      orbit("f", "ef"),
    ],
  );
}

describe("celestial system topology", () => {
  it("represents a free-floating root and a planet-free single-star system", () => {
    const free = system("free", "rogue", [body("rogue", "planet")]);
    const single = system("single", "star", [body("star")]);

    expect(validateCelestialSystemTopology(free)).toEqual([]);
    expect(validateCelestialSystemTopology(single)).toEqual([]);
  });

  it("represents a body-centred planet and moon chain", () => {
    const topology = system(
      "chain",
      "star",
      [body("star"), body("planet", "planet"), body("moon", "moon")],
      [orbit("planet", "star"), orbit("moon", "planet")],
    );

    expect(validateCelestialSystemTopology(topology)).toEqual([]);
  });

  it("represents a circumbinary planet", () => {
    const topology = system(
      "circumbinary",
      "centre",
      [barycentre("centre", "system"), body("a"), body("b"), body("planet", "planet")],
      [orbit("a", "centre"), orbit("b", "centre"), orbit("planet", "centre")],
    );

    expect(validateCelestialSystemTopology(topology)).toEqual([]);
  });

  it("represents a directly modelled six-star hierarchy without a multiplicity limit", () => {
    const topology = directSextuple();

    expect(validateCelestialSystemTopology(topology)).toEqual([]);
    expect(topology.nodes.filter((node) => node.kind === "body")).toHaveLength(6);
  });

  it("allows explicitly partial unresolved relationships", () => {
    const topology = directSextuple();
    const partial = {
      ...topology,
      completeness: "partial" as const,
      orbits: topology.orbits.filter(({ orbiterId }) => orbiterId !== "f"),
    };

    expect(validateCelestialSystemTopology(partial)).toEqual([]);
    expect(
      validateCelestialSystemTopology({ ...partial, completeness: "complete" }).map(
        ({ code }) => code,
      ),
    ).toContain("disconnected-node");
  });

  it("rejects missing endpoints, orbit cycles and incompatible simultaneous parents", () => {
    const topology = directSextuple();
    const invalid: CelestialSystemTopology = {
      ...topology,
      orbits: [
        ...topology.orbits,
        orbit("a", "abcdef"),
        orbit("abcdef", "a"),
        orbit("missing", "abcdef"),
      ],
    };
    const codes = validateCelestialSystemTopology(invalid).map(({ code }) => code);

    expect(codes).toEqual(
      expect.arrayContaining([
        "missing-orbiter",
        "multiple-orbit-centres",
        "root-has-parent",
        "orbit-cycle",
      ]),
    );
    expect(() => assertValidCelestialSystemTopology(invalid)).toThrow(
      "Invalid celestial system topology sextuple",
    );
  });
});
