import { presentQueryCapabilities } from "../aiQueryCapabilities";
import type { AiQueryEvaluationCase } from "./aiQueryEvaluation";
import { planetCountQuery, validateQuerySpec, type QueryPredicate } from "../../query/queryEngine";
import { readFileSync } from "node:fs";
import type { PulsarQueryDataset } from "../../query/pulsarQueryDataset";
const pack = JSON.parse(
  readFileSync(
    new URL("../../../../public/catalog/query/atnf-objects-v1.json", import.meta.url),
    "utf8",
  ),
) as PulsarQueryDataset;
const broad: QueryPredicate = { op: "eq", field: "is_pulsar", value: true };
const fast: QueryPredicate = { op: "lt", field: "spin_period_s", value: 0.01, unit: "second" };
const previous = validateQuerySpec({
  schemaVersion: 1,
  from: "pulsars",
  where: { op: "and", args: [broad, fast] },
  scope: { mode: "local-only", datasets: ["atlas-atnf-objects"], snapshotId: pack.snapshotId },
});
const rows = pack.pulsars;
type Row = (typeof rows)[number];
function query(
  id: string,
  ru: string,
  en: string,
  match: (r: Row) => boolean,
  constraints: QueryPredicate[],
  extra: Partial<AiQueryEvaluationCase> = {},
): AiQueryEvaluationCase[] {
  const selected = rows.filter(match);
  return (["ru", "en"] as const).map((language) => ({
    id: `psr-${id}-${language}`,
    message: language === "ru" ? ru : en,
    expected: "query",
    expectedIds: selected.map((r) => r.id),
    expectedTotal: selected.length,
    expectedConstraints: constraints,
    dataset: "pulsars",
    critical: true,
    ...extra,
  }));
}
export const PULSAR_AI_EVALUATION: AiQueryEvaluationCase[] = [
  ...query(
    "all-atnf",
    "Покажи все записи локального каталога ATNF",
    "Show all records in the local ATNF catalogue",
    () => true,
    [],
  ),
  ...query("broad", "Покажи пульсары", "Show pulsars", (r) => r.is_pulsar === true, [broad]),
  ...query(
    "period",
    "Покажи пульсары с периодом вращения меньше 10 миллисекунд",
    "Show pulsars with spin periods below 10 milliseconds",
    (r) => r.is_pulsar === true && r.spin_period_s !== null && r.spin_period_s < 0.01,
    [broad, fast],
  ),
  ...query(
    "frequency",
    "Какие пульсары вращаются быстрее 500 герц?",
    "Which pulsars spin faster than 500 Hz?",
    (r) => r.is_pulsar === true && r.spin_frequency_hz !== null && r.spin_frequency_hz > 500,
    [broad, { op: "gt", field: "spin_frequency_hz", value: 500, unit: "hertz" }],
  ),
  ...query(
    "distance",
    "Пульсары ближе 1 килопарсека",
    "Pulsars closer than 1 kiloparsec",
    (r) => r.is_pulsar === true && r.distance_pc !== null && r.distance_pc < 1000,
    [broad, { op: "lt", field: "distance_pc", value: 1000, unit: "parsec" }],
  ),
  ...query(
    "distance-inclusive",
    "Пульсары на расстоянии не больше 1 кпк",
    "Pulsars at a distance of at most 1 kpc",
    (r) => r.is_pulsar === true && r.distance_pc !== null && r.distance_pc <= 1000,
    [broad, { op: "lte", field: "distance_pc", value: 1000, unit: "parsec" }],
  ),
  ...query(
    "table-only",
    "Записи ATNF, недоступные для навигации в 3D",
    "ATNF records unavailable for 3D navigation",
    (r) => !r.navigable,
    [{ op: "eq", field: "navigable", value: false }],
  ),
  ...query(
    "unknown-period",
    "Записи ATNF с неизвестным периодом вращения",
    "ATNF records with an unknown spin period",
    (r) => r.spin_period_s === null,
    [{ op: "is-null", field: "spin_period_s" }],
  ),
  ...query(
    "geminga",
    "Найди пульсар Geminga",
    "Find the pulsar Geminga",
    (r) => r.aliases.includes("Geminga"),
    [],
    { previousQuery: planetCountQuery() },
  ),
  ...query(
    "standalone",
    "Пульсары с периодом вращения меньше 10 мс",
    "Pulsars with spin periods below 10 ms",
    (r) => r.is_pulsar === true && r.spin_period_s !== null && r.spin_period_s < 0.01,
    [broad, fast],
    { previousQuery: planetCountQuery() },
  ),
  ...query(
    "follow-up",
    "Из них только ближе 1 кпк",
    "Of those, only closer than 1 kpc",
    (r) =>
      r.is_pulsar === true &&
      r.spin_period_s !== null &&
      r.spin_period_s < 0.01 &&
      r.distance_pc !== null &&
      r.distance_pc < 1000,
    [broad, fast, { op: "lt", field: "distance_pc", value: 1000, unit: "parsec" }],
    { previousQuery: previous },
  ),
  ...(["ru", "en"] as const).flatMap((language): AiQueryEvaluationCase[] => [
    {
      id: `psr-radius-gap-${language}`,
      message:
        language === "ru"
          ? "Пульсары с периодом менее 10 мс и измеренным радиусом меньше 15 км"
          : "Pulsars with spin periods below 10 ms and measured radii below 15 km",
      expected: "unsupported",
      expectedLanguage: language,
      critical: true,
    },
    {
      id: `psr-membership-gap-${language}`,
      message: language === "ru" ? "Системы с двумя пульсарами" : "Systems with two pulsars",
      expected: "unsupported",
      expectedLanguage: language,
      critical: true,
    },
    {
      id: `psr-radio-gap-${language}`,
      message:
        language === "ru"
          ? "Только радиопульсары, без радиотихих объектов и магнитаров"
          : "Only radio pulsars, excluding radio-quiet objects and magnetars",
      expected: "unsupported",
      expectedLanguage: language,
      critical: true,
    },
  ]),
  ...(["ru", "en"] as const).map((language): AiQueryEvaluationCase => ({
    id: `galaxy-after-help-and-planetary-dialogue-${language}`,
    message:
      language === "ru"
        ? "Галактики в 500 раз больше Млечного Пути"
        : "Galaxies 500 times bigger than the Milky Way",
    previousQuery: planetCountQuery(5, "gte"),
    history: [
      { role: "user", content: language === "ru" ? "Что ты умеешь?" : "What can you do?" },
      { role: "assistant", content: presentQueryCapabilities(false, language).content },
      {
        role: "user",
        content:
          language === "ru"
            ? "Системы с четырьмя подтверждёнными планетами"
            : "Systems with four confirmed planets",
      },
      {
        role: "assistant",
        content:
          language === "ru"
            ? "В локальном каталоге нашёл 82 системы. Результаты — в таблице ниже. Для части систем не хватает данных для проверки, поэтому список может быть неполным."
            : "Found 82 systems in the local catalogue. Results are in the table below. Some systems lack the data needed to check your criteria, so the list may be incomplete.",
      },
      {
        role: "user",
        content: language === "ru" ? "А теперь хотя бы с пятью" : "Now at least five",
      },
      {
        role: "assistant",
        content:
          language === "ru"
            ? "В локальном каталоге нашёл 45 систем. Результаты — в таблице ниже. Для части систем не хватает данных для проверки, поэтому список может быть неполным."
            : "Found 45 systems in the local catalogue. Results are in the table below. Some systems lack the data needed to check your criteria, so the list may be incomplete.",
      },
    ],
    expected: "clarification",
    expectedLanguage: language,
    critical: true,
  })),
];
