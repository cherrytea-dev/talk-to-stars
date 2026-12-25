import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  NEUTRON_STAR_RECORDS,
  NEUTRON_STAR_SOURCE,
  neutronHost,
} from "../neutron-stars/neutronStarCatalog";
import {
  classifyAtnfSource,
  createPulsarQueryDataset,
  validatePulsarQueryDataset,
} from "./pulsarQueryDataset";
import {
  executeQuery,
  validateQuerySpec,
  planetCountQuery,
  type QueryPredicate,
} from "./queryEngine";
import { parseAiQueryPlan } from "../ai/aiQueryContract";
import { presentQueryResult } from "../ai/aiQueryPresentation";
const bytes = readFileSync(
  new URL("../../../public/catalog/query/atnf-objects-v1.json", import.meta.url),
);
const pack: unknown = JSON.parse(bytes.toString());
validatePulsarQueryDataset(pack);
const spec = (where?: QueryPredicate) =>
  validateQuerySpec({ schemaVersion: 1, from: "pulsars", ...(where ? { where } : {}) });
const broad: QueryPredicate = { op: "eq", field: "is_pulsar", value: true };

describe("ATNF projection through the shared query core", () => {
  it("pins every source row and scientific values within the existing Worker byte budget", () => {
    expect(bytes.byteLength).toBeLessThan(5 * 1024 * 1024);
    const hash = createHash("sha256")
      .update(JSON.stringify({ ...pack, snapshotId: "pending" }))
      .digest("hex");
    expect(pack.snapshotId).toBe(`${pack.datasetId}@sha256:${hash}`);
    expect(pack.pulsars).toHaveLength(4503);
    expect(pack.pulsars.filter((r) => r.navigable)).toHaveLength(4429);
    expect(pack.pulsars.filter((r) => r.is_pulsar === true)).toHaveLength(4462);
    const raw = new Map(NEUTRON_STAR_RECORDS.map((r) => [`atnf:${r.name}`, r]));
    for (const row of pack.pulsars) {
      const record = raw.get(row.id)!;
      expect(row.spin_period_s).toBe(record.periodSeconds);
      expect(row.distance_pc).toBe(record.distance.parsecs);
      expect(row.distance_basis).toBe(record.distance.method);
      expect(row.evidence.rawTypeCodes).toBe(record.typeCodes);
      expect(row.navigationId).toBe(neutronHost(record)?.objectId ?? row.id);
      expect(row).not.toHaveProperty("radius_km");
      expect(row).not.toHaveProperty("visualPeriodSeconds");
    }
  });
  it.each([
    ["", true, "rotation-powered"],
    ["HE[x],NRAD[y]", true, "rotation-powered"],
    ["RRAT[x]", true, "rrat"],
    ["AXP[x],NRAD[y]", false, "magnetar"],
    ["XINS,NRAD", false, "thermal-isolated"],
    ["RRAT(?)", null, "uncertain"],
    ["AXP(?)", null, "uncertain"],
    ["NEWTYPE", null, "unclassified"],
  ])(
    "classifies TYPE=%s without losing uncertainty or excluding radio-quiet sources",
    (raw, is_pulsar, pulsar_class) => {
      expect(classifyAtnfSource(String(raw))).toEqual({ is_pulsar, pulsar_class });
    },
  );
  it("preserves full counts, unknowns, aliases, adopted distance evidence and source references", async () => {
    const all = await executeQuery({ ...spec(), from: "atnf", where: undefined }, pack);
    expect(all.totalMatched).toBe(4503);
    expect(all.rows).toHaveLength(100);
    expect((await executeQuery(spec(broad), pack)).totalMatched).toBe(4462);
    expect(
      (
        await executeQuery(
          {
            ...spec({ op: "eq", field: "navigable", value: false }),
            from: "atnf",
            where: { op: "eq", field: "navigable", value: false },
          },
          pack,
        )
      ).totalMatched,
    ).toBe(74);
    expect(
      (
        await executeQuery(
          { ...spec(), from: "atnf", where: { op: "is-null", field: "spin_period_s" } },
          pack,
        )
      ).totalMatched,
    ).toBe(63);
    const geminga = await executeQuery(
      spec({ op: "eq", field: "name", value: "  geminga " }),
      pack,
    );
    expect(geminga.rows.map((r) => r.id)).toEqual(["atnf:J0633+1746"]);
    expect(geminga.rows[0].values.is_pulsar).toBe(true);
    const named = await executeQuery(
      spec({ op: "eq", field: "name", value: "PSR B0531+21" }),
      pack,
    );
    expect(named.rows[0].id).toBe("atnf:J0534+2200");
    expect(named.rows[0].evidence).toHaveProperty("sourceFields.F0");
    expect(named.rows[0].evidence).toHaveProperty("references.0.citation");
    const reply = presentQueryResult(named, "ru");
    expect(reply.content).toContain("ATNF");
    expect(reply.trace).toEqual(presentQueryResult(named, "en").trace);
    expect(JSON.stringify(reply.trace)).not.toMatch(/[а-яё]/i);
  });
  it("keeps strict millisecond, Hz and distance boundaries and nulls through pagination", async () => {
    const synthetic = createPulsarQueryDataset(
      [0.001999, 0.002, 0.002001, null].map((period, i) => ({
        ...NEUTRON_STAR_RECORDS[0],
        name: `fixture-spin-${i}`,
        bName: null,
        periodSeconds: period,
        typeCodes: "",
        distance: {
          ...NEUTRON_STAR_RECORDS[0].distance,
          parsecs: [999, 1000, 1001, null][i],
          method: i === 3 ? "unavailable" : "independent",
        },
      })),
      NEUTRON_STAR_SOURCE,
    );
    synthetic.snapshotId = "fixture:spin-boundaries";
    const faster = await executeQuery(
      spec({ op: "gt", field: "spin_frequency_hz", value: 500, unit: "hertz" }),
      synthetic,
    );
    expect(faster.rows.map((r) => r.id)).toEqual(["atnf:fixture-spin-0"]);
    expect(faster.unknownPredicateCount).toBe(1);
    expect(
      (
        await executeQuery(
          spec({ op: "lt", field: "spin_period_s", value: 0.002, unit: "second" }),
          synthetic,
        )
      ).rows.map((r) => r.id),
    ).toEqual(["atnf:fixture-spin-0"]);
    expect(
      (
        await executeQuery(
          spec({ op: "lt", field: "distance_pc", value: 1000, unit: "parsec" }),
          synthetic,
        )
      ).rows.map((r) => r.id),
    ).toEqual(["atnf:fixture-spin-0"]);
    const first = await executeQuery(
      { ...spec(), orderBy: [{ field: "spin_period_s", direction: "desc" }], limit: 2 },
      synthetic,
    );
    const next = await executeQuery(first.resolvedQuery.spec, synthetic, first.nextCursor!);
    expect([...first.rows, ...next.rows].map((r) => r.id)).toEqual([
      "atnf:fixture-spin-2",
      "atnf:fixture-spin-1",
      "atnf:fixture-spin-0",
      "atnf:fixture-spin-3",
    ]);
    expect(() =>
      validateQuerySpec({
        ...spec(),
        where: { op: "lt", field: "spin_period_s", value: 10, unit: "millisecond" },
      }),
    ).toThrow();
  });
  it("enforces the view population idempotently, even when a draft omits it or tries an OR bypass", async () => {
    const implicit = spec({ op: "lt", field: "distance_pc", value: 1000, unit: "parsec" });
    expect(validateQuerySpec(implicit)).toEqual(implicit);
    expect((await executeQuery(implicit, pack)).totalMatched).toBe(316);
    expect(
      (
        await executeQuery(
          { ...implicit, from: "atnf", where: { op: "lt", field: "distance_pc", value: 1000 } },
          pack,
        )
      ).totalMatched,
    ).toBe(321);
    expect(
      (
        await executeQuery(
          spec({ op: "or", args: [broad, { op: "eq", field: "pulsar_class", value: "magnetar" }] }),
          pack,
        )
      ).totalMatched,
    ).toBe(4462);
  });

  it("switches projections, pins follow-ups and preserves typed-plan/direct result equivalence", async () => {
    const where: QueryPredicate = {
      op: "and",
      args: [broad, { op: "lt", field: "spin_period_s", value: 0.01, unit: "second" }],
    };
    const compile = (previous = planetCountQuery()) =>
      parseAiQueryPlan(
        {
          schemaVersion: 1,
          outcome: {
            kind: "query",
            draft: {
              from: "pulsars",
              where,
              orderBy: [{ field: "id", direction: "asc" }],
              limit: 100,
            },
          },
        },
        previous,
      );
    const plan = compile();
    if (plan.kind !== "query") throw new Error("Expected query");
    expect(plan.query.scope.datasets).toEqual([pack.datasetId]);
    expect(plan.query.scope.snapshotId).toBeUndefined();
    const answer = await executeQuery(plan.query, pack);
    expect(answer.rows.map((r) => r.id)).toEqual(
      (await executeQuery(spec(where), pack)).rows.map((r) => r.id),
    );
    const follow = compile(answer.resolvedQuery.spec);
    if (follow.kind !== "query") throw new Error("Expected query");
    expect(follow.query.scope).toEqual(answer.resolvedQuery.spec.scope);
    expect(answer.totalMatched).toBe(746);
  });
  it("rejects source corruption, invented measurements and incompatible datasets", () => {
    for (const where of [
      { op: "lt", field: "radius_km", value: 15 },
      { op: "eq", field: "mass_class", value: "stellar-mass" },
      { op: "exists", relation: "planets", where: broad },
    ])
      expect(() => validateQuerySpec({ ...spec(), where })).toThrow();
    expect(() =>
      validateQuerySpec({
        ...spec(),
        scope: { mode: "local-only", datasets: ["atlas-black-hole-objects"] },
      }),
    ).toThrow();
    for (const changed of [
      { ...pack, pulsars: [pack.pulsars[0], pack.pulsars[0]] },
      { ...pack, pulsars: [{ ...pack.pulsars[0], spin_period_s: 0 }] },
      { ...pack, pulsars: [{ ...pack.pulsars[0], spin_frequency_hz: 12345 }] },
      { ...pack, pulsars: [{ ...pack.pulsars[0], is_pulsar: false }] },
      {
        ...pack,
        pulsars: [
          {
            ...pack.pulsars[0],
            evidence: { ...pack.pulsars[0].evidence, referenceCodes: ["invented"] },
          },
        ],
      },
    ])
      expect(() => validatePulsarQueryDataset(changed)).toThrow();
  });
});
