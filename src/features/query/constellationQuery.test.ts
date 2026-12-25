import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { executeQuery, validateQuerySpec, type QueryPredicate } from "./queryEngine";
import { validateConstellationQueryDataset } from "./constellationQueryDataset";
import { CONSTELLATION_SKY_FIGURES } from "../cosmos/constellationSkyFigures.generated";
import { presentQueryResult } from "../ai/aiQueryPresentation";
import { parseAiQueryPlan } from "../ai/aiQueryContract";
const data: unknown = JSON.parse(
  readFileSync(
    new URL("../../../public/catalog/query/constellation-figure-stars-v1.json", import.meta.url),
    "utf8",
  ),
);
validateConstellationQueryDataset(data);
const spec = (where?: QueryPredicate) =>
  validateQuerySpec({ schemaVersion: 1, from: "constellation_stars", where });
const member = (name: string): QueryPredicate => ({
  op: "contains",
  field: "constellation_id",
  value: name,
});
describe("source-backed constellation figure star queries", () => {
  it("pins unique HIP identities and exact membership from all 88 existing line figures", () => {
    expect(data.stars).toHaveLength(691);
    expect(data.snapshotId).toBe(
      `${data.datasetId}@sha256:${createHash("sha256")
        .update(JSON.stringify({ ...data, snapshotId: "pending" }))
        .digest("hex")}`,
    );
    for (const figure of CONSTELLATION_SKY_FIGURES) {
      const expected = [...new Set(figure.segments.flat())].sort();
      expect(
        data.stars
          .filter((r) => r.constellation_id.includes(figure.id))
          .map((r) => r.id)
          .sort(),
      ).toEqual(expected);
    }
  });
  it("canonicalizes multilingual references and returns the same stars with disclosed figure coverage", async () => {
    const ru = await executeQuery(spec(member("Ориона")), data);
    expect(ru.totalMatched).toBe(19);
    const reply = presentQueryResult(ru, "ru");
    expect(reply.content).toContain("яркие звёзды рисунка");
    expect(reply.trace).toEqual(presentQueryResult(ru, "en").trace);
    expect(JSON.stringify(reply.trace)).not.toMatch(/[а-яё]/i);
    expect(ru.resolvedQuery.spec.where).toEqual(member("Ori"));
    expect(ru.rows.map((r) => r.id)).toEqual(
      (await executeQuery(spec(member("Orion")), data)).rows.map((r) => r.id),
    );
    expect(ru.rows.some((r) => r.values.name === "Betelgeuse")).toBe(true);
    expect(ru.sources).toHaveProperty(
      "coverage",
      expect.stringContaining("not all stars within IAU boundaries"),
    );
    expect((await executeQuery(spec(member("Большой Медведицы")), data)).totalMatched).toBe(18);
  });
  it("counts a shared physical star once across figures and preserves membership on a distance refinement", async () => {
    const shared = data.stars.find((r) => r.constellation_id.length > 1)!;
    expect(shared).toBeDefined();
    const union = await executeQuery(
      spec({ op: "or", args: shared.constellation_id.map(member) }),
      data,
    );
    expect(new Set(union.rows.map((r) => r.id)).size).toBe(union.rows.length);
    const where: QueryPredicate = {
      op: "and",
      args: [member("Ori"), { op: "lt", field: "distance_pc", value: 100, unit: "parsec" }],
    };
    const draft = {
      schemaVersion: 1,
      outcome: {
        kind: "query",
        draft: {
          from: "constellation_stars",
          where,
          orderBy: [{ field: "distance_pc", direction: "asc" }],
          limit: 100,
        },
      },
    };
    const initial = await executeQuery(spec(member("Ori")), data);
    const plan = parseAiQueryPlan(draft, initial.resolvedQuery.spec);
    if (plan.kind !== "query") throw new Error("Expected query");
    expect(plan.query.scope).toEqual(initial.resolvedQuery.spec.scope);
    const answer = await executeQuery(plan.query, data);
    expect(
      answer.rows.every(
        (r) => r.values.constellation_id?.includes("Ori") && r.values.distance_pc! < 100,
      ),
    ).toBe(true);
  });
  it("rejects invented constellations, scalar equality/ordering for membership sets, and forged source rows", () => {
    for (const where of [
      member("Hogwarts"),
      { op: "eq", field: "constellation_id", value: "Ori" },
      { op: "contains", field: "name", value: "Rigel" },
    ])
      expect(() => spec(where as QueryPredicate)).toThrow();
    expect(() =>
      validateQuerySpec({
        ...spec(member("Ori")),
        orderBy: [{ field: "constellation_id", direction: "asc" }],
      }),
    ).toThrow();
    expect(() =>
      validateConstellationQueryDataset({ ...data, stars: [data.stars[0], data.stars[0]] }),
    ).toThrow();
    expect(() =>
      validateConstellationQueryDataset({
        ...data,
        stars: [{ ...data.stars[0], constellation_id: ["FAKE"] }],
      }),
    ).toThrow();
  });
});
