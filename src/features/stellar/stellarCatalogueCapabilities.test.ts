import { describe, expect, it } from "vitest";
import { validateCelestialSystemTopology } from "../celestial/celestialSystemTopology";
import {
  MULTIPLE_STAR_SNAPSHOT,
  getMultipleStarSystemStructure,
  materializeMultipleStarSystem,
} from "./multipleStarCatalog";
import {
  getCataloguedStellarSystemForObject,
  getCataloguedStellarSystemStructure,
  materializeCataloguedStellarSystem,
  resolveCataloguedStellarSource,
  searchCataloguedStellarSystems,
} from "./cataloguedStellarSystem";
import {
  canNavigateStellarEntity,
  getStellarSubsystemTarget,
  getStellarSourceNavigationTarget,
  getConflictingStellarSystemId,
  getStellarSubsystemRadiusAu,
  parseStellarTopologyTargetId,
  stellarTopologyTargetId,
} from "./stellarSystemTargets";
import { buildNavigatorTree, searchNavigatorTree } from "../../catalog/navigatorTree";
import { createFlightUrl, readFlightSnapshot } from "../../engine/state/urlState";

describe("stellar structure, navigation and Gaia identity capabilities", () => {
  it("retains every confirmed non-curated MSC record while gating spatial materialization", () => {
    expect(MULTIPLE_STAR_SNAPSHOT.schemaVersion).toBe(2);
    expect(MULTIPLE_STAR_SNAPSHOT.systems.filter((r) => r.source === "msc")).toHaveLength(6077);
    expect(
      MULTIPLE_STAR_SNAPSHOT.systems.filter((r) => r.capabilities.spatialNavigation),
    ).toHaveLength(5211);
    for (const record of MULTIPLE_STAR_SNAPSHOT.systems.filter(
      (r) => !r.capabilities.spatialNavigation,
    )) {
      expect(record.capabilities.reasons.length).toBeGreaterThan(0);
      expect(materializeMultipleStarSystem(record.id)).toBeUndefined();
      const structure = getMultipleStarSystemStructure(record.id)!;
      expect(structure.descriptor.cataloguedStarCount).toBe(record.declaredStarCount);
      if (structure.topology)
        expect(validateCelestialSystemTopology(structure.topology)).toEqual([]);
      else expect(record.capabilities.topology).toBe("unresolved");
    }
  });

  it("finds a system with unknown geometry and exposes its known hierarchy without guessed positions", () => {
    const descriptor = searchCataloguedStellarSystems("WDS 00017-3059")[0];
    expect(canNavigateStellarEntity(descriptor)).toBe(false);
    const structure = getCataloguedStellarSystemStructure(descriptor.id)!;
    expect(structure.topology?.nodes.length).toBeGreaterThan(2);
    expect(structure.topology?.orbits.some((orbit) => orbit.geometry.kind === "unknown")).toBe(
      true,
    );
    expect(structure.descriptor.capabilities?.reasons).toContain("insufficient-spatial-geometry");
    expect(materializeCataloguedStellarSystem(descriptor.id)).toBeUndefined();
  });

  it("resolves any catalogue-linked Gaia tile source without requiring a named existing star", () => {
    const sourceId = "1001751471970061184";
    const resolution = resolveCataloguedStellarSource(sourceId);
    expect(resolution).toMatchObject({
      status: "matched",
      identity: { systemId: "wds:system:06462+5927", nodeId: "msc-component-A", kind: "body" },
    });
    expect(resolveCataloguedStellarSource(`Gaia DR3 ${sourceId}`)).toEqual(resolution);
    const descriptor = getCataloguedStellarSystemForObject(`gaia-catalog-${sourceId}`)!;
    const system = materializeCataloguedStellarSystem(descriptor.id)!;
    expect(system.sourceBindings).toContainEqual({
      objectId: `gaia-catalog-${sourceId}`,
      nodeId: "msc-component-A",
      kind: "body",
    });
    expect(system.stars.some((star) => star.id === "msc:06462+5927:A")).toBe(true);
    expect(getStellarSourceNavigationTarget(system, `gaia-catalog-${sourceId}`)?.id).toBe(
      "msc:06462+5927:A",
    );
    expect(system.stars.some((star) => star.id === `gaia-catalog-${sourceId}`)).toBe(false);
    const found = searchCataloguedStellarSystems(sourceId);
    expect(
      searchNavigatorTree(
        buildNavigatorTree("stellar", "all", [], "sun", false, found),
        sourceId,
      ).some((r) => r.node.entity.id === descriptor.id),
    ).toBe(true);
  });

  it("reports ambiguous Gaia assignments without choosing one, and leaves unrelated sources unmatched", () => {
    const record = MULTIPLE_STAR_SNAPSHOT.ambiguousSourceIdentities[0];
    expect(record).toBeDefined();
    expect(resolveCataloguedStellarSource(record.sourceId)).toMatchObject({
      status: "ambiguous",
      candidates: record.candidates,
    });
    expect(getCataloguedStellarSystemForObject(`gaia-catalog-${record.sourceId}`)).toBeUndefined();
    expect(resolveCataloguedStellarSource("9999999999999999999")).toEqual({ status: "unmatched" });
  });

  it("rejects a second active system claiming an existing Gaia host identity", () => {
    const descriptor = getCataloguedStellarSystemForObject("gaia-catalog-1001751471970061184")!;
    const system = materializeCataloguedStellarSystem(descriptor.id)!;
    const competing = {
      ...system,
      descriptor: { ...system.descriptor, id: "different-catalogue-system" },
      stars: [],
      sourceBindings: [
        { objectId: "gaia-catalog-1001751471970061184", nodeId: "host", kind: "body" as const },
      ],
    };
    expect(getConflictingStellarSystemId(competing, [system])).toBe(system.descriptor.id);
    expect(getConflictingStellarSystemId(system, [system])).toBeUndefined();
    expect(
      getConflictingStellarSystemId({ ...competing, sourceBindings: [] }, [system]),
    ).toBeUndefined();
  });

  it("turns inner barycentres into stable selectable destinations with smaller local extents", () => {
    const descriptor = searchCataloguedStellarSystems("Castor")[0];
    const system = materializeCataloguedStellarSystem(descriptor.id)!;
    const target = getStellarSubsystemTarget(descriptor, system.topology, "msc-subsystem-A")!;
    expect(target).toMatchObject({
      id: `${descriptor.id}#msc-subsystem-A`,
      targetKind: "stellar-subsystem",
      systemId: descriptor.id,
      name: "Castor A",
    });
    const tree = buildNavigatorTree(
      "solar",
      "all",
      [],
      descriptor.id,
      false,
      [descriptor],
      [system],
    );
    expect(searchNavigatorTree(tree, "Castor A").some((r) => r.node.entity.id === target.id)).toBe(
      true,
    );
    expect(getCataloguedStellarSystemForObject(target.id)?.id).toBe(descriptor.id);
    expect(getStellarSubsystemRadiusAu(system, target.nodeId)).toBeLessThan(
      getStellarSubsystemRadiusAu(system, system.topology.rootNodeId),
    );
    expect(
      getStellarSubsystemTarget(descriptor, system.topology, "msc-component-Aa"),
    ).toBeUndefined();
    expect(
      parseStellarTopologyTargetId(stellarTopologyTargetId(descriptor.id, "Aa / тест")),
    ).toEqual({ systemId: descriptor.id, nodeId: "Aa / тест" });
    expect(parseStellarTopologyTargetId("bad#%xx")).toBeUndefined();
  });

  it("shares structure inspection separately from camera target and physical host", () => {
    const snapshot = {
      position: [1, 2, 3] as [number, number, number],
      quaternion: [0, 0, 0, 1] as [number, number, number, number],
      speed: 1,
      selectedId: "earth",
      catalogueInspectionId: "wds:system:00017-3059",
      cataloguedSystemId: "wds:system:07346+3153",
    };
    const url = new URL(createFlightUrl(snapshot, "http://localhost/lab/solar"));
    const restored = readFlightSnapshot(url.search)!;
    expect(restored.selectedId).toBe("earth");
    expect(restored.hostChain?.stellarSystemId).toBe("sun");
    expect(restored.catalogueInspectionId).toBe(snapshot.catalogueInspectionId);
    expect(restored.cataloguedSystemId).toBe(snapshot.cataloguedSystemId);
    expect(
      new URL(
        createFlightUrl({ ...snapshot, catalogueInspectionId: undefined }, url.href),
      ).searchParams.has("catalogue"),
    ).toBe(false);
  });
});
