import { createAtlasHostChain } from "../atlas/atlasHostChain";
import { describe, expect, it } from "vitest";
import {
  COMPACT_BINARY_SYSTEMS,
  getCompactBinaryForObject,
  getCompactBinaryStructure,
  materializeCompactBinarySystem,
  searchCompactBinarySystems,
} from "./compactBinarySystems";
import { COMPACT_BINARY_RECORDS } from "./compactBinarySnapshot";
import { BLACK_HOLES_BY_ID, getBlackHoleSystemId } from "../cosmos/blackHoleCatalog";
import { validateCelestialSystemTopology } from "../celestial/celestialSystemTopology";
import { evaluateCataloguedTopologyOffsets } from "../stellar/cataloguedTopologyMotion";
import { buildNavigatorTree, searchNavigatorTree } from "../../catalog/navigatorTree";
import {
  materializeCataloguedStellarSystem,
  getCataloguedStellarSystemForObject,
  getCataloguedStellarSystemDescriptor,
} from "../stellar/cataloguedStellarSystem";
import { applyTopologyBodyPositions } from "../celestial/applyTopologyBodyPositions";
import { getEstimatedStellarRadiusSolar } from "../stellar/stellarCatalog";
import { buildStellarObjectDataSections } from "../../labs/objectDataSources";

const known = [
  "cygnus-x-1",
  "gaia-bh1",
  "gaia-bh2",
  "gaia-bh3",
  "v404-cygni",
  "m33-x-7",
  "lmc-x-1",
  "lmc-x-3",
];
describe("catalogue compact binaries", () => {
  it("opens Her X-1 by either full name and binds the donor's heating to its orbiting pulsar", () => {
    const descriptor = searchCompactBinarySystems("Hercules X-1")[0];
    expect(searchCompactBinarySystems("HZ Herculis")[0]).toBe(descriptor);
    const system = materializeCataloguedStellarSystem(descriptor.id)!;
    const donor = system.stars.find((s) => s.name === "HZ Herculis")!;
    const pulsar = system.stars.find((s) => s.neutronStar)!;
    expect(donor.irradiation).toMatchObject({
      sourceObjectId: pulsar.id,
      spinPeriodSeconds: pulsar.neutronStar!.periodSeconds,
    });
    expect(pulsar.irradiation).toBeUndefined();
    expect(pulsar.neutronStar?.catalogue?.radioBeams).toBe(false);
    expect(pulsar.neutronStar?.compactMassSolar).toBe(1.5);
    expect(
      buildStellarObjectDataSections(donor).find((s) => s.id === "irradiation")?.sources,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ url: "https://arxiv.org/abs/astro-ph/9909449" }),
      ]),
    );
    const tree = buildNavigatorTree("solar", "all", [], descriptor.id, false, [], [system]);
    expect(
      searchNavigatorTree(tree, "HZ Herculis").some((r) => r.node.entity.id === donor.id),
    ).toBe(true);
  });
  it("validates all imported hierarchies and keeps uncertain classifications inspectable", () => {
    expect(COMPACT_BINARY_SYSTEMS.length).toBeGreaterThan(300);
    expect(
      COMPACT_BINARY_RECORDS.filter((r) => /CXOGlb J0024/.test(r.sourceRow)).length,
    ).toBeGreaterThan(2);
    expect(
      COMPACT_BINARY_SYSTEMS.filter(
        (s, i, all) => all.findIndex((other) => other.id === s.id) !== i,
      ).map((s) => ({ id: s.id, aliases: s.aliases })),
    ).toEqual([]);
    for (const descriptor of COMPACT_BINARY_SYSTEMS) {
      expect(createAtlasHostChain({ stellarSystemId: descriptor.id }).stellarSystemId).toBe(
        descriptor.id,
      );
      const structure = getCompactBinaryStructure(descriptor.id)!;
      expect(validateCelestialSystemTopology(structure.topology!)).toEqual([]);
      if (!descriptor.capabilities?.spatialNavigation)
        expect(materializeCompactBinarySystem(descriptor.id)).toBeUndefined();
    }
    const ambiguous = COMPACT_BINARY_RECORDS.find((r) => r.compactKind === "unknown")!;
    const descriptor = searchCompactBinarySystems(ambiguous.aliases[0], 500).find((s) =>
      s.aliases.includes(ambiguous.id),
    )!;
    expect(descriptor.capabilities?.spatialNavigation).toBe(false);
    expect(
      getCompactBinaryStructure(descriptor.id)?.components.some((c) => c.label === "unknown"),
    ).toBe(true);
  });
  it.each(known)(
    "connects %s through the shared loader, preserving BH identity and anchor",
    (id) => {
      const hole = BLACK_HOLES_BY_ID.get(id)!;
      const descriptor = getCataloguedStellarSystemForObject(id)!;
      expect(descriptor.id).toBe(getBlackHoleSystemId(id));
      expect(getCataloguedStellarSystemDescriptor(id)).toBeUndefined();
      const system = materializeCataloguedStellarSystem(descriptor.id)!;
      expect(system.landmarks).toEqual([hole]);
      expect(system.stars.length).toBe(id === "v404-cygni" ? 2 : 1);
      expect(system.anchorPosition).toEqual({
        raDegrees: hole.raDegrees,
        decDegrees: hole.decDegrees,
        distanceParsecs: hole.distanceParsecs,
      });
      const tree = buildNavigatorTree("solar", "all", [], descriptor.id, false, [], [system]);
      expect(
        searchNavigatorTree(tree, id === "v404-cygni" ? "distant companion" : "donor"),
      ).not.toHaveLength(0);
      expect(searchNavigatorTree(tree, hole.name).some((r) => r.node.entity.id === hole.id)).toBe(
        true,
      );
      const positions = evaluateCataloguedTopologyOffsets(system.topology, Date.UTC(2026, 10, 27));
      const applied = new Map();
      applyTopologyBodyPositions(system.topology, positions, (objectId, position) =>
        applied.set(objectId, position),
      );
      expect(applied.has(hole.id)).toBe(true);
      expect(applied.get(hole.id)).not.toEqual(applied.get(system.stars[0].id));
      const compact = positions.get("compact")!,
        donor = positions.get("donor")!;
      const record = COMPACT_BINARY_RECORDS.find(
        (r) => getCompactBinaryForObject(`${r.id}:donor`)?.id === system.descriptor.id,
      )!;
      for (const axis of ["xAu", "yAu", "zAu"] as const)
        expect(
          compact[axis] * hole.massSolar + donor[axis] * record.companionMassSolar!,
        ).toBeCloseTo(0, 10);
    },
  );
  it("retains the V404 tertiary's projected separation without inventing its period", () => {
    const s = materializeCompactBinarySystem("v404-cygni-system")!;
    const relation = s.topology.orbits.find((o) => o.orbiterId === "tertiary")!;
    expect(relation.geometry).toMatchObject({
      kind: "projected-separation",
      separationAu: { value: 3500, basis: "real" },
    });
    const first = evaluateCataloguedTopologyOffsets(s.topology, 0).get("tertiary");
    expect(evaluateCataloguedTopologyOffsets(s.topology, 1e12).get("tertiary")).toEqual(first);
    expect(s.topology.nodes.some((n) => n.kind === "barycentre" && n.role === "subsystem")).toBe(
      true,
    );
  });
  it("imports accreting neutron stars with their own provenance and the approved compact surface policy", () => {
    const descriptor = searchCompactBinarySystems("Sco X-1")[0];
    const system = materializeCataloguedStellarSystem(descriptor.id)!;
    const star = system.stars.find((s) => s.neutronStar)!;
    expect(star.neutronStar?.catalogue?.label).toContain("Fortin");
    expect(star.neutronStar?.catalogue?.radioBeams).toBe(false);
    expect(getEstimatedStellarRadiusSolar(star)).toBe(12 / 695700);
    const sections = buildStellarObjectDataSections(star);
    expect(sections.find((s) => s.id === "position")?.sources[0].label).toContain("Fortin");
    expect(sections.find((s) => s.id === "position")?.sources[0].label).not.toContain("ATNF");
  });
});
