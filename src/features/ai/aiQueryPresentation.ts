import type { QueryPredicate, QueryResult, QuerySpec } from "../query/queryEngine";

import { type ChatLanguage } from "./aiQueryLanguage";
export { chatLanguage, type ChatLanguage } from "./aiQueryLanguage";
export interface QueryTrace {
  steps: string[];
  facts?: { label: string; value: string }[];
  query?: QuerySpec;
}

function systemWord(count: number): string {
  if (count % 100 >= 11 && count % 100 <= 14) return "систем";
  if (count % 10 === 1) return "систему";
  return count % 10 >= 2 && count % 10 <= 4 ? "системы" : "систем";
}

/** Trace UI uses English independently of the conversational answer language. */
export function describeAiCriteria(predicate: QueryPredicate): string {
  if (predicate.op === "and" || predicate.op === "or")
    return `(${predicate.args.map(describeAiCriteria).join(predicate.op === "and" ? " and " : " or ")})`;
  if (predicate.op === "not") return `not: (${describeAiCriteria(predicate.arg)})`;
  if (predicate.op === "exists") return `has a planet where ${describeAiCriteria(predicate.where)}`;
  const labels: Record<string, string> = {
    catalogued_confirmed_planet_count: "confirmed planet count",
    radius_earth: "planet radius",
    navigable: "available in 3D",
    name: "system name",
    id: "system ID",
    system_id: "planet's system",
    object_kind: "object kind",
    mass_solar: "selected mass estimate",
    mass_class: "mass class",
    activity: "activity",
    distance_pc: "distance",
    distance_basis: "distance basis",
    host_galaxy_id: "host galaxy",
    constellation_id: "constellation figure",
    spin_period_s: "spin period",
    spin_frequency_hz: "spin frequency",
    is_pulsar: "included by pulsar classification policy",
    pulsar_class: "source class",
  };
  const label = labels[predicate.field] ?? predicate.field;
  if (predicate.op === "is-null") return `${label} is unknown`;
  if (predicate.op === "is-not-null") return `${label} is known`;
  const comparison = { eq: "=", contains: "includes", gt: ">", lt: "<", gte: "≥", lte: "≤" }[
    predicate.op
  ];
  const value =
    typeof predicate.value === "boolean"
      ? predicate.value
        ? "yes"
        : "no"
      : String(predicate.value);
  return `${label} ${comparison} ${value}${predicate.unit === "earth-radius" ? " Earth radii" : predicate.unit === "solar-mass" ? " solar masses" : predicate.unit === "parsec" ? " pc" : predicate.unit === "second" ? " s" : predicate.unit === "hertz" ? " Hz" : ""}`;
}

/** User-facing results and trace facts come from execution, never a model's claimed counts. */
export function presentQueryResult(result: QueryResult, language: ChatLanguage) {
  if ("systemCounts" in result.sources) return presentMultipleSystemResult(result, language);
  if ("constellationFigures" in result.sources) return presentConstellationResult(result, language);
  if ("atnf" in result.sources) return presentPulsarResult(result, language);
  if ("catalogue" in result.sources) return presentObjectResult(result, language);
  const ru = language === "ru";
  const count = result.totalMatched;
  let content =
    count === 0
      ? ru
        ? "В локальном каталоге не нашёл систем по этому запросу. Это не означает, что таких систем не существует."
        : "No systems in the local catalogue match your request. This does not mean none exist."
      : ru
        ? `В локальном каталоге нашёл ${count} ${systemWord(count)}. Результаты — в таблице ниже.`
        : `Found ${count} ${count === 1 ? "system" : "systems"} in the local catalogue. Results are in the table below.`;
  if (result.unknownPredicateCount > 0)
    content += ru
      ? " Для части систем не хватает данных для проверки, поэтому список может быть неполным."
      : "Some systems lack the data needed to check your criteria, so the list may be incomplete.";
  const date = new Intl.DateTimeFormat("en", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(result.sources.retrievedAt));
  const trace: QueryTrace = {
    steps: [
      "Translated the question into search criteria and validated the query in the application.",
      result.sources.localSolar
        ? "Searched NASA exoplanets and the eight Solar System planets in the local catalogue."
        : "Searched the local NASA Exoplanet Archive catalogue.",
      "Counted matches and prepared the table. No external catalogues were queried.",
    ],
    facts: [
      {
        label: "Search criteria",
        value: result.resolvedQuery.spec.where
          ? describeAiCriteria(result.resolvedQuery.spec.where)
          : "All systems in the local catalogue",
      },
      { label: "NASA data retrieved", value: date },
      ...(result.sources.localSolar
        ? [
            {
              label: "Solar System",
              value: `Includes ${result.sources.localSolar.planetCount} planets from the local Atlas catalogue. Revision: ${result.sources.localSolar.revision}`,
            },
          ]
        : []),
      {
        label: "Incomplete data",
        value:
          result.unknownPredicateCount > 0
            ? `${result.unknownPredicateCount} records lacked the data needed to evaluate all criteria. They are not included in the matches.`
            : "All records could be evaluated against these criteria.",
      },
      {
        label: "Coverage",
        value:
          "Confirmed planets in the loaded catalogue version only. Unknown and undiscovered planets are not counted.",
      },
      { label: "Data version", value: result.resolvedQuery.snapshotId },
    ],
    query: result.resolvedQuery.spec,
  };
  return { content, trace };
}

function presentObjectResult(result: QueryResult, language: ChatLanguage) {
  const ru = language === "ru";
  const count = result.totalMatched;
  const noun =
    count % 100 >= 11 && count % 100 <= 14
      ? "чёрных дыр"
      : count % 10 === 1
        ? "чёрную дыру"
        : count % 10 >= 2 && count % 10 <= 4
          ? "чёрные дыры"
          : "чёрных дыр";
  let content =
    count === 0
      ? ru
        ? "В локальном каталоге не нашёл чёрных дыр по этому запросу. Это не означает, что таких объектов не существует."
        : "No black holes in the local catalogue match your request. This does not mean none exist."
      : ru
        ? `В локальном каталоге нашёл ${count} ${noun}. Результаты — в таблице ниже.`
        : `Found ${count} ${count === 1 ? "black hole" : "black holes"} in the local catalogue. Results are in the table below.`;
  content += ru
    ? " Масса указана по каталожной оценке; погрешности и источники доступны у каждой строки."
    : "Mass uses the selected catalogue estimate; uncertainty notes and sources are available for each row.";
  if (result.unknownPredicateCount > 0)
    content += ru
      ? " Для части объектов не хватает данных для проверки условий."
      : "Some objects lack the data needed to check the criteria.";
  const trace: QueryTrace = {
    steps: [
      "Interpreted the question and validated fields, units and operators.",
      "Searched objects in the local black-hole catalogue.",
      "Counted matches before pagination. No external catalogues were queried.",
    ],
    facts: [
      {
        label: "Search criteria",
        value: result.resolvedQuery.spec.where
          ? describeAiCriteria(result.resolvedQuery.spec.where)
          : "All black holes in the local catalogue",
      },
      {
        label: "Coverage",
        value:
          "Curated Atlas objects, not a complete census. Physical stellar-system membership is not evaluated.",
      },
      {
        label: "Measurement policy",
        value:
          "Selected mass point estimate, not a confidence-bound guarantee. Distance may be adopted from the host galaxy; each row discloses its basis.",
      },
      { label: "Incomplete data", value: String(result.unknownPredicateCount) },
      { label: "Registry version", value: result.registryVersion ?? "unavailable" },
      { label: "Data version", value: result.resolvedQuery.snapshotId },
    ],
    query: result.resolvedQuery.spec,
  };
  return { content, trace };
}

function presentPulsarResult(result: QueryResult, language: ChatLanguage) {
  if (!("atnf" in result.sources)) throw new Error("Expected ATNF sources.");
  const ru = language === "ru";
  const content =
    (ru
      ? `В локальном каталоге ATNF найдено объектов: ${result.totalMatched}. Результаты — в таблице ниже. Период относится к вращению; метод оценки расстояния указан у каждой строки.`
      : `Found ${result.totalMatched} ATNF ${result.totalMatched === 1 ? "record" : "records"} in the local catalogue. Results are in the table below. Period means spin period; each row discloses the distance method.`) +
    (ru
      ? " Пульсары включают объекты с питанием от вращения и RRAT; магнитары, XINS и спорные классификации показаны отдельно."
      : "The broad pulsar selection includes rotation-powered sources and RRATs; magnetars, XINS and uncertain classifications are separate.") +
    (result.unknownPredicateCount
      ? ru
        ? " Для части записей не хватает данных для проверки условий."
        : "Some records lack the data needed to check the criteria."
      : "") +
    (result.totalMatched === 0
      ? ru
        ? " Это не означает, что таких объектов не существует."
        : "This does not mean none exist."
      : "");
  return {
    content,
    trace: {
      steps: [
        "Interpreted the question and validated registered fields, units and operators.",
        "Searched the pinned local ATNF projection using scientific spin and distance values.",
        "Counted matches before pagination. No external catalogues were queried.",
      ],
      facts: [
        {
          label: "Search criteria",
          value: result.resolvedQuery.spec.where
            ? describeAiCriteria(result.resolvedQuery.spec.where)
            : "All ATNF source records, including non-pulsar classes",
        },
        { label: "Catalogue", value: `ATNF ${result.sources.atnf}` },
        {
          label: "Classification policy",
          value:
            result.sources.classificationPolicy +
            ": ordinary rotation-powered, HE/NRAD and RRAT sources included; AXP/XINS excluded; uncertain/unrecognized TYPE unresolved. Radio-only membership is unavailable.",
        },
        {
          label: "Measurement policy",
          value:
            "Spin period uses ATNF P0/F0; frequency is derived as 1/P for P>0. Distance is the importer's adopted estimate, including DM models; raw values, qualifiers and references are retained. No display radius, animation speed, orbital period or physical companion membership is used.",
        },
        { label: "Incomplete data", value: String(result.unknownPredicateCount) },
        {
          label: "Data retrieved",
          value: new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" }).format(
            new Date(result.sources.retrievedAt),
          ),
        },
        { label: "Data version", value: result.resolvedQuery.snapshotId },
      ],
      query: result.resolvedQuery.spec,
    } satisfies QueryTrace,
  };
}

function presentConstellationResult(result: QueryResult, language: ChatLanguage) {
  if (!("constellationFigures" in result.sources))
    throw new Error("Expected constellation sources.");
  return {
    content:
      language === "ru"
        ? `В доступных рисунках созвездий найдено звёзд: ${result.totalMatched}. Это яркие звёзды рисунка, а не полный список всех звёзд внутри официальных границ. Highlight constellation покажет рисунок с Земли и подсветит его звёзды, имена и линии, Fly — подлёт к выбранной звезде.`
        : `Found ${result.totalMatched} stars in the available constellation line figures. These are bright figure stars, not every star within the official sky boundaries. Use Highlight constellation to orient Earth's sky and illuminate its stars, names and lines, or Fly to visit a star.`,
    trace: {
      steps: [
        "Resolved the constellation reference using the shared multilingual name catalogue.",
        "Searched the pinned Western line-figure stars; counted each HIP identity once.",
        "Prepared source-backed results and reused existing sky orientation and star navigation.",
      ],
      facts: [
        {
          label: "Search criteria",
          value: result.resolvedQuery.spec.where
            ? describeAiCriteria(result.resolvedQuery.spec.where)
            : "All catalogue figure stars",
        },
        { label: "Coverage", value: result.sources.coverage },
        { label: "Figure source", value: result.sources.constellationFigures },
        { label: "Data version", value: result.resolvedQuery.snapshotId },
      ],
      query: result.resolvedQuery.spec,
    } satisfies QueryTrace,
  };
}

function presentMultipleSystemResult(result: QueryResult, language: ChatLanguage) {
  if (!("systemCounts" in result.sources)) throw new Error("Expected system-count sources.");
  const ru = language === "ru",
    rank = result.extremum;
  const labels: Record<string, [string, string]> = {
    component_count: ["число компонентов", "component count"],
    ordinary_star_count: ["число обычных звёзд", "ordinary star count"],
    without_brown_dwarf_count: [
      "число звёзд и остатков без коричневых карликов",
      "stars and remnants count excluding brown dwarfs",
    ],
    brown_dwarf_count: ["число коричневых карликов", "brown dwarf count"],
    white_dwarf_count: ["число белых карликов", "white dwarf count"],
    neutron_star_count: ["число нейтронных звёзд", "neutron star count"],
    black_hole_count: ["число чёрных дыр", "black hole count"],
  };
  const maximum =
    rank && rank.value !== null
      ? ru
        ? `${rank.kind === "max" ? "Максимальное" : "Минимальное"} каталожное ${labels[rank.field]?.[0] ?? "значение"} — ${rank.value}. `
        : `The ${rank.kind === "max" ? "maximum" : "minimum"} catalogue ${labels[rank.field]?.[1] ?? "value"} is ${rank.value}. `
      : "";
  return {
    content:
      result.totalMatched === 0
        ? ru
          ? "В локальном каталоге не нашёл систем с таким сочетанием условий. Это не означает, что их не существует: данные о составе некоторых систем неполные."
          : "Found no systems matching all these conditions in the local catalogue. This does not establish that none exist: some system memberships and classifications are incomplete."
        : maximum +
          (ru
            ? `Найдено кратных систем: ${result.totalMatched}. Общий подсчёт включает звёзды, белые и коричневые карлики, нейтронные звёзды и чёрные дыры. Это данные локальных каталогов: состав и типы некоторых компонентов известны не полностью.`
            : `Found ${result.totalMatched} multiple systems. The overall count includes ordinary stars, white and brown dwarfs, neutron stars and black holes. These are local catalogue records; some component memberships and types are incomplete.`),
    trace: {
      steps: [
        "Selected source-backed outer systems and excluded planets, barycentres and aggregate subsystem light.",
        rank
          ? "Applied the requested filters, then computed the numeric extremum with all ties before pagination."
          : "Filtered and paginated the matching outer systems.",
        "Retained separate reported counts, distinct identified members and classification completeness.",
      ],
      facts: [
        {
          label: "Search criteria",
          value: result.resolvedQuery.spec.where
            ? describeAiCriteria(result.resolvedQuery.spec.where)
            : "All registered multiple systems",
        },
        ...(rank
          ? [
              {
                label: "Extremum",
                value: `${rank.kind} ${rank.field}: ${rank.value ?? "unknown"}; ${rank.candidateCount} candidates, ${rank.unknownValueCount} unknown values`,
              },
            ]
          : []),
        { label: "Coverage", value: result.sources.coverage },
        { label: "Data version", value: result.resolvedQuery.snapshotId },
      ],
      query: result.resolvedQuery.spec,
    } satisfies QueryTrace,
  };
}
