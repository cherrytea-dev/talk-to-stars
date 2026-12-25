import { describe, expect, it } from "vitest";
import {
  BLACK_HOLES_BY_ID,
  getBlackHoleSystemId,
  getBlackHoleForSystem,
  isBlackHoleMarkerVisible,
} from "../cosmos/blackHoleCatalog";
import { OBSERVED_PAIR_LANDMARKS_BY_ID } from "./observedPairLandmarks";
import { BLACK_HOLE_PAIR_RECORDS } from "./blackHolePairCatalog";
import { getPairedBlackHoles } from "./importedBlackHolePairs";
import { getBlackHolePairStructure, materializeBlackHolePairSystem } from "./blackHolePairSystems";
import { validateCelestialSystemTopology } from "../celestial/celestialSystemTopology";
import { applyTopologyBodyPositions } from "../celestial/applyTopologyBodyPositions";
import {
  getCataloguedStellarSystemDescriptor,
  getCataloguedStellarSystemForObject,
  materializeCataloguedStellarSystemWithPhotometry,
  searchCataloguedStellarSystems,
} from "../stellar/cataloguedStellarSystem";
import { CATALOGUED_SYSTEM_APPROACH_ANCHORS } from "../stellar/cataloguedSystemApproach";
import { canNavigateStellarEntity } from "../stellar/stellarSystemTargets";
import { icrsDistanceToDisplayPosition, PARSEC_DISPLAY_UNITS } from "../stellar/coordinates";
import { AU_DISPLAY_UNITS } from "../solar/solarUnits";
import { getNavigatorEntityTypeLabel } from "../../catalog/globalNavigatorSearch";
import { Vector3 } from "three/webgpu";

describe("observed black-hole pair adapter", () => {
  const pair = BLACK_HOLE_PAIR_RECORDS[0];
  const candidate = BLACK_HOLE_PAIR_RECORDS[1];

  it("rejects non-physical measurements without substituting a display default", () => {
    for (const distanceParsecs of [null, -1, NaN, Infinity])
      expect(getPairedBlackHoles([{ ...pair, distanceParsecs }])).toEqual([]);
    const primary = pair.components[0];
    for (const solar of [0, -1, NaN, Infinity])
      expect(
        getPairedBlackHoles([
          { ...pair, components: [{ ...primary, mass: { ...primary.mass!, solar } }] },
        ]),
      ).toEqual([]);
  });

  it("shares one canonical system across source aliases and both physical components", async () => {
    const system = await materializeCataloguedStellarSystemWithPhotometry(pair.id);
    expect(system?.landmarks).toHaveLength(2);
    expect(system?.stars).toEqual([]);
    expect(system?.planets).toEqual([]);
    expect(getNavigatorEntityTypeLabel(system!.descriptor)).toBe("Compact-object system");
    for (const alias of ["NGC7727", "Arp 222", "NGC 7727 BH2"])
      expect(searchCataloguedStellarSystems(alias).some((d) => d.id === pair.id)).toBe(true);
    for (const c of pair.components) {
      expect(getBlackHoleSystemId(c.id)).toBe(pair.id);
      expect(getCataloguedStellarSystemForObject(c.id)?.id).toBe(pair.id);
      expect(getCataloguedStellarSystemDescriptor(c.id)).toBeUndefined();
      expect(getBlackHoleForSystem(pair.id)?.id).toBe(pair.components[0].id);
      expect(
        isBlackHoleMarkerVisible(BLACK_HOLES_BY_ID.get(c.id)!, {
          level: "solar",
          galaxyId: pair.host.id,
          systemId: pair.id,
          selectedId: "earth",
          hostDiameterPixels: 0,
        }),
      ).toBe(true);
    }
    expect(getBlackHoleSystemId("gaia-bh1")).toBe("gaia-bh1-system");
  });

  it("retains source masses and asymmetric errors without asserting a Keplerian binary", () => {
    const system = materializeBlackHolePairSystem(pair.id)!;
    expect(validateCelestialSystemTopology(system.topology)).toEqual([]);
    expect(
      system.topology.nodes.every((n) => n.kind === "body" && n.bodyKind === "black-hole"),
    ).toBe(true);
    expect(system.topology.orbits).toHaveLength(1);
    expect(system.topology.orbits[0]).toMatchObject({
      binding: "unknown",
      sourceId: pair.source.id,
      geometry: { kind: "projected-separation" },
    });
    for (const component of pair.components) {
      const hole = BLACK_HOLES_BY_ID.get(component.id)!;
      expect(hole.massSolar).toBe(component.mass!.solar);
      expect(hole.blackHole.massUncertaintySolar).toBeNull();
      expect(hole.blackHole.massNote).toContain(component.mass!.note);
      expect(hole.blackHole.distanceBasis).toBe("adopted-host-distance");
      expect(hole.blackHole.orbitalPeriodDays).toBeNull();
      expect(hole.sources).toContainEqual({ label: pair.source.label, url: pair.source.url });
    }
  });

  it("uses the published sky directions at a common distance and never animates a projected separation", () => {
    const system = materializeBlackHolePairSystem(pair.id)!;
    const offsets = system.evaluateOffsets!(system.topology, 0);
    expect(system.evaluateOffsets!(system.topology, 1e14)).toEqual(offsets);
    expect(system.preservePhysicalLayout).toBe(true);
    const origin = icrsDistanceToDisplayPosition(
      system.anchorPosition.raDegrees,
      system.anchorPosition.decDegrees,
      pair.distanceParsecs!,
    );
    const applied = new Map<string, Vector3>();
    const positions = new Map(
      [...offsets].map(([id, o]) => [
        id,
        new Vector3(o.xAu, o.yAu, o.zAu).multiplyScalar(AU_DISPLAY_UNITS).add(origin),
      ]),
    );
    applyTopologyBodyPositions(system.topology, positions, (id, p) => applied.set(id, p));
    for (const c of pair.components) {
      const expected = icrsDistanceToDisplayPosition(
        c.position!.raDegrees,
        c.position!.decDegrees,
        pair.distanceParsecs!,
      );
      expect(applied.get(c.id)!.distanceTo(expected)).toBeLessThan(0.01);
    }
    const separationPc =
      applied.get(pair.components[0].id)!.distanceTo(applied.get(pair.components[1].id)!) /
      PARSEC_DISPLAY_UNITS;
    // Table 3's rounded coordinates give ~476 pc, consistent with the paper's approximate 500 pc.
    expect(separationPc).toBeGreaterThan(460);
    expect(separationPc).toBeLessThan(500);
    const geometry = system.topology.orbits[0].geometry;
    expect(
      geometry.kind === "projected-separation" &&
        (geometry.separationAu.value * AU_DISPLAY_UNITS) / PARSEC_DISPLAY_UNITS,
    ).toBeCloseTo(separationPc, 5);
  });

  it("navigates observed candidate cores without splitting a model-dependent total mass", () => {
    const descriptor = getCataloguedStellarSystemDescriptor(candidate.id)!;
    expect(canNavigateStellarEntity(descriptor)).toBe(true);
    expect(descriptor.cataloguedStarCount).toBe(0);
    expect(descriptor.cataloguedCompactObjectCount).toBe(2);
    const structure = getBlackHolePairStructure(candidate.id)!;
    expect(validateCelestialSystemTopology(structure.topology!)).toEqual([]);
    expect(
      structure.topology!.nodes.every((n) => n.kind === "body" && n.bodyKind === "unknown"),
    ).toBe(true);
    expect(structure.topology!.orbits[0].binding).toBe("candidate");
    const system = materializeBlackHolePairSystem(candidate.id)!;
    expect(system.landmarks).toHaveLength(2);
    expect(system.stars).toEqual([]);
    const positions = system.evaluateOffsets!(system.topology, 0);
    expect(system.evaluateOffsets!(system.topology, 1e14)).toEqual(positions);
    const offset = positions.get(candidate.components[1].id)!;
    const separationPc =
      (Math.hypot(offset.xAu, offset.yAu, offset.zAu) * AU_DISPLAY_UNITS) / PARSEC_DISPLAY_UNITS;
    expect(separationPc).toBeCloseTo(Math.hypot(-6.863, 1.474) * 1.06, 5);
    expect(system.anchorPosition.distanceParsecs).toBeCloseTo(242.2e6 / 1.055, 5);
    for (const c of candidate.components) {
      expect(BLACK_HOLES_BY_ID.has(c.id)).toBe(false);
      expect(getCataloguedStellarSystemDescriptor(c.id)).toBeUndefined();
      const core = OBSERVED_PAIR_LANDMARKS_BY_ID.get(c.id)!;
      expect(core.landmarkType).toBe("radio-core");
      expect(core.massSolar).toBeUndefined();
      expect(core.physicalRadiusKm).toBeUndefined();
      expect(core.blackHole).toBeUndefined();
      expect(core.catalogueContext?.systemId).toBe(candidate.id);
      expect(c.mass).toBeNull();
    }
    expect(searchCataloguedStellarSystems("4C +37.11")[0].id).toBe(candidate.id);
  });

  it("registers confirmed and observed candidate components for lazy discovery", async () => {
    const anchor = CATALOGUED_SYSTEM_APPROACH_ANCHORS.find((a) => a.systemId === pair.id)!;
    expect(anchor.objectIds).toEqual(pair.components.map((c) => c.id));
    expect((await anchor.load())?.descriptor.id).toBe(pair.id);
    const observedAnchor = CATALOGUED_SYSTEM_APPROACH_ANCHORS.find(
      (a) => a.systemId === candidate.id,
    )!;
    expect(observedAnchor.objectIds).toEqual(candidate.components.map((c) => c.id));
    expect((await observedAnchor.load())?.landmarks).toHaveLength(2);
  });
});
