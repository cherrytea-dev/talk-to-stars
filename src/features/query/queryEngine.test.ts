import { exportQueryCsv } from "./queryResultCsv";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import auditReport from "../../../reports/query-data-audit.json";
import { auditExoplanetQueryData } from "./exoplanetQueryAudit";
import {
  QUERY_FIXTURE_EXPECTED,
  QUERY_FIXTURE_HOST_REVISION,
  QUERY_FIXTURE_HOSTS,
  QUERY_FIXTURE_SOURCE,
} from "./fixtures/exoplanetQueryFixture";
import { createQueryDataset, validateQueryDataset, type QueryDataset } from "./queryDataset";
import {
  executeQuery,
  planetCountQuery,
  validateQuerySpec,
  type QueryPredicate,
} from "./queryEngine";

const audit = auditExoplanetQueryData(
  QUERY_FIXTURE_SOURCE,
  QUERY_FIXTURE_HOSTS,
  QUERY_FIXTURE_HOST_REVISION,
);
const data = createQueryDataset(
  audit,
  {
    retrievedAt: QUERY_FIXTURE_SOURCE.retrievedAt,
    planetRevision: "fixture:planets:v1",
    hostRevision: QUERY_FIXTURE_HOST_REVISION,
    mappingRevision: "fixture:mapping:v1",
    contractVersion: 1,
    pinnedPlanets: audit.planets.length,
    deferredPlanets: 1,
    unresolvedSystems: 2,
  },
  "fixture:v1",
);
const where = (predicate: QueryPredicate) => ({ ...planetCountQuery(), where: predicate });

describe("scientific query executor", () => {
  it("executes Q01/Q02 with distinct counts and includes table-only results", async () => {
    const exact = await executeQuery(planetCountQuery(), data);
    expect(exact.rows.map(({ id }) => id)).toEqual(QUERY_FIXTURE_EXPECTED.q01);
    expect(exact.unknownPredicateCount).toBe(2);
    expect(exact.rows.find(({ id }) => id.endsWith(":table-only"))?.navigable).toBe(false);
    expect((await executeQuery(planetCountQuery(4, "gte"), data)).rows.map(({ id }) => id)).toEqual(
      QUERY_FIXTURE_EXPECTED.q02,
    );
  });

  it("executes Q03 through the named planet relation without radius fallback", async () => {
    const result = await executeQuery(
      where({
        op: "exists",
        relation: "planets",
        where: {
          op: "and",
          args: [
            { op: "gte", field: "radius_earth", value: 0.8, unit: "earth-radius" },
            { op: "lte", field: "radius_earth", value: 1.5, unit: "earth-radius" },
          ],
        },
      }),
      data,
    );
    expect(result.rows.map(({ id }) => id)).toEqual(QUERY_FIXTURE_EXPECTED.q03);
  });

  it("uses SQL three-valued logic under NOT, AND and OR", async () => {
    const predicate: QueryPredicate = {
      op: "eq",
      field: "catalogued_confirmed_planet_count",
      value: 4,
    };
    const not = await executeQuery(where({ op: "not", arg: predicate }), data);
    expect(not.rows.map(({ id }) => id)).toEqual(["fixture:system:five", "fixture:system:three"]);
    expect(not.unknownPredicateCount).toBe(2);
    const any = await executeQuery(
      where({
        op: "or",
        args: [predicate, { op: "is-null", field: "catalogued_confirmed_planet_count" }],
      }),
      data,
    );
    expect(any.totalMatched).toBe(6);
    expect(any.unknownPredicateCount).toBe(0);
    const no = await executeQuery(
      where({ op: "and", args: [predicate, { op: "eq", field: "id", value: "absent" }] }),
      data,
    );
    expect(no.totalMatched).toBe(0);
    expect(no.unknownPredicateCount).toBe(0);
  });

  it("counts before pagination, uses a stable tie-break and pins cursors to query/snapshot", async () => {
    const spec = {
      ...planetCountQuery(4, "eq", 2),
      orderBy: [{ field: "catalogued_confirmed_planet_count", direction: "desc" }],
    };
    const first = await executeQuery(spec, data);
    expect(first.totalMatched).toBe(4);
    expect(first.truncated).toBe(true);
    const second = await executeQuery(spec, data, first.nextCursor!);
    expect([...first.rows, ...second.rows].map(({ id }) => id)).toEqual(QUERY_FIXTURE_EXPECTED.q01);
    expect(second.nextCursor).toBeNull();
    expect(first.queryHash).toBe(second.queryHash);
    await expect(executeQuery(planetCountQuery(3), data, first.nextCursor!)).rejects.toMatchObject({
      code: "INVALID_CURSOR",
    });
    await expect(
      executeQuery(spec, { ...data, snapshotId: "fixture:v2" }, first.nextCursor!),
    ).rejects.toMatchObject({ code: "INVALID_CURSOR" });
  });

  it("keeps unknown values last in either sort direction and supports projection", async () => {
    for (const direction of ["asc", "desc"]) {
      const result = await executeQuery(
        {
          ...planetCountQuery(),
          where: undefined,
          select: ["id"],
          orderBy: [{ field: "catalogued_confirmed_planet_count", direction }],
        },
        data,
      );
      expect(result.rows.slice(-2).map(({ id }) => id)).toEqual([
        "fixture:system:unknown-host",
        "fixture:system:unknown-multiple",
      ]);
      expect(Object.keys(result.rows[0].values)).toEqual(["id"]);
    }
  });

  it("rejects an unavailable historical snapshot and enforces the execution deadline", async () => {
    const spec = planetCountQuery();
    await expect(
      executeQuery({ ...spec, scope: { ...spec.scope, snapshotId: "old" } }, data),
    ).rejects.toMatchObject({ code: "SNAPSHOT_UNAVAILABLE" });
    await expect(executeQuery(spec, data, undefined, -1)).rejects.toMatchObject({
      code: "TIMEOUT",
    });
  });

  it.each([
    { where: { op: "eq", field: "displayRadius", value: 4 } },
    { where: { op: "eq", field: "constructor", value: 4 } },
    { where: { op: "eq", field: "catalogued_confirmed_planet_count", value: "4" } },
    { where: { op: "gte", field: "name", value: "A" } },
    {
      where: {
        op: "eq",
        field: "catalogued_confirmed_planet_count",
        value: 4,
        unit: "earth-radius",
      },
    },
    { where: { op: "exists", relation: "arbitrary", where: {} } },
    { limit: 1001 },
    { limit: 1.5 },
    { scope: { mode: "external", datasets: ["anything"] } },
    { sql: "select * from read_csv('file:///etc/passwd')" },
  ])("rejects unsupported fields, operations, units and IO: %j", (override) => {
    expect(() => validateQuerySpec({ ...planetCountQuery(), ...override })).toThrow();
  });

  it("limits recursive predicate complexity", () => {
    let predicate: QueryPredicate = { op: "is-null", field: "catalogued_confirmed_planet_count" };
    for (let i = 0; i < 10; i++) predicate = { op: "not", arg: predicate };
    expect(() => validateQuerySpec(where(predicate))).toThrow("complexity");
  });

  it("reproduces the real audited 82-system selection from the worker pack", async () => {
    const pack: unknown = JSON.parse(
      readFileSync(
        new URL("../../../public/catalog/query/exoplanets-v1.json", import.meta.url),
        "utf8",
      ),
    );
    validateQueryDataset(pack);
    const result = await executeQuery(
      {
        ...planetCountQuery(),
        scope: { mode: "local-only", datasets: ["nea-confirmed-exoplanets"] },
      },
      pack,
    );
    expect(result.totalMatched).toBe(82);
    expect(result.unknownPredicateCount).toBe(auditReport.systems.unresolvedBoundary);
    expect(result.rows.map(({ id }) => id).sort()).toEqual(
      auditReport.systems.exactFour.map(({ id }) => id).sort(),
    );
    expect(result.resolvedQuery.snapshotId).toBe(pack.snapshotId);
  });

  it("rejects corrupted packs, duplicate IDs and invalid physical values", () => {
    validateQueryDataset(data);
    for (const changed of [
      { ...data, schemaVersion: 2 },
      { ...data, systems: [data.systems[0], data.systems[0]] },
      { ...data, planets: [{ ...data.planets[0], radius_earth: -1 }, ...data.planets.slice(1)] },
      {
        ...data,
        planets: [{ ...data.planets[0], system_id: "missing" }, ...data.planets.slice(1)],
      },
    ])
      expect(() => validateQueryDataset(changed as QueryDataset)).toThrow();
  });
});

it("exports every matching row from the pinned query even when the displayed page is the last one", async () => {
  const spec = planetCountQuery(4, "gte", 1);
  const first = await executeQuery(spec, data);
  const next = await executeQuery(spec, data, first.nextCursor!);
  const csv = await exportQueryCsv(next, {
    run: async (input, options) => {
      expect(validateQuerySpec(input).scope.snapshotId).toBe(data.snapshotId);
      return executeQuery(input, data, options?.cursor);
    },
  });
  const lines = csv.trimEnd().split("\r\n");
  expect(lines).toHaveLength(first.totalMatched + 1);
  expect(lines[1].startsWith(first.rows[0].id + ",")).toBe(true);
  expect(lines[2].startsWith(next.rows[0].id + ",")).toBe(true);
  const single = {
    ...first,
    nextCursor: null,
    columns: [{ field: "name" as const, unit: null }],
    rows: [{ ...first.rows[0], values: { name: '=Example, "A"' } }],
  };
  expect(
    await exportQueryCsv(single, {
      run: () => {
        throw Error("unexpected query");
      },
    }),
  ).toContain(`"'=Example, ""A"""`);
});
