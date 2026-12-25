import { validateObjectQueryDataset } from "../query/objectQueryDataset";
import { describe, expect, it } from "vitest";
import { planetCountQuery, type QueryResult } from "../query/queryEngine";
import { chatLanguage, describeAiCriteria, presentQueryResult } from "./aiQueryPresentation";

function result(totalMatched: number, unknownPredicateCount = 162): QueryResult {
  return {
    totalMatched,
    unknownPredicateCount,
    resolvedQuery: { spec: planetCountQuery(), snapshotId: "fixture:immutable" },
    queryHash: "fixture:query",
    columns: [],
    rows: [],
    executionStatus: "complete",
    populationCoverage: "pinned-cohort",
    truncated: false,
    offset: 0,
    nextCursor: null,
    elapsedMs: 1,
    sources: {
      retrievedAt: "2026-11-12T00:00:00Z",
      planetRevision: "fixture:planets",
      hostRevision: "fixture:hosts",
      mappingRevision: "fixture:mapping",
      contractVersion: 1,
      pinnedPlanets: 6464,
      deferredPlanets: 6,
      unresolvedSystems: 162,
    },
  };
}

describe("AI answer presentation", () => {
  it.each([
    [1, "1 систему"],
    [2, "2 системы"],
    [12, "12 систем"],
    [21, "21 систему"],
    [82, "82 системы"],
  ])("uses actual count %s and moves technical facts into the trace", (count, words) => {
    const reply = presentQueryResult(result(Number(count)), "ru");
    expect(reply.content).toContain(words);
    expect(reply.content).toContain("список может быть неполным");
    expect(reply.content).not.toMatch(/162|Снимок|2026|неизвестным условием|fixture/);
    expect(reply.trace.facts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: "NASA data retrieved",
          value: expect.stringContaining("2026"),
        }),
        expect.objectContaining({
          label: "Incomplete data",
          value: expect.stringContaining("162"),
        }),
        { label: "Data version", value: "fixture:immutable" },
      ]),
    );
    expect(reply.trace.query).toEqual(result(0).resolvedQuery.spec);
  });

  it("keeps trace labels, steps, criteria, dates and coverage in English for Russian answers", () => {
    const data = result(82);
    data.sources = {
      ...data.sources,
      localSolar: {
        planetCount: 8,
        revision: "fixture:solar",
        earthRadiusKm: 6371,
        sourceUrl: "https://example.test/solar",
      },
    };
    const ru = presentQueryResult(data, "ru");
    expect(ru.content).toContain("нашёл 82 системы");
    expect(ru.trace).toEqual(presentQueryResult(data, "en").trace);
    expect(JSON.stringify(ru.trace)).not.toMatch(/[а-яё]/i);
    expect(ru.trace.facts).toContainEqual({
      label: "NASA data retrieved",
      value: "November 12, 2026",
    });
  });

  it("does not turn a local empty result into a claim about the universe", () => {
    const reply = presentQueryResult(result(0, 0), "ru");
    expect(reply.content).toContain("не означает, что таких систем не существует");
    expect(reply.content).not.toContain("неполным");
    expect(reply.trace.facts).toContainEqual({
      label: "Incomplete data",
      value: "All records could be evaluated against these criteria.",
    });
  });

  it("supports English and explains nested numeric, null and boolean criteria", () => {
    const reply = presentQueryResult(result(1), "en");
    expect(reply.content).toContain("Found 1 system in the local catalogue");
    expect(chatLanguage("А теперь хотя бы пять")).toBe("ru");
    expect(chatLanguage("at least five")).toBe("en");
    expect(
      describeAiCriteria({
        op: "and",
        args: [
          { op: "gte", field: "catalogued_confirmed_planet_count", value: 5, unit: "count" },
          {
            op: "exists",
            relation: "planets",
            where: { op: "lte", field: "radius_earth", value: 1.5, unit: "earth-radius" },
          },
          { op: "not", arg: { op: "is-null", field: "name" } },
          { op: "eq", field: "navigable", value: true },
        ],
      }),
    ).toBe(
      "(confirmed planet count ≥ 5 and has a planet where planet radius ≤ 1.5 Earth radii and not: (system name is unknown) and available in 3D = yes)",
    );
  });
});

describe("black-hole result presentation", () => {
  it("uses object counts and scientific evidence rather than planetary metadata", async () => {
    const { executeQuery, validateQuerySpec } = await import("../query/queryEngine");
    const pack: unknown = (await import("../../../public/catalog/query/black-hole-objects-v1.json"))
      .default;
    validateObjectQueryDataset(pack);
    const query = validateQuerySpec({
      schemaVersion: 1,
      from: "objects",
      where: { op: "gt", field: "mass_solar", value: 20 },
    });
    const selected = await executeQuery(query, pack);
    const reply = presentQueryResult(selected, "ru");
    expect(reply.content).toContain("чёрных дыр");
    expect(reply.content).not.toContain("систем");
    expect(reply.content).toContain("погрешности");
    expect(reply.trace.facts).toContainEqual(
      expect.objectContaining({ value: "selected mass estimate > 20 solar masses" }),
    );
    expect(JSON.stringify(reply.trace)).not.toContain("NASA");
    const english = presentQueryResult(selected, "en");
    expect(english.content).toContain("black holes");
    expect(reply.trace).toEqual(english.trace);
    expect(JSON.stringify(reply.trace)).not.toMatch(/[а-яё]/i);
  });
});
