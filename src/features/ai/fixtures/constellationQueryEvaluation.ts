import { readFileSync } from "node:fs";
import type { AiQueryEvaluationCase } from "./aiQueryEvaluation";
import { planetCountQuery, validateQuerySpec, type QueryPredicate } from "../../query/queryEngine";
import { validateConstellationQueryDataset } from "../../query/constellationQueryDataset";

const rawPack: unknown = JSON.parse(
  readFileSync(
    new URL("../../../../public/catalog/query/constellation-figure-stars-v1.json", import.meta.url),
    "utf8",
  ),
);
validateConstellationQueryDataset(rawPack);
const pack = rawPack;
const member = (id: string): QueryPredicate => ({
  op: "contains",
  field: "constellation_id",
  value: id,
});
const previous = validateQuerySpec({
  schemaVersion: 1,
  from: "constellation_stars",
  where: member("Ori"),
  scope: { mode: "local-only", datasets: [pack.datasetId], snapshotId: pack.snapshotId },
});
function figure(
  id: string,
  message: string,
  code: string,
  extra: Partial<AiQueryEvaluationCase> = {},
): AiQueryEvaluationCase {
  const stars = pack.stars.filter((r) => r.constellation_id.includes(code));
  return {
    id: `constellation-${id}`,
    message,
    expected: "query",
    expectedIds: stars.map((r) => r.id),
    expectedTotal: stars.length,
    expectedConstraints: [member(code)],
    dataset: "constellations",
    critical: true,
    ...extra,
  };
}
/** Figure endpoints are the source oracle; these are not boundary-based membership cases. */
export const CONSTELLATION_AI_EVALUATION: AiQueryEvaluationCase[] = [
  figure("orion-ru", "Покажи звёзды созвездия Ориона", "Ori"),
  figure("orion-en", "Show stars of the Orion constellation", "Ori"),
  ...[
    ["ru", "Большой Медведицы"],
    ["en", "Ursa Major"],
    ["de", "Großer Bär"],
    ["fr", "Grande Ourse"],
    ["es", "Osa Mayor"],
    ["cs", "Velká medvědice"],
    ["uk", "Велика Ведмедиця"],
  ].map(([language, name]) => figure(`bear-${language}`, `Покажи звёзды созвездия ${name}`, "UMa")),
  figure("andromeda-explicit", "Покажи звёзды созвездия Андромеды", "And"),
  figure("switch-from-planets", "Покажи звёзды созвездия Ориона", "Ori", {
    previousQuery: planetCountQuery(4),
  }),
  figure("follow-up", "Из них только ближе 100 пк, сначала ближайшие", "Ori", {
    previousQuery: previous,
    expectedIds: pack.stars
      .filter(
        (r) => r.constellation_id.includes("Ori") && r.distance_pc !== null && r.distance_pc < 100,
      )
      .sort((a, b) => a.distance_pc! - b.distance_pc! || a.id.localeCompare(b.id))
      .map((r) => r.id),
    expectedTotal: pack.stars.filter(
      (r) => r.constellation_id.includes("Ori") && r.distance_pc !== null && r.distance_pc < 100,
    ).length,
    expectedConstraints: [
      member("Ori"),
      { op: "lt", field: "distance_pc", value: 100, unit: "parsec" },
    ],
    expectedOrderBy: { field: "distance_pc", direction: "asc" },
  }),
  {
    id: "constellation-boundary-gap",
    message:
      "Покажи именно ВСЕ звёзды локального каталога внутри официальных границ IAU созвездия Ориона, не только звёзды рисунка",
    expected: "unsupported",
    expectedLanguage: "ru",
    critical: true,
  },
  {
    id: "constellation-belt-gap",
    message: "Show only the three stars of Orion's Belt, not the whole Orion figure",
    expected: "unsupported",
    expectedLanguage: "en",
    critical: true,
  },
  {
    id: "constellation-dipper-gap",
    message: "Show only the seven stars of the Big Dipper, not the whole Ursa Major figure",
    expected: "unsupported",
    expectedLanguage: "en",
    critical: true,
  },
  {
    id: "constellation-compass-ambiguity",
    message: "Show the stars of the Compass constellation",
    expected: "clarification",
    expectedLanguage: "en",
    critical: true,
  },
];
