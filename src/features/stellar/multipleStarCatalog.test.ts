import { describe, expect, it } from "vitest";
import { validateCelestialSystemTopology } from "../celestial/celestialSystemTopology";
import { CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID } from "../cosmos/constellationFigureStars.generated";
import { STELLAR_OBJECTS_BY_ID } from "./stellarCatalog";
import {
  getCataloguedStellarSystemForObject,
  materializeCataloguedStellarSystem,
  searchCataloguedStellarSystems,
} from "./cataloguedStellarSystem";
import {
  materializeMultipleStarSystem,
  MULTIPLE_STAR_SNAPSHOT,
  searchMultipleStarSystems,
} from "./multipleStarCatalog";

describe("catalogued multiple stars independent of planets", () => {
  it("materializes KIC 5952403 when the source anchor names the unresolved whole system", () => {
    const descriptor = searchCataloguedStellarSystems("KIC 5952403")[0];
    const system = materializeCataloguedStellarSystem(descriptor.id)!;
    expect(system.stars).toHaveLength(3);
    expect(system.planets).toEqual([]);
    expect(system.topology.spatialAnchor).toMatchObject({
      address: { systemId: descriptor.id, nodeId: system.topology.rootNodeId },
      basis: "modelled",
    });
    expect(validateCelestialSystemTopology(system.topology)).toEqual([]);
    const offsets = system.evaluateOffsets!(system.topology, Date.UTC(2026, 10, 27));
    for (const coordinate of Object.values(offsets.get(system.topology.rootNodeId)!))
      expect(coordinate).toBeCloseTo(0, 12);
    expect([...offsets.values()].every((p) => Object.values(p).every(Number.isFinite))).toBe(true);
  });

  it("materializes every system advertised as spatially navigable with an existing anchor", () => {
    for (const record of MULTIPLE_STAR_SNAPSHOT.systems.filter(
      (r) => r.capabilities.spatialNavigation,
    )) {
      const system = materializeMultipleStarSystem(record.id)!;
      expect(system, record.id).toBeDefined();
      expect(
        system.topology.nodes.some((n) => n.id === system.topology.spatialAnchor.address.nodeId),
        record.id,
      ).toBe(true);
    }
  });

  it("admits only complete, spatially renderable hierarchies with unique existing identities", () => {
    expect(MULTIPLE_STAR_SNAPSHOT.systems.length).toBeGreaterThan(5_000);
    const owners = new Map<string, string>();
    for (const record of MULTIPLE_STAR_SNAPSHOT.systems.filter(
      (r) => r.capabilities.spatialNavigation,
    )) {
      expect(record.anchor!.distanceParsecs).toBeGreaterThan(0);
      expect(record.subsystems.filter((r) => r.parent === "*")).toHaveLength(1);
      expect(
        record.subsystems.every(
          (r) =>
            r.relativeAxisAu !== undefined ||
            (r.periodDays && r.primaryMassSolar && r.secondaryMassSolar),
        ),
      ).toBeTruthy();
      for (const binding of record.bindings) {
        expect(owners.get(binding.objectId) ?? record.id).toBe(record.id);
        owners.set(binding.objectId, record.id);
      }
    }
    for (const source of Object.values(MULTIPLE_STAR_SNAPSHOT.sources))
      expect(source.sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("uses current catalogue multiplicity, including Castor's seven components", () => {
    const descriptor = searchCataloguedStellarSystems("Castor")[0];
    const materialized = materializeCataloguedStellarSystem(descriptor.id)!;
    expect(descriptor.cataloguedStarCount).toBe(7);
    expect(materialized.stars).toHaveLength(7);
    expect(materialized.planets).toEqual([]);
    expect(validateCelestialSystemTopology(materialized.topology)).toEqual([]);
    expect(new Set(materialized.stars.map((s) => s.id)).size).toBe(7);
  });

  it("keeps an unresolved HIP source attached to its subsystem, not to an invented component", () => {
    const descriptor = getCataloguedStellarSystemForObject("hip-36850")!;
    const system = materializeCataloguedStellarSystem(descriptor.id)!;
    expect(system.sourceBindings).toContainEqual({
      objectId: "hip-36850",
      nodeId: "msc-subsystem-A",
      kind: "unresolved-subsystem",
    });
    expect(system.stars.some((s) => s.id === "hip-36850")).toBe(false);
    expect(system.descriptor.aliases).toContain("HIP 36850");
  });

  it("reuses Rigel and Sirius B without changing approved stellar records", () => {
    const rigel = materializeCataloguedStellarSystem(
      getCataloguedStellarSystemForObject("hip-24436")!.id,
    )!;
    expect(rigel.stars.find((s) => s.id === "hip-24436")).toBe(
      CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.get("hip-24436"),
    );
    const sirius = materializeCataloguedStellarSystem(
      getCataloguedStellarSystemForObject("gaia-sirius-b")!.id,
    )!;
    expect(sirius.stars).toHaveLength(2);
    expect(sirius.stars.find((s) => s.id === "gaia-sirius-b")).toBe(
      STELLAR_OBJECTS_BY_ID.get("gaia-sirius-b"),
    );
    expect(sirius.descriptor.topologySource).toBe("orb6");
  });

  it("keeps eccentric binary components mass balanced at all phases", () => {
    const descriptor = searchMultipleStarSystems("Algol")[0];
    const record = MULTIPLE_STAR_SNAPSHOT.systems.find((r) => r.id === descriptor.id)!;
    const system = materializeMultipleStarSystem(descriptor.id)!;
    for (const time of [Date.UTC(2000, 0, 1), Date.UTC(2026, 0, 1), Date.UTC(2040, 0, 1)]) {
      const offsets = system.evaluateOffsets!(system.topology, time);
      for (const row of record.subsystems) {
        if (!row.primaryMassSolar || !row.secondaryMassSolar) continue;
        const aggregates = new Set(record.subsystems.map((r) => r.parent));
        const node = (label: string) =>
          label === "*"
            ? "msc-root"
            : `${aggregates.has(label) ? "msc-subsystem" : "msc-component"}-${label}`;
        const a = offsets.get(node(row.primary))!;
        const b = offsets.get(node(row.secondary))!;
        const centre = offsets.get(node(row.parent))!;
        for (const key of ["xAu", "yAu", "zAu"] as const)
          expect(
            (a[key] - centre[key]) * row.primaryMassSolar +
              (b[key] - centre[key]) * row.secondaryMassSolar,
          ).toBeCloseTo(0, 7);
      }
    }
  });

  it("uses identical world-frame geometry for guides and positions and preserves the source anchor", () => {
    const system = materializeCataloguedStellarSystem(searchMultipleStarSystems("Algol")[0].id)!;
    for (const orbit of system.topology.orbits) {
      if (orbit.geometry.kind !== "keplerian") continue;
      const time = (orbit.geometry.epochJulianDate!.value - 2440587.5) * 86400000;
      const positions = system.evaluateOffsets!(system.topology, time);
      const body = positions.get(orbit.orbiterId)!;
      const centre = positions.get(orbit.centreId)!;
      const guide = system.orbitPaths!.get(orbit.id)![0];
      for (const key of ["xAu", "yAu", "zAu"] as const)
        expect(body[key] - centre[key]).toBeCloseTo(guide[key], 7);
    }
    const reference = system.evaluateOffsets!(system.topology, Date.UTC(2000, 0, 1, 12));
    for (const coordinate of Object.values(
      reference.get(system.topology.spatialAnchor.address.nodeId)!,
    ))
      expect(coordinate).toBeCloseTo(0, 12);
  });

  it("keeps the barycentre fixed while the catalogue anchor component moves", () => {
    const system = materializeMultipleStarSystem(searchMultipleStarSystems("Algol")[0].id)!;
    const reference = system.evaluateOffsets!(system.topology, Date.UTC(2000, 0, 1, 12));
    const later = system.evaluateOffsets!(system.topology, Date.UTC(2026, 0, 1, 12));
    expect(later.get(system.topology.rootNodeId)).toEqual(
      reference.get(system.topology.rootNodeId),
    );
    const address = system.topology.spatialAnchor.address.nodeId;
    const first = reference.get(address)!;
    const second = later.get(address)!;
    expect(
      Math.hypot(second.xAu - first.xAu, second.yAu - first.yAu, second.zAu - first.zAu),
    ).toBeGreaterThan(0.01);
  });

  it("keeps the existing planet-bearing systems and curated systems authoritative", () => {
    const kelt = searchCataloguedStellarSystems("KELT-4");
    expect(kelt.filter((s) => s.id === kelt[0].id)).toHaveLength(1);
    expect(materializeCataloguedStellarSystem(kelt[0].id)?.planets.map((p) => p.name)).toContain(
      "KELT-4 A b",
    );
    expect(
      MULTIPLE_STAR_SNAPSHOT.systems.some((s) =>
        s.bindings.some((b) => b.objectId === "alpha-centauri-a"),
      ),
    ).toBe(false);
    expect(searchCataloguedStellarSystems("x")).toEqual([]);
  });
});
