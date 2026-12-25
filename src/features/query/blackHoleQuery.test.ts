import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BLACK_HOLE_CATALOG } from "../cosmos/blackHoleCatalog";
import { createBlackHoleQueryDataset, validateObjectQueryDataset } from "./objectQueryDataset";
import { executeQuery, validateQuerySpec, type QueryPredicate } from "./queryEngine";
import { QUERY_CAPABILITY_MANIFEST, QUERY_FIELDS, queryFieldDefinition } from "./queryCapabilities";
import { parseAiQueryPlan } from "../ai/aiQueryContract";
import { enabledQuerySkills } from "../ai/querySkills";

const pack: unknown = JSON.parse(
  readFileSync(
    new URL("../../../public/catalog/query/black-hole-objects-v1.json", import.meta.url),
    "utf8",
  ),
);
validateObjectQueryDataset(pack);
const spec = (where?: QueryPredicate) =>
  validateQuerySpec({ schemaVersion: 1, from: "objects", ...(where ? { where } : {}) });
const massive: QueryPredicate = {
  op: "and",
  args: [
    { op: "eq", field: "mass_class", value: "stellar-mass" },
    { op: "gt", field: "mass_solar", value: 20, unit: "solar-mass" },
  ],
};
const ids = async (where?: QueryPredicate) =>
  (await executeQuery(spec(where), pack)).rows.map((row) => row.id);

describe("black-hole queries through the shared core", () => {
  it("pins the scientific projection and pack checksum without renderer fields", () => {
    const projected = createBlackHoleQueryDataset(
      BLACK_HOLE_CATALOG,
      pack.sources.catalogueRevision,
    );
    expect(projected.objects).toEqual(pack.objects);
    const hash = createHash("sha256")
      .update(JSON.stringify({ ...pack, snapshotId: "pending" }))
      .digest("hex");
    expect(pack.snapshotId).toBe(`${pack.datasetId}@sha256:${hash}`);
    expect(pack.objects).toHaveLength(32);
    expect(pack.objects.filter((row) => row.id === "sagittarius-a-star")).toHaveLength(1);
    for (const field of ["physicalRadiusKm", "color", "referenceInclinationDegrees"])
      expect(pack.objects[0]).not.toHaveProperty(field);
  });

  it("executes the five source-backed object cases and preserves row evidence", async () => {
    expect(await ids()).toHaveLength(32);
    expect(await ids(massive)).toEqual(["cygnus-x-1", "gaia-bh3"]);
    expect(await ids({ op: "eq", field: "activity", value: "dormant" })).toEqual([
      "gaia-bh1",
      "gaia-bh2",
      "gaia-bh27",
      "gaia-bh3",
    ]);
    expect(await ids({ op: "lt", field: "distance_pc", value: 1000, unit: "parsec" })).toEqual([
      "gaia-bh1",
      "gaia-bh27",
      "gaia-bh3",
    ]);
    const largest = await executeQuery(
      { ...spec(), orderBy: [{ field: "mass_solar", direction: "desc" }], limit: 1 },
      pack,
    );
    expect(largest.rows[0].id).toBe("m87-star");
    expect(largest.totalMatched).toBe(32);
    expect(largest.rows[0].evidence?.sources.length).toBeGreaterThan(0);
    expect(largest.rows[0].evidence).toMatchObject({ distanceBasis: "adopted-host-distance" });
    expect(largest.columns).toContainEqual({ field: "mass_solar", unit: "solar-mass" });
  });

  it("queries measured pair components as independent objects without promoting candidate cores", async () => {
    expect(await ids({ op: "eq", field: "name", value: "NGC 7727 BH2" })).toEqual([
      "bh-pair:ngc-7727:nucleus-2",
    ]);
    const components = pack.objects.filter((row) => row.host_galaxy_id === "ngc-7727");
    expect(components.map((row) => row.mass_solar).sort((a, b) => a! - b!)).toEqual([
      6_330_000, 154_000_000,
    ]);
    expect(
      components.every(
        (row) =>
          row.evidence.massNote.includes("Asymmetric") &&
          row.distance_basis === "adopted-host-distance",
      ),
    ).toBe(true);
    expect(pack.objects.some((row) => row.id.startsWith("bh-pair:0402+379"))).toBe(false);
  });

  it("handles strict boundaries and unknowns without epsilon or zero substitution", async () => {
    const data = {
      ...pack,
      objects: [20, 20.0001, null].map((mass_solar, index) => ({
        ...pack.objects[0],
        id: `boundary:${index}`,
        mass_solar,
      })),
    };
    validateObjectQueryDataset(data);
    const strict = await executeQuery(spec({ op: "gt", field: "mass_solar", value: 20 }), data);
    expect(strict.rows.map((row) => row.id)).toEqual(["boundary:1"]);
    expect(strict.unknownPredicateCount).toBe(1);
    expect(
      (await executeQuery(spec({ op: "gte", field: "mass_solar", value: 20 }), data)).totalMatched,
    ).toBe(2);
    expect(
      (
        await executeQuery(
          spec({ op: "not", arg: { op: "gt", field: "mass_solar", value: 20 } }),
          data,
        )
      ).rows.map((row) => row.id),
    ).toEqual(["boundary:0"]);
    expect(
      (await executeQuery(spec({ op: "lt", field: "mass_solar", value: 20.0001 }), data)).rows.map(
        (row) => row.id,
      ),
    ).toEqual(["boundary:0"]);
  });

  it("matches exact source aliases once and does not infer a missing M33 nucleus", async () => {
    expect(await ids({ op: "eq", field: "name", value: "  cyg   x-1 " })).toEqual(["cygnus-x-1"]);
    expect(await ids({ op: "eq", field: "name", value: "M33 central black hole" })).toEqual([]);
    expect(await ids({ op: "eq", field: "name", value: "M33 X-7" })).toEqual(["m33-x-7"]);
  });

  it("uses the shared compiler for domain changes and pins follow-ups", async () => {
    const previous = validateQuerySpec({
      schemaVersion: 1,
      from: "systems",
      scope: {
        mode: "local-only",
        datasets: ["nea-confirmed-exoplanets"],
        snapshotId: "legacy:pinned",
      },
    });
    const compile = (from: string, where: QueryPredicate, confirmed = previous) =>
      parseAiQueryPlan(
        {
          schemaVersion: 1,
          outcome: {
            kind: "query",
            draft: { from, where, orderBy: [{ field: "id", direction: "asc" }], limit: 100 },
          },
        },
        confirmed,
      );
    const plan = compile("objects", massive);
    expect(plan.kind).toBe("query");
    if (plan.kind !== "query") throw new Error("Expected query");
    expect(plan.query.scope.snapshotId).toBeUndefined();
    const first = await executeQuery(plan.query, pack);
    const follow = compile(
      "objects",
      {
        op: "and",
        args: [massive, { op: "lt", field: "distance_pc", value: 1000, unit: "parsec" }],
      },
      first.resolvedQuery.spec,
    );
    if (follow.kind !== "query") throw new Error("Expected query");
    expect(follow.query.scope).toEqual(first.resolvedQuery.spec.scope);
    expect((await executeQuery(follow.query, pack)).rows.map((row) => row.id)).toEqual([
      "gaia-bh3",
    ]);
    expect(
      compile(
        "systems",
        { op: "eq", field: "catalogued_confirmed_planet_count", value: 8 },
        follow.query,
      ),
    ).toMatchObject({ kind: "query", query: { scope: { datasets: ["atlas-planetary-systems"] } } });
  });

  it.each([
    { op: "eq", field: "companion", value: "neutron-star" },
    { op: "eq", field: "mass_solar", value: 20, unit: "parsec" },
    { op: "eq", field: "activity", value: "shader-active" },
    { op: "gt", field: "name", value: "Gaia" },
    { op: "exists", relation: "planets", where: { op: "is-null", field: "id" } },
  ])("rejects unsupported scientific semantics: %j", (where) => {
    expect(() => validateQuerySpec({ schemaVersion: 1, from: "objects", where })).toThrow();
  });

  it("rejects mismatched entity datasets, corrupt evidence and duplicate identities", () => {
    expect(() =>
      validateQuerySpec({
        ...spec(),
        scope: { mode: "local-only", datasets: ["atlas-planetary-systems"] },
      }),
    ).toThrow();
    for (const changed of [
      { ...pack, objects: [pack.objects[0], pack.objects[0]] },
      { ...pack, objects: [{ ...pack.objects[0], mass_solar: -1 }] },
      { ...pack, objects: [{ ...pack.objects[0], evidence: null }] },
    ])
      expect(() => validateObjectQueryDataset(changed)).toThrow();
  });

  it("grounds skills and planner-visible fields in the executable registry", () => {
    expect(enabledQuerySkills().map((skill) => skill.id)).toEqual([
      "multiple-systems",
      "constellation-stars",
      "planetary-systems",
      "pulsar-objects",
      "black-hole-objects",
    ]);
    for (const [table, fields] of Object.entries(QUERY_FIELDS))
      for (const field of Object.keys(fields))
        expect(queryFieldDefinition(table as keyof typeof QUERY_FIELDS, field)).toBeDefined();
    expect(QUERY_CAPABILITY_MANIFEST.fields).toHaveProperty("objects");
  });
});
