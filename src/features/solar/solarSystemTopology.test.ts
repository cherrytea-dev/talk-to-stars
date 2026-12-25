import { describe, expect, it } from "vitest";

import { projectCelestialTopology } from "../celestial/celestialTopologyProjection";
import { validateCelestialTopologyRegistry } from "../celestial/celestialTopologyRegistry";
import { calculateSolarPositions } from "./jplApproximate";
import { PLUTO_BARYCENTER_ID } from "./minorOrbitCatalog";
import { SATELLITE_CATALOG_RECORDS } from "./satelliteCatalog";
import { SOLAR_OBJECTS } from "./solarCatalog";
import {
  getSolarTopologyParentId,
  getSolarTopologySystemIdForObject,
  SOLAR_CHILD_SYSTEM_IDS_BY_HOST_ID,
  SOLAR_SYSTEM_TOPOLOGY,
  SOLAR_SYSTEM_TOPOLOGY_ID,
  SOLAR_TOPOLOGY_REGISTRY,
} from "./solarSystemTopology";

describe("Solar System celestial topology", () => {
  it("validates the complete composed Solar registry", () => {
    expect(validateCelestialTopologyRegistry(SOLAR_TOPOLOGY_REGISTRY)).toEqual([]);
    expect(SOLAR_SYSTEM_TOPOLOGY.rootNodeId).toBe("sun");
  });

  it("represents every one of the 468 pinned satellites exactly once", () => {
    const topologyObjectIds = SOLAR_TOPOLOGY_REGISTRY.systems.flatMap((system) =>
      system.nodes.flatMap((node) =>
        node.kind === "body" && node.objectId !== null ? [node.objectId] : [],
      ),
    );
    const satelliteIds = SATELLITE_CATALOG_RECORDS.map(({ id }) => id);

    expect(SATELLITE_CATALOG_RECORDS).toHaveLength(468);
    expect(satelliteIds.every((id) => topologyObjectIds.includes(id))).toBe(true);
    expect(new Set(topologyObjectIds).size).toBe(topologyObjectIds.length);
  });

  it("composes Earth, Saturn and compact trans-Neptunian child systems", () => {
    expect(SOLAR_CHILD_SYSTEM_IDS_BY_HOST_ID.get("earth")).toBe("earth-system");
    expect(SOLAR_CHILD_SYSTEM_IDS_BY_HOST_ID.get("saturn")).toBe("saturn-system");
    expect(SOLAR_CHILD_SYSTEM_IDS_BY_HOST_ID.get("haumea")).toBe("haumea-system");

    const saturn = SOLAR_TOPOLOGY_REGISTRY.systemsById.get("saturn-system")!;
    expect(saturn.nodes.filter((node) => node.kind === "body")).toHaveLength(294);
    expect(saturn.orbits).toHaveLength(293);

    const haumea = SOLAR_TOPOLOGY_REGISTRY.systemsById.get("haumea-system")!;
    expect(haumea.nodes.flatMap((node) => (node.kind === "body" ? [node.objectId] : []))).toEqual([
      "haumea",
      "hiiaka",
      "namaka",
    ]);
  });

  it("keeps Pluto and all five moons centred on the explicit Pluto–Charon barycentre", () => {
    const pluto = SOLAR_TOPOLOGY_REGISTRY.systemsById.get("pluto-system")!;

    expect(pluto.rootNodeId).toBe(PLUTO_BARYCENTER_ID);
    expect(pluto.nodes.find(({ id }) => id === PLUTO_BARYCENTER_ID)?.kind).toBe("barycentre");
    expect(pluto.orbits).toHaveLength(6);
    expect(pluto.orbits.every(({ centreId }) => centreId === PLUTO_BARYCENTER_ID)).toBe(true);
    expect(getSolarTopologyParentId("charon")).toBe(PLUTO_BARYCENTER_ID);
  });

  it("preserves the existing motion provider for every topology body", () => {
    const positions = calculateSolarPositions(new Date("2026-10-26T00:00:00Z"));
    const dynamicBodyIds = SOLAR_OBJECTS.filter(
      ({ type }) =>
        type !== "spacecraft" && type !== "derived-boundary" && type !== "inferred-region",
    ).map(({ id }) => id);

    for (const id of dynamicBodyIds) {
      const position = positions.get(id);
      expect(position, id).toBeDefined();
      expect(position?.every(Number.isFinite), id).toBe(true);
    }
  });

  it("projects child systems without changing deterministic membership order", () => {
    const collapsed = projectCelestialTopology(SOLAR_TOPOLOGY_REGISTRY, SOLAR_SYSTEM_TOPOLOGY_ID, {
      expansionDepth: 0,
    });
    const expanded = projectCelestialTopology(SOLAR_TOPOLOGY_REGISTRY, SOLAR_SYSTEM_TOPOLOGY_ID, {
      expansionDepth: 1,
    });

    expect(collapsed.collapsedSystemIds).toContain("saturn-system");
    expect(expanded.bodyObjectIds).toContain("s-2004-s7");
    expect(expanded.bodyObjectIds).toContain("vanth");
    expect(expanded.bodyObjectIds).not.toContain("voyager-1");
    expect(getSolarTopologySystemIdForObject("titan")).toBe("saturn-system");
  });
});
