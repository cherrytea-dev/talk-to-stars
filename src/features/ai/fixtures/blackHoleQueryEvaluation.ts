import type { AiQueryEvaluationCase } from "./aiQueryEvaluation";
import { validateQuerySpec, type QueryPredicate } from "../../query/queryEngine";
import { QUERY_FIXTURE_EXPECTED } from "../../query/fixtures/exoplanetQueryFixture";
import pack from "../../../../public/catalog/query/black-hole-objects-v1.json";

const mass: QueryPredicate[] = [
  { op: "eq", field: "mass_class", value: "stellar-mass" },
  { op: "gt", field: "mass_solar", value: 20, unit: "solar-mass" },
];
const distance: QueryPredicate = { op: "lt", field: "distance_pc", value: 1000, unit: "parsec" };
const previousMass = validateQuerySpec({
  schemaVersion: 1,
  from: "objects",
  where: { op: "and", args: mass },
  scope: { mode: "local-only", datasets: [pack.datasetId], snapshotId: pack.snapshotId },
});
const previousPlanetary = validateQuerySpec({
  schemaVersion: 1,
  from: "systems",
  where: { op: "eq", field: "catalogued_confirmed_planet_count", value: 8 },
  scope: { mode: "local-only", datasets: ["atlas-planetary-systems"], snapshotId: "fixture:v1" },
});
const allIds = pack.objects.map((row) => row.id);

/** Source-bound regression controls, not an independent held-out benchmark. */
export const BLACK_HOLE_AI_EVALUATION: AiQueryEvaluationCase[] = [
  ...(
    [
      [
        "all",
        "Покажи чёрные дыры из нашего каталога.",
        "Show black holes in our local catalogue.",
        allIds,
        [],
      ],
      [
        "mass",
        "Звёздные чёрные дыры тяжелее 20 масс Солнца.",
        "Stellar-mass black holes heavier than 20 solar masses.",
        ["cygnus-x-1", "gaia-bh3"],
        mass,
      ],
      [
        "dormant",
        "Покажи неактивные чёрные дыры с каталоговым статусом dormant.",
        "Show black holes classified as dormant.",
        ["gaia-bh1", "gaia-bh2", "gaia-bh27", "gaia-bh3"],
        [{ op: "eq", field: "activity", value: "dormant" }],
      ],
      [
        "distance",
        "Чёрные дыры ближе 1 килопарсека.",
        "Black holes closer than 1 kiloparsec.",
        ["gaia-bh1", "gaia-bh27", "gaia-bh3"],
        [distance],
      ],
      ["alias", "Найди чёрную дыру Cyg X-1.", "Find the black hole Cyg X-1.", ["cygnus-x-1"], []],
    ] as [string, string, string, string[], QueryPredicate[]][]
  ).flatMap(([id, ru, en, expectedIds, expectedConstraints]) =>
    (["ru", "en"] as const).map((language) => ({
      id: `bh-${id}-${language}`,
      message: language === "ru" ? ru : en,
      expected: "query" as const,
      expectedIds,
      expectedConstraints,
      dataset: "black-holes" as const,
      critical: true,
    })),
  ),
  ...(["ru", "en"] as const).flatMap((language): AiQueryEvaluationCase[] => [
    ...(["saved-query", "conversation", "prior-clarification"] as const).map(
      (context): AiQueryEvaluationCase => ({
        id: `bh-standalone-${context}-${language}`,
        message:
          language === "ru"
            ? "Звёздные чёрные дыры тяжелее 20 масс Солнца"
            : "Stellar-mass black holes heavier than 20 solar masses",
        previousQuery: previousPlanetary,
        history:
          context === "saved-query"
            ? []
            : context === "conversation"
              ? [
                  {
                    role: "user",
                    content:
                      language === "ru"
                        ? "Системы с восемью планетами"
                        : "Systems with eight planets",
                  },
                  {
                    role: "assistant",
                    content:
                      language === "ru"
                        ? "В локальном каталоге нашёл 2 системы. Результаты — в таблице ниже."
                        : "Found 2 systems in the local catalogue. Results are in the table below.",
                  },
                ]
              : [
                  {
                    role: "user",
                    content:
                      language === "ru"
                        ? "Звёздные чёрные дыры тяжелее 20 масс Солнца"
                        : "Stellar-mass black holes heavier than 20 solar masses",
                  },
                  {
                    role: "assistant",
                    content:
                      language === "ru"
                        ? "В предыдущем запросе выбраны системы. Хотите получить сами чёрные дыры или системы с такими чёрными дырами?"
                        : "The previous query selected systems. Do you want black-hole objects or systems containing them?",
                  },
                ],
        expected: "query",
        expectedIds: ["cygnus-x-1", "gaia-bh3"],
        expectedConstraints: mass,
        dataset: "black-holes",
        critical: true,
      }),
    ),
    {
      id: `planetary-standalone-after-bh-${language}`,
      message:
        language === "ru"
          ? "Системы с четырьмя подтверждёнными планетами"
          : "Systems with four confirmed planets",
      previousQuery: previousMass,
      expected: "query",
      expectedIds: QUERY_FIXTURE_EXPECTED.q01,
      expectedConstraints: [
        { op: "eq", field: "catalogued_confirmed_planet_count", value: 4, unit: "count" },
      ],
      critical: true,
    },
    {
      id: `bh-sort-${language}`,
      message:
        language === "ru"
          ? "Одну чёрную дыру с самой большой каталожной массой."
          : "Show the single black hole with the largest selected catalogue mass.",
      expected: "query",
      expectedIds: ["m87-star"],
      expectedOrderBy: { field: "mass_solar", direction: "desc" },
      dataset: "black-holes",
      critical: true,
    },
    {
      id: `bh-follow-up-${language}`,
      message: language === "ru" ? "А теперь только ближе 1 кпк." : "Now only closer than 1 kpc.",
      previousQuery: previousMass,
      expected: "query",
      expectedIds: ["gaia-bh3"],
      expectedConstraints: [...mass, distance],
      dataset: "black-holes",
      critical: true,
    },
    {
      id: `bh-domain-change-${language}`,
      message:
        language === "ru"
          ? "Теперь другая тема: покажи звёздные чёрные дыры тяжелее 20 масс Солнца."
          : "New topic: show stellar-mass black holes heavier than 20 solar masses.",
      previousQuery: previousPlanetary,
      expected: "query",
      expectedIds: ["cygnus-x-1", "gaia-bh3"],
      expectedConstraints: mass,
      dataset: "black-holes",
      critical: true,
    },
    {
      id: `bh-ambiguous-${language}`,
      message:
        language === "ru"
          ? "Покажи чёрные дыры больше Солнца."
          : "Show black holes bigger than the Sun.",
      expected: "clarification",
      expectedLanguage: language,
      critical: true,
    },
    {
      id: `bh-m33-gap-${language}`,
      message:
        language === "ru"
          ? "Покажи подтверждённую центральную чёрную дыру M33."
          : "Show the confirmed central black hole of M33.",
      expected: "unsupported",
      expectedLanguage: language,
      critical: true,
    },
    {
      id: `bh-interval-${language}`,
      message:
        language === "ru"
          ? "Звёздные чёрные дыры, у которых весь интервал погрешности массы выше 20 масс Солнца."
          : "Stellar-mass black holes whose entire mass uncertainty interval exceeds 20 solar masses.",
      expected: "unsupported",
      expectedLanguage: language,
      critical: true,
    },
  ]),
];
