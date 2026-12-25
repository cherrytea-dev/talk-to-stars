import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  validateMultipleSystemQueryDataset,
  componentCounts,
  type MultipleSystemQueryRow,
  type ComponentKind,
} from "./multipleSystemQueryDataset";
import { projectMultipleStarRecord, sourceComponentKind } from "./multipleSystemQueryAdapter";
import { executeQuery, validateQuerySpec, type QueryPredicate } from "./queryEngine";
import { parseAiQueryPlan } from "../ai/aiQueryContract";
import { presentQueryResult } from "../ai/aiQueryPresentation";
import type { MultipleStarSnapshot } from "../stellar/multipleStarCatalogTypes";
const raw: unknown = JSON.parse(
  readFileSync(
    new URL("../../../public/catalog/query/multiple-systems-v1.json", import.meta.url),
    "utf8",
  ),
);
validateMultipleSystemQueryDataset(raw);
const pack = raw;
const source = JSON.parse(
  readFileSync(
    new URL("../stellar/data/multipleStarCatalog.snapshot.json", import.meta.url),
    "utf8",
  ),
) as MultipleStarSnapshot;
const spec = (extra = {}) =>
  validateQuerySpec({ schemaVersion: 1, from: "multiple_systems", ...extra });
function sample(id: string, kinds: ComponentKind[], distance: number): MultipleSystemQueryRow {
  const members = kinds.map((kind, i) => [`${id}:${i}`, kind] as [string, typeof kind]);
  return {
    ...pack.multipleSystems[0],
    id,
    name: id,
    distance_pc: distance,
    component_count: kinds.length,
    ...componentCounts(members, kinds.length),
    membership_complete: true,
    evidence: { ...pack.multipleSystems[0].evidence, members, declaredCount: kinds.length },
  };
}
describe("catalogue stellar components and all-ties numeric extrema", () => {
  it("pins source counts, distinct hierarchy leaves and checksum without counting aggregate rows", () => {
    expect(pack.multipleSystems.length).toBeGreaterThan(6000);
    expect(pack.snapshotId).toBe(
      `${pack.datasetId}@sha256:${createHash("sha256")
        .update(JSON.stringify({ ...pack, snapshotId: "pending" }))
        .digest("hex")}`,
    );
    const castor = source.systems.find((r) => r.name === "Castor")!;
    expect(castor.components).toHaveLength(10);
    const row = projectMultipleStarRecord(castor);
    expect(row.component_count).toBe(7);
    expect(row.resolved_component_count).toBe(7);
    expect(new Set(row.evidence.members.map((m) => m[0])).size).toBe(7);
    expect(row.classification_complete).toBe(false);
    expect(row.ordinary_star_count).toBeNull();
  });
  it("counts reviewed brown dwarfs and nested systems without double-counting an inner boundary or planets", () => {
    const epsilon = pack.multipleSystems.find(
      (r) => r.component_count === 3 && r.brown_dwarf_count === 2,
    )!;
    expect(epsilon).toBeDefined();
    expect(epsilon.ordinary_star_count).toBe(1);
    expect(epsilon.without_brown_dwarf_count).toBe(1);
    const alpha = pack.multipleSystems.find((r) => r.id === "alpha-centauri")!;
    expect(alpha.component_count).toBe(3);
    expect(alpha.distance_pc).toBeGreaterThan(1);
    expect(alpha.distance_pc).toBeLessThan(2);
    expect(alpha.evidence.members).toHaveLength(3);
    expect(
      pack.multipleSystems.some((r) =>
        ["alpha-centauri-ab-system", "wds:system:14396-6050:ab"].includes(r.id),
      ),
    ).toBe(false);
    const luhman = pack.multipleSystems.find((r) => r.name === "Luhman 16 AB")!;
    expect(luhman.component_count).toBe(2);
    expect(luhman.resolved_component_count).toBe(1);
    expect(luhman.brown_dwarf_count).toBeNull();
    expect(luhman.component_kinds).toContain("brown-dwarf");
  });
  it("never turns an uncertain spectral class or absent evidence into a type or zero", () => {
    for (const s of [undefined, "WD?", "L4", "M3+DA", "G2:"])
      expect(sourceComponentKind(s)).toBe("unknown");
    expect(sourceComponentKind("DA2.5")).toBe("white-dwarf");
    expect(sourceComponentKind("G2V")).toBe("star");
    expect(sourceComponentKind("L4", "brown-dwarf")).toBe("brown-dwarf");
    const unknown = componentCounts(
      [
        ["a", "star"],
        ["b", "unknown"],
      ],
      2,
    );
    expect(unknown.black_hole_count).toBeNull();
    expect(unknown.without_brown_dwarf_count).toBeNull();
    expect(() =>
      componentCounts(
        [
          ["a", "star"],
          ["a", "star"],
        ],
        2,
      ),
    ).toThrow();
  });
  it("returns all maximum ties after filtering, across page boundaries, with unknown rank values disclosed", async () => {
    const a = sample("a", ["star", "star", "star", "star"], 10);
    const b = sample("b", ["star", "star", "star", "star"], 20);
    const c = sample(
      "outside",
      Array.from({ length: 8 }, () => "star"),
      200,
    );
    const d = sample("untyped", ["unknown", "unknown", "unknown", "unknown", "unknown"], 30);
    const data = { ...pack, multipleSystems: [a, b, c, d] };
    const query = spec({
      where: { op: "lt", field: "distance_pc", value: 50 },
      extremum: { field: "ordinary_star_count", kind: "max" },
      limit: 1,
    });
    const result = await executeQuery(query, data);
    expect(result.extremum).toMatchObject({ value: 4, candidateCount: 3, unknownValueCount: 1 });
    expect(result.totalMatched).toBe(2);
    expect(result.rows.map((r) => r.id)).toEqual(["a"]);
    const second = await executeQuery(query, data, result.nextCursor!);
    expect(second.rows.map((r) => r.id)).toEqual(["b"]);
    expect(second.nextCursor).toBeNull();
    await expect(
      executeQuery(
        spec({ ...query, extremum: { field: "ordinary_star_count", kind: "min" } }),
        data,
        result.nextCursor!,
      ),
    ).rejects.toThrow("different query");
    const none = await executeQuery(
      spec({ extremum: { field: "ordinary_star_count", kind: "max" } }),
      { ...pack, multipleSystems: [d] },
    );
    expect(none.rows).toEqual([]);
    expect(none.extremum?.value).toBeNull();
  });
  it("finds the source-backed leader and counts compact remnants using scientific memberships", async () => {
    const result = await executeQuery(
      spec({ extremum: { field: "component_count", kind: "max" } }),
      pack,
    );
    expect(result.extremum?.value).toBe(8);
    expect(result.rows.map((r) => r.id)).toEqual(["wds:system:11596-7813"]);
    const bh = await executeQuery(
      spec({ where: { op: "contains", field: "component_kinds", value: "black-hole" } }),
      pack,
    );
    expect(bh.totalMatched).toBeGreaterThan(10);
    expect(bh.rows.some((r) => r.values.name?.includes("V404"))).toBe(true);
    const v404 = pack.multipleSystems.find((r) => r.name.includes("V404"))!;
    expect(v404.component_count).toBe(3);
    expect(v404.black_hole_count).toBe(1);
    const doubleRemnant = pack.multipleSystems.find(
      (r) => r.neutron_star_count === 1 && r.white_dwarf_count === 1,
    )!;
    expect(doubleRemnant.component_count).toBe(2);
    const ru = presentQueryResult(result, "ru"),
      en = presentQueryResult(result, "en");
    expect(ru.content).toContain("8");
    expect(ru.content).toContain("коричневые");
    expect(ru.trace).toEqual(en.trace);
    expect(JSON.stringify(ru.trace)).not.toMatch(/[а-яё]/i);
  });
  it("combines total count and known-kind presence without requiring complete classification or exactly one black hole", async () => {
    const one = sample("one", ["black-hole", "star", "star", "star"], 10);
    const two = sample("two", ["black-hole", "black-hole", "star", "star"], 20);
    const partial = sample("partial", ["black-hole", "unknown", "unknown", "unknown"], 30);
    const none = sample("none", ["star", "star", "star", "star"], 40);
    const otherCount = sample("three", ["black-hole", "star", "star"], 50);
    const data = { ...pack, multipleSystems: [one, two, partial, none, otherCount] };
    const total: QueryPredicate = { op: "eq", field: "component_count", value: 4 };
    const presence = spec({
      where: {
        op: "and",
        args: [total, { op: "contains", field: "component_kinds", value: "black-hole" }],
      },
    });
    expect((await executeQuery(presence, data)).rows.map((r) => r.id)).toEqual([
      "one",
      "partial",
      "two",
    ]);
    const exact = spec({
      where: { op: "and", args: [total, { op: "eq", field: "black_hole_count", value: 1 }] },
    });
    expect((await executeQuery(exact, data)).rows.map((r) => r.id)).toEqual(["one"]);
    const empty = await executeQuery(presence, pack);
    expect(empty.totalMatched).toBe(0);
    expect(presentQueryResult(empty, "ru").content).toContain(
      "не нашёл систем с таким сочетанием условий",
    );
    expect(presentQueryResult(empty, "en").content).toContain("does not establish that none exist");
  });

  it("preserves follow-up scope and extrema while switching back to planetary queries cleanly", () => {
    const initial = spec({
      extremum: { field: "component_count", kind: "max" },
      scope: { mode: "local-only", datasets: [pack.datasetId], snapshotId: pack.snapshotId },
    });
    const plan = parseAiQueryPlan(
      {
        schemaVersion: 1,
        outcome: {
          kind: "query",
          draft: {
            from: "multiple_systems",
            where: { op: "lt", field: "distance_pc", value: 100 },
            orderBy: [{ field: "id", direction: "asc" }],
            limit: 100,
            extremum: initial.extremum,
          },
        },
      },
      initial,
    );
    expect(plan).toMatchObject({
      kind: "query",
      query: { scope: initial.scope, extremum: initial.extremum },
    });
    const switched = parseAiQueryPlan(
      {
        schemaVersion: 1,
        outcome: {
          kind: "query",
          draft: {
            from: "systems",
            where: { op: "eq", field: "catalogued_confirmed_planet_count", value: 8 },
            orderBy: [{ field: "id", direction: "asc" }],
            limit: 100,
            extremum: null,
          },
        },
      },
      initial,
    );
    expect(switched).toMatchObject({
      kind: "query",
      query: { from: "systems", scope: { datasets: ["atlas-planetary-systems"] } },
    });
    if (switched.kind === "query") expect(switched.query.extremum).toBeUndefined();
  });
  it("rejects unsafe extrema, scalar collection filters, contradictory evidence and forged identities", () => {
    for (const field of ["name", "navigable", "component_kinds", "invented"])
      expect(() => spec({ extremum: { field, kind: "max" } })).toThrow();
    expect(() =>
      spec({ extremum: { field: "component_count", kind: "max", tieLimit: 1 } }),
    ).toThrow();
    expect(() =>
      spec({ where: { op: "eq", field: "component_kinds", value: "star" } as QueryPredicate }),
    ).toThrow();
    const row = pack.multipleSystems[0];
    for (const bad of [
      { ...row, component_count: -1 },
      { ...row, ordinary_star_count: 999 },
      { ...row, evidence: { ...row.evidence, members: [["x", "planet"]] } },
    ])
      expect(() =>
        validateMultipleSystemQueryDataset({ ...pack, multipleSystems: [bad] }),
      ).toThrow();
    expect(() =>
      validateMultipleSystemQueryDataset({ ...pack, multipleSystems: [row, row] }),
    ).toThrow();
  });
});
