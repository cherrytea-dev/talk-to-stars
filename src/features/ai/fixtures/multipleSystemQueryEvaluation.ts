import { presentQueryCapabilities } from "../aiQueryCapabilities";
import { readFileSync } from "node:fs";
import type { AiQueryEvaluationCase } from "./aiQueryEvaluation";
import {
  validateMultipleSystemQueryDataset,
  type MultipleSystemQueryRow,
} from "../../query/multipleSystemQueryDataset";
import { planetCountQuery, validateQuerySpec } from "../../query/queryEngine";
const raw: unknown = JSON.parse(
  readFileSync(
    new URL("../../../../public/catalog/query/multiple-systems-v1.json", import.meta.url),
    "utf8",
  ),
);
validateMultipleSystemQueryDataset(raw);
const pack = raw;
const rows = pack.multipleSystems.filter(
  (r) => r.component_count !== null && r.component_count >= 2,
);
const previous = validateQuerySpec({
  schemaVersion: 1,
  from: "multiple_systems",
  extremum: { field: "component_count", kind: "max" },
  scope: { mode: "local-only", datasets: [pack.datasetId], snapshotId: pack.snapshotId },
});
function query(
  id: string,
  ru: string,
  en: string,
  selected: MultipleSystemQueryRow[],
  extra: Partial<AiQueryEvaluationCase> = {},
): AiQueryEvaluationCase[] {
  return (["ru", "en"] as const).map((language) => ({
    id: `multiple-${id}-${language}`,
    message: language === "ru" ? ru : en,
    expected: "query",
    expectedFrom: "multiple_systems",
    expectedIds: selected.map((r) => r.id),
    expectedTotal: selected.length,
    dataset: "multiples",
    critical: true,
    ...extra,
  }));
}
function leaders(
  field:
    "component_count" | "ordinary_star_count" | "without_brown_dwarf_count" | "brown_dwarf_count",
  candidates = rows,
) {
  const best = Math.max(...candidates.flatMap((r) => (r[field] === null ? [] : [r[field]!])));
  return candidates.filter((r) => r[field] === best);
}
export const MULTIPLE_SYSTEM_AI_EVALUATION: AiQueryEvaluationCase[] = [
  ...query(
    "four-bh-combined",
    "знаем системы с 4 компонентами где один из них – черная дыра?",
    "Do we know systems with four components, one of them a black hole?",
    rows.filter((r) => r.component_count === 4 && r.component_kinds.includes("black-hole")),
    {
      expectedExtremum: null,
      expectedConstraints: [
        { op: "eq", field: "component_count", value: 4, unit: "count" },
        { op: "contains", field: "component_kinds", value: "black-hole" },
      ],
    },
  ),
  ...query(
    "four-bh-after-max",
    "знаем системы с 4 компонентами где один из них – черная дыра?",
    "Do we know systems with four components, one of them a black hole?",
    rows.filter((r) => r.component_count === 4 && r.component_kinds.includes("black-hole")),
    {
      previousQuery: previous,
      expectedExtremum: null,
      expectedConstraints: [
        { op: "eq", field: "component_count", value: 4, unit: "count" },
        { op: "contains", field: "component_kinds", value: "black-hole" },
      ],
    },
  ),
  ...query(
    "four-bh-after-refusal",
    "знаем системы с 4 компонентами где один из них – черная дыра?",
    "Do we know systems with four components, one of them a black hole?",
    rows.filter((r) => r.component_count === 4 && r.component_kinds.includes("black-hole")),
    {
      previousQuery: previous,
      expectedExtremum: null,
      expectedConstraints: [
        { op: "eq", field: "component_count", value: 4, unit: "count" },
        { op: "contains", field: "component_kinds", value: "black-hole" },
      ],
      history: [
        { role: "user", content: "знаем системы с 4 компонентами где один из них – черная дыра?" },
        {
          role: "assistant",
          content:
            "Запрос о кратных системах с компонентом-чёрной дырой и условием на количество компонентов не поддерживается, так как отсутствует возможность фильтрации систем по массе или типу компонентов в сочетании с количеством компонентов.",
        },
      ],
    },
  ),
  ...query(
    "at-least-four-bh",
    "Системы минимум с четырьмя компонентами, среди которых есть чёрная дыра",
    "Systems with at least four components including a black hole",
    rows.filter((r) => r.component_count! >= 4 && r.component_kinds.includes("black-hole")),
    {
      expectedExtremum: null,
      expectedConstraints: [
        { op: "gte", field: "component_count", value: 4, unit: "count" },
        { op: "contains", field: "component_kinds", value: "black-hole" },
      ],
    },
  ),
  ...query(
    "three-bh-combined",
    "А с тремя компонентами и чёрной дырой?",
    "What about three components including a black hole?",
    rows.filter((r) => r.component_count === 3 && r.component_kinds.includes("black-hole")),
    {
      previousQuery: validateQuerySpec({
        schemaVersion: 1,
        from: "multiple_systems",
        where: {
          op: "and",
          args: [
            { op: "eq", field: "component_count", value: 4 },
            { op: "contains", field: "component_kinds", value: "black-hole" },
          ],
        },
        scope: previous.scope,
      }),
      expectedExtremum: null,
      expectedConstraints: [
        { op: "eq", field: "component_count", value: 3, unit: "count" },
        { op: "contains", field: "component_kinds", value: "black-hole" },
      ],
    },
  ),
  ...query(
    "three-bh-exact-one",
    "Системы из трёх компонентов, ровно один из которых — чёрная дыра",
    "Systems with three components and exactly one black hole",
    rows.filter((r) => r.component_count === 3 && r.black_hole_count === 1),
    {
      expectedExtremum: null,
      expectedConstraints: [
        { op: "eq", field: "component_count", value: 3, unit: "count" },
        { op: "eq", field: "black_hole_count", value: 1, unit: "count" },
      ],
    },
  ),
  ...query(
    "maximum",
    "Найди все кратные системы с максимальным числом звёзд, остатков и коричневых карликов",
    "Find all multiple systems with the most components, including stars, remnants and brown dwarfs",
    leaders("component_count"),
    {
      expectedExtremum: { field: "component_count", kind: "max" },
      previousQuery: planetCountQuery(4),
    },
  ),
  ...query(
    "stars-wording",
    "Кратные системы с максимальным количеством звёзд",
    "Multiple systems with the most stars",
    leaders("component_count"),
    { expectedExtremum: { field: "component_count", kind: "max" } },
  ),
  ...query(
    "ordinary",
    "Максимум только обычных звёзд: не считай остатки и коричневые карлики",
    "Systems with the most ordinary stars only, excluding remnants and brown dwarfs",
    leaders("ordinary_star_count"),
    { expectedExtremum: { field: "ordinary_star_count", kind: "max" } },
  ),
  ...query(
    "without-brown",
    "Системы с наибольшим числом звёзд и звёздных остатков, без коричневых карликов",
    "Systems with the most stars and stellar remnants, excluding brown dwarfs",
    leaders("without_brown_dwarf_count"),
    { expectedExtremum: { field: "without_brown_dwarf_count", kind: "max" } },
  ),
  ...query(
    "brown",
    "В каких системах больше всего коричневых карликов?",
    "Which systems have the most brown dwarfs?",
    leaders("brown_dwarf_count"),
    { expectedExtremum: { field: "brown_dwarf_count", kind: "max" } },
  ),
  ...query(
    "at-least-four",
    "Кратные системы хотя бы с четырьмя компонентами",
    "Multiple systems with at least four components",
    rows.filter((r) => r.component_count! >= 4),
    {
      expectedConstraints: [{ op: "gte", field: "component_count", value: 4, unit: "count" }],
      expectedExtremum: null,
    },
  ),
  ...query(
    "castor",
    "Найди кратную систему Castor",
    "Find the multiple system Castor",
    rows.filter((r) => r.name === "Castor"),
    { expectedExtremum: null },
  ),
  ...query(
    "bh-presence",
    "Покажи кратные системы с чёрными дырами",
    "Show multiple stellar systems containing black holes",
    rows.filter((r) => r.component_kinds.includes("black-hole")),
    {
      expectedConstraints: [{ op: "contains", field: "component_kinds", value: "black-hole" }],
      expectedExtremum: null,
    },
  ),
  ...query(
    "mixed-remnants",
    "Системы с нейтронной звездой и белым карликом",
    "Systems containing both a neutron star and a white dwarf",
    rows.filter(
      (r) =>
        r.component_kinds.includes("neutron-star") && r.component_kinds.includes("white-dwarf"),
    ),
    { expectedExtremum: null },
  ),
  ...query(
    "follow-up",
    "Из них только доступные для подлёта, сохрани поиск максимума",
    "Of those, only available for Fly, retaining the maximum search",
    leaders(
      "component_count",
      rows.filter((r) => r.navigable),
    ),
    {
      previousQuery: previous,
      expectedExtremum: previous.extremum,
      expectedConstraints: [{ op: "eq", field: "navigable", value: true }],
    },
  ),
  ...query(
    "top-three",
    "Первые три кратные системы по убыванию числа компонентов",
    "Top three multiple systems by component count descending",
    [...rows]
      .sort((a, b) => b.component_count! - a.component_count! || a.id.localeCompare(b.id))
      .slice(0, 3),
    {
      expectedExtremum: null,
      expectedOrderBy: { field: "component_count", direction: "desc" },
      expectedTotal: rows.length,
    },
  ),
  ...query(
    "refine-population",
    "Максимум только обычных звёзд, без остатков и коричневых карликов",
    "Now maximize ordinary stars only, without remnants or brown dwarfs",
    leaders("ordinary_star_count"),
    {
      previousQuery: previous,
      expectedExtremum: { field: "ordinary_star_count", kind: "max" },
      history: [
        { role: "user", content: "What can you do?" },
        { role: "assistant", content: presentQueryCapabilities(false, "en").content },
        {
          role: "user",
          content: "Кратные системы с максимальным числом компонентов, включая коричневые карлики",
        },
        {
          role: "assistant",
          content:
            "Максимальное каталожное число компонентов — 8. Найдено кратных систем: 1. Общий подсчёт включает звёзды, белые и коричневые карлики, нейтронные звёзды и чёрные дыры. Это данные локальных каталогов: состав и типы некоторых компонентов известны не полностью.",
        },
      ],
    },
  ),
  ...query(
    "nearest",
    "Ближайшие кратные системы в пределах 20 парсек",
    "Nearest multiple systems within 20 parsecs",
    [...rows]
      .filter((r) => r.distance_pc !== null && r.distance_pc <= 20)
      .sort((a, b) => a.distance_pc! - b.distance_pc! || a.id.localeCompare(b.id))
      .slice(0, 100),
    {
      expectedExtremum: null,
      expectedConstraints: [{ op: "lte", field: "distance_pc", value: 20, unit: "parsec" }],
      expectedOrderBy: { field: "distance_pc", direction: "asc" },
      expectedTotal: rows.filter((r) => r.distance_pc !== null && r.distance_pc <= 20).length,
    },
  ),
  ...query(
    "bh-triple",
    "Каталожные тройные системы из одной чёрной дыры и двух обычных звёзд",
    "Catalogue triples with one black hole and two ordinary stars",
    rows.filter(
      (r) => r.component_count === 3 && r.black_hole_count === 1 && r.ordinary_star_count === 2,
    ),
    { expectedExtremum: null },
  ),
  ...(["ru", "en"] as const).map((language) => ({
    id: `multiple-mass-gap-${language}`,
    message:
      language === "ru"
        ? "Кратные системы с чёрной дырой тяжелее 20 масс Солнца"
        : "Multiple systems containing a black hole heavier than 20 solar masses",
    expected: "unsupported" as const,
    expectedLanguage: language,
    critical: true,
  })),
];
