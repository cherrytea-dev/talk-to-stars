import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { NEARBY_DWARF_OBJECTS, NEARBY_DWARF_RECORDS } from "./nearbyDwarfObjects";
import { getNearbyDwarfDescriptor, materializeNearbyDwarfSystem } from "./nearbyDwarfCatalog";
import {
  getCataloguedStellarSystemForObject,
  getCataloguedStellarSystemStructure,
  materializeCataloguedStellarSystem,
  materializeCataloguedStellarSystemWithPhotometry,
  resolveCataloguedStellarSource,
  searchCataloguedStellarSystems,
} from "./cataloguedStellarSystem";
import { materializeMultipleStarSystem } from "./multipleStarCatalog";
import { STELLAR_OBJECTS, getStellarDistance } from "./stellarCatalog";
import { validateCelestialSystemTopology } from "../celestial/celestialSystemTopology";
import { buildNavigatorTree, searchNavigatorTree } from "../../catalog/navigatorTree";
import { createFlightUrl, readFlightSnapshot } from "../../engine/state/urlState";
import { CATALOGUED_SYSTEM_APPROACH_ANCHORS } from "./cataloguedSystemApproach";

describe("nearby brown and white dwarf pilot", () => {
  it("rebuilds the exact selection from the pinned published table and identity crosswalk", () => {
    execFileSync(process.execPath, ["scripts/build-nearby-dwarf-catalog.mjs", "--check"]);
    expect(NEARBY_DWARF_RECORDS.filter((r) => r.bodyKind === "brown-dwarf")).toHaveLength(20);
    expect(NEARBY_DWARF_RECORDS.filter((r) => r.bodyKind === "white-dwarf")).toHaveLength(10);
    expect(NEARBY_DWARF_OBJECTS).toHaveLength(27);
    expect(new Set(STELLAR_OBJECTS.map((s) => s.id)).size).toBe(STELLAR_OBJECTS.length);
    for (const r of NEARBY_DWARF_RECORDS) {
      expect(r.parallaxMas / r.parallaxErrorMas).toBeGreaterThanOrEqual(5);
      expect(r.astrometryReference).not.toBe("");
    }
  });

  it("keeps the cold infrared source's optical photometry and measured spectral type unknown", () => {
    const r = NEARBY_DWARF_RECORDS.find((r) => r.name === "WISE 0855-0714")!;
    const s = NEARBY_DWARF_OBJECTS.find((s) => s.id === r.id)!;
    expect(r.spectralType).toBeNull();
    expect(s.temperatureKelvin).toBe(250);
    expect(getStellarDistance(s).parsecs).toBeCloseTo(1000 / 439, 8);
    expect(s.apparentMagnitudeG).toBeUndefined();
    expect(s.photometry).toBeUndefined();
    expect(s.photometryEvidence?.some((p) => p.band === "WISE W2")).toBe(true);
    expect(s.colorIndexLabel).toBe("Modelled BP−RP");
    expect(s.radiusBasis).toContain("no object-specific measured radius");
  });

  it("does not invent the Luhman pair's individual positions or orbit", () => {
    const r = NEARBY_DWARF_RECORDS.find((r) => r.name === "Luhman 16 AB")!;
    const system = materializeCataloguedStellarSystem(r.systemId)!;
    expect(system.descriptor.cataloguedStarCount).toBe(2);
    expect(system.stars).toHaveLength(1);
    expect(system.topology.completeness).toBe("unresolved");
    expect(system.topology.orbits).toEqual([]);
    expect(system.stars[0].astrometryKind).toBe("system-anchor");
    expect(getCataloguedStellarSystemStructure(r.systemId)?.components[0].kind).toBe("unresolved");
  });

  it("routes existing white dwarf components into their original systems without replacing their appearance", () => {
    for (const r of NEARBY_DWARF_RECORDS.filter((r) => r.existingSystem)) {
      const original = materializeMultipleStarSystem(r.systemId)!;
      const current = materializeCataloguedStellarSystem(r.systemId)!;
      expect(current.stars).toEqual(original.stars);
      expect(current.topology).toEqual(original.topology);
      expect(materializeNearbyDwarfSystem(r.systemId)).toBeUndefined();
      expect(NEARBY_DWARF_OBJECTS.some((s) => s.id === r.id)).toBe(false);
      expect(getCataloguedStellarSystemForObject(r.id)?.id).toBe(r.systemId);
      expect(
        searchCataloguedStellarSystems(r.name).filter((s) => s.id === r.systemId),
      ).toHaveLength(1);
      expect(
        getCataloguedStellarSystemStructure(r.systemId)?.facts?.some(
          (f) => f.label === "Dwarf classification",
        ),
      ).toBe(true);
    }
  });

  it("resolves exact Gaia identities and restores every new target offline", async () => {
    for (const r of NEARBY_DWARF_RECORDS.filter((r) => !r.existingSystem)) {
      const system = await materializeCataloguedStellarSystemWithPhotometry(r.systemId);
      expect(system?.stars[0].id).toBe(r.id);
      expect(validateCelestialSystemTopology(system!.topology)).toEqual([]);
      expect(getCataloguedStellarSystemForObject(r.id)?.id).toBe(r.systemId);
      if (r.gaiaSourceId) {
        for (const alias of [
          r.gaiaSourceId,
          `Gaia EDR3 ${r.gaiaSourceId}`,
          `gaia-catalog-${r.gaiaSourceId}`,
        ]) {
          expect(resolveCataloguedStellarSource(alias)).toMatchObject({
            status: "matched",
            identity: { systemId: r.systemId, nodeId: "dwarf", evidence: "20pc-gaia-edr3" },
          });
        }
        expect(system?.sourceBindings).toContainEqual({
          objectId: `gaia-catalog-${r.gaiaSourceId}`,
          nodeId: "dwarf",
          kind: "body",
        });
      }
      const restored = readFlightSnapshot(
        new URL(
          createFlightUrl(
            {
              position: [1, 2, 3],
              quaternion: [0, 0, 0, 1],
              speed: 1,
              selectedId: r.id,
              cataloguedSystemId: r.systemId,
            },
            "http://localhost/lab/solar",
          ),
        ).search,
      )!;
      expect(restored.cataloguedSystemId).toBe(r.systemId);
      expect(
        materializeCataloguedStellarSystem(restored.cataloguedSystemId!)?.stars.some(
          (s) => s.id === restored.selectedId,
        ),
      ).toBe(true);
      const anchor = CATALOGUED_SYSTEM_APPROACH_ANCHORS.find((a) => a.systemId === r.systemId)!;
      expect(anchor.objectIds).toContain(r.id);
      expect((await anchor.load())?.descriptor.id).toBe(r.systemId);
      if (r.existingObject) {
        expect(system?.stars[0]).toBe(STELLAR_OBJECTS.find((s) => s.id === r.id));
        expect(system?.stars[0].sourceId).toBe(r.gaiaSourceId);
      }
    }
  });

  it("exposes both classes without a query and finds English, Russian and catalogue aliases once", () => {
    for (const scope of ["stellar", "milky-way"] as const) {
      const tree = buildNavigatorTree(scope, "all");
      for (const query of ["Luhman 16", "WISE 0855", "Van Maanen", "LAWD 37"]) {
        expect(searchNavigatorTree(tree, query)).toHaveLength(1);
      }
    }
    for (const query of ["бурые карлики", "white dwarf", "WISE 0855", "Луман 16"]) {
      expect(
        searchCataloguedStellarSystems(query).some((s) => getNearbyDwarfDescriptor(s.id)),
      ).toBe(true);
    }
    expect(searchCataloguedStellarSystems("бурые карлики", 0)).toEqual([]);
  });
});
