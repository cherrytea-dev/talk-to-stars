import {
  MULTIPLE_SYSTEM_QUERY_DATASET_ID,
  type MultipleSystemQueryDataset,
  type MultipleSystemQueryRow,
  type MultipleSystemEvidence,
} from "./multipleSystemQueryDataset";
import { resolveConstellationName } from "../cosmos/constellationNames";
import {
  CONSTELLATION_QUERY_DATASET_ID,
  type ConstellationQueryDataset,
  type ConstellationQueryRow,
  type ConstellationQueryEvidence,
} from "./constellationQueryDataset";
import {
  type QueryDatasetId,
  type PlanetQueryRow,
  type QueryDataset,
  type SystemQueryRow,
} from "./queryDataset";
import type { PulsarQueryDataset, PulsarQueryEvidence, PulsarQueryRow } from "./pulsarQueryDataset";
import type { ObjectQueryDataset, ObjectQueryEvidence, ObjectQueryRow } from "./objectQueryDataset";
import {
  BLACK_HOLE_QUERY_DATASET_ID,
  PULSAR_QUERY_DATASET_ID,
  QUERY_ENTITIES,
  QUERY_FIELDS,
  QUERY_REGISTRY_VERSION,
  queryFieldDefinition,
  fieldOperators,
  type QueryEntity,
  type QueryTable,
  type QueryField,
} from "./queryCapabilities";
export type ExecutableQueryDataset =
  | QueryDataset
  | ObjectQueryDataset
  | PulsarQueryDataset
  | ConstellationQueryDataset
  | MultipleSystemQueryDataset;
export type ExecutableDatasetId =
  | QueryDatasetId
  | typeof BLACK_HOLE_QUERY_DATASET_ID
  | typeof PULSAR_QUERY_DATASET_ID
  | typeof CONSTELLATION_QUERY_DATASET_ID
  | typeof MULTIPLE_SYSTEM_QUERY_DATASET_ID;

export type QueryScalar = string | number | boolean | null;
export type QueryPredicate =
  | {
      op: "eq" | "contains" | "lt" | "gt" | "gte" | "lte";
      field: string;
      value: Exclude<QueryScalar, null>;
      unit?: string;
    }
  | { op: "is-null"; field: string }
  | { op: "is-not-null"; field: string }
  | { op: "and"; args: QueryPredicate[] }
  | { op: "or"; args: QueryPredicate[] }
  | { op: "not"; arg: QueryPredicate }
  | { op: "exists"; relation: "planets"; where: QueryPredicate };

export type SystemQueryField = keyof SystemQueryRow;
export interface QuerySpec {
  schemaVersion: 1;
  from: QueryEntity;
  select: QueryField[];
  where?: QueryPredicate;
  orderBy: { field: QueryField; direction: "asc" | "desc" }[];
  limit: number;
  extremum?: { field: QueryField; kind: "max" | "min" };
  scope: { mode: "local-only"; datasets: [ExecutableDatasetId]; snapshotId?: string };
}

export interface QueryResult {
  queryHash: string;
  resolvedQuery: { spec: QuerySpec; snapshotId: string };
  columns: { field: QueryField; unit: string | null }[];
  rows: {
    id: string;
    navigable: boolean;
    values: Partial<
      SystemQueryRow &
        Omit<MultipleSystemQueryRow, "aliases" | "evidence"> &
        Omit<ConstellationQueryRow, "aliases" | "evidence"> &
        Omit<ObjectQueryRow, "aliases" | "evidence" | "object_kind" | "distance_basis"> &
        Omit<
          PulsarQueryRow,
          "aliases" | "evidence" | "object_kind" | "distance_basis" | "navigationId"
        > & { object_kind: string; distance_basis: string }
    >;
    navigationId?: string;
    evidence?:
      | ObjectQueryEvidence
      | PulsarQueryEvidence
      | ConstellationQueryEvidence
      | (MultipleSystemEvidence & { sources: { label: string; url: string }[] });
  }[];
  registryVersion?: string;
  extremum?: {
    field: QueryField;
    kind: "max" | "min";
    value: number | null;
    candidateCount: number;
    unknownValueCount: number;
  };
  totalMatched: number;
  unknownPredicateCount: number;
  executionStatus: "complete";
  populationCoverage: "pinned-cohort";
  truncated: boolean;
  offset: number;
  nextCursor: string | null;
  sources: ExecutableQueryDataset["sources"];
  elapsedMs: number;
}

export class QueryError extends Error {
  code: string;
  path: string;
  constructor(code: string, message: string, path = "query") {
    super(message);
    this.name = "QueryError";
    this.code = code;
    this.path = path;
  }
}

function fail(message: string, path: string): never {
  throw new QueryError("INVALID_QUERY", message, path);
}
function record(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    fail("Expected an object.", path);
  return value as Record<string, unknown>;
}
function keys(value: Record<string, unknown>, allowed: string[], path: string) {
  for (const key of Object.keys(value))
    if (!allowed.includes(key)) fail(`Unsupported property: ${key}.`, `${path}.${key}`);
}
function field(value: unknown, table: QueryTable, path: string): string {
  if (typeof value !== "string" || !queryFieldDefinition(table, value))
    fail(`Unknown ${table} field.`, path);
  return value;
}

export function validateQuerySpec(input: unknown): QuerySpec {
  const value = record(input, "query");
  keys(
    value,
    ["schemaVersion", "from", "select", "where", "orderBy", "limit", "scope", "extremum"],
    "query",
  );
  if (
    value.schemaVersion !== 1 ||
    typeof value.from !== "string" ||
    !Object.hasOwn(QUERY_ENTITIES, value.from)
  )
    fail("Only query schema v1 and registered tables are supported.", "query.from");
  const entity = value.from as QueryEntity;
  const entityContract = QUERY_ENTITIES[entity];
  const select = value.select ?? entityContract.select;
  if (
    !Array.isArray(select) ||
    select.length < 1 ||
    select.length > Object.keys(QUERY_FIELDS[entity]).length ||
    new Set(select).size !== select.length
  )
    fail("Select distinct supported entity fields.", "query.select");
  const selection = select.map((entry) => field(entry, entity, "query.select") as QueryField);
  const limit = value.limit ?? 100;
  if (typeof limit !== "number" || !Number.isSafeInteger(limit) || limit < 1 || limit > 1000)
    fail("Page limit must be an integer from 1 to 1000.", "query.limit");
  const scope =
    value.scope === undefined
      ? { mode: "local-only", datasets: [entityContract.defaultDataset] }
      : record(value.scope, "query.scope");
  keys(scope, ["mode", "datasets", "snapshotId"], "query.scope");
  if (
    scope.mode !== "local-only" ||
    !Array.isArray(scope.datasets) ||
    scope.datasets.length !== 1 ||
    !(entityContract.datasets as readonly unknown[]).includes(scope.datasets[0])
  )
    fail("Dataset does not support the selected entity.", "query.scope");
  if (
    scope.snapshotId !== undefined &&
    (typeof scope.snapshotId !== "string" ||
      scope.snapshotId.length < 1 ||
      scope.snapshotId.length > 200)
  )
    fail("Invalid snapshot reference.", "query.scope.snapshotId");
  const orderInput = value.orderBy ?? [{ field: "id", direction: "asc" }];
  if (
    !Array.isArray(orderInput) ||
    orderInput.length < 1 ||
    orderInput.length > Object.keys(QUERY_FIELDS[entity]).length
  )
    fail("Specify distinct supported sort fields.", "query.orderBy");
  const orderBy = orderInput.map((entry) => {
    const order = record(entry, "query.orderBy");
    keys(order, ["field", "direction"], "query.orderBy");
    if (order.direction !== "asc" && order.direction !== "desc")
      fail("Sort direction must be asc or desc.", "query.orderBy");
    const sortField = field(order.field, entity, "query.orderBy.field") as QueryField;
    if (queryFieldDefinition(entity, sortField)?.collection)
      fail("Collection fields cannot be used for scalar sorting.", "query.orderBy.field");
    return {
      field: sortField,
      direction: order.direction as "asc" | "desc",
    };
  });
  if (new Set(orderBy.map((entry) => entry.field)).size !== orderBy.length)
    fail("Duplicate sort field.", "query.orderBy");
  if (!orderBy.some((entry) => entry.field === "id"))
    orderBy.push({ field: "id", direction: "asc" });

  // A registered scientific view owns its population. The model cannot accidentally omit it.
  const population = "population" in entityContract ? entityContract.population : undefined;
  const requestedWhere = value.where;
  const samePopulation = (input: unknown) => {
    if (!population || !input || typeof input !== "object" || Array.isArray(input)) return false;
    const p = input as Record<string, unknown>;
    return p.op === population.op && p.field === population.field && p.value === population.value;
  };
  const requested = requestedWhere as Record<string, unknown> | undefined;
  const includesPopulation =
    samePopulation(requestedWhere) ||
    (requested?.op === "and" &&
      Array.isArray(requested.args) &&
      requested.args.some(samePopulation));
  const whereInput =
    population && !includesPopulation
      ? requestedWhere === undefined
        ? population
        : { op: "and", args: [population, requestedWhere] }
      : requestedWhere;

  let nodes = 0;
  function predicate(input: unknown, table: QueryTable, depth = 0): QueryPredicate {
    const path = "query.where";
    if (++nodes > 100 || depth > 8)
      fail("Predicate complexity exceeds the supported budget.", path);
    const item = record(input, path);
    if (item.op === "and" || item.op === "or") {
      keys(item, ["op", "args"], path);
      if (!Array.isArray(item.args) || item.args.length < 1 || item.args.length > 20)
        fail("Boolean operators require 1–20 predicates.", path);
      return { op: item.op, args: item.args.map((arg) => predicate(arg, table, depth + 1)) };
    }
    if (item.op === "not") {
      keys(item, ["op", "arg"], path);
      return { op: "not", arg: predicate(item.arg, table, depth + 1) };
    }
    if (item.op === "exists") {
      keys(item, ["op", "relation", "where"], path);
      if (table !== "systems" || item.relation !== "planets")
        fail("Only the named systems→planets relationship is supported.", path);
      return {
        op: "exists",
        relation: "planets",
        where: predicate(item.where, "planets", depth + 1),
      };
    }
    const selectedField = field(item.field, table, `${path}.field`);
    if (item.op === "is-null" || item.op === "is-not-null") {
      keys(item, ["op", "field"], path);
      return { op: item.op, field: selectedField };
    }
    keys(item, ["op", "field", "value", "unit"], path);
    const definition = queryFieldDefinition(table, selectedField)!;
    if (!fieldOperators(definition).some((op) => op === item.op))
      fail("Unsupported predicate operator for this field.", path);
    let literal = item.value;
    if (definition.reference === "constellation" && typeof literal === "string") {
      literal = resolveConstellationName(literal);
      if (!literal) fail("Unknown or ambiguous constellation name.", `${path}.value`);
    }
    if (
      typeof literal !== definition.type ||
      (typeof literal === "number" && !Number.isFinite(literal))
    )
      fail("Literal type must match the selected field.", path);
    if (definition.integer && (!Number.isSafeInteger(literal) || Number(literal) < 0))
      fail("Planet counts must be non-negative integers.", path);
    if (definition.values && !definition.values.includes(String(literal)))
      fail("Unsupported classification value.", path);
    const unit = definition.unit;
    if (item.unit !== undefined && item.unit !== unit)
      fail("Incompatible quantity unit.", `${path}.unit`);
    return {
      op: item.op as "eq" | "contains" | "lt" | "gt" | "gte" | "lte",
      field: selectedField,
      value: literal as Exclude<QueryScalar, null>,
      ...(unit ? { unit } : {}),
    };
  }
  let extremum: QuerySpec["extremum"];
  if (value.extremum !== undefined) {
    const e = record(value.extremum, "query.extremum");
    keys(e, ["field", "kind"], "query.extremum");
    const name = field(e.field, entity, "query.extremum.field") as QueryField;
    const definition = queryFieldDefinition(entity, name)!;
    if (
      definition.type !== "number" ||
      definition.collection ||
      !["max", "min"].includes(String(e.kind))
    )
      fail("Extrema require a numeric field and max/min kind.", "query.extremum");
    extremum = { field: name, kind: e.kind as "max" | "min" };
  }
  return {
    schemaVersion: 1,
    from: entity,
    ...(extremum ? { extremum } : {}),
    select: selection,
    ...(whereInput === undefined ? {} : { where: predicate(whereInput, entity) }),
    orderBy,
    limit,
    scope: {
      mode: "local-only",
      datasets: [scope.datasets[0] as ExecutableDatasetId],
      ...(scope.snapshotId === undefined ? {} : { snapshotId: scope.snapshotId as string }),
    },
  };
}

type Truth = boolean | null;
type QueryRow =
  | SystemQueryRow
  | PlanetQueryRow
  | ObjectQueryRow
  | PulsarQueryRow
  | ConstellationQueryRow
  | MultipleSystemQueryRow;
function evaluate(
  predicate: QueryPredicate,
  row: QueryRow,
  planets: ReadonlyMap<string, PlanetQueryRow[]>,
): Truth {
  if (predicate.op === "and" || predicate.op === "or") {
    const values = predicate.args.map((arg) => evaluate(arg, row, planets));
    if (predicate.op === "and" && values.includes(false)) return false;
    if (predicate.op === "or" && values.includes(true)) return true;
    return values.includes(null) ? null : predicate.op === "and";
  }
  if (predicate.op === "not") {
    const result = evaluate(predicate.arg, row, planets);
    return result === null ? null : !result;
  }
  if (predicate.op === "exists")
    return (planets.get(row.id) ?? []).some(
      (planet) => evaluate(predicate.where, planet, planets) === true,
    );
  const value = (row as unknown as Record<string, QueryScalar>)[predicate.field];
  if (predicate.op === "is-null") return value === null;
  if (predicate.op === "is-not-null") return value !== null;
  if (value === null) return null;
  if (predicate.op === "contains")
    return Array.isArray(value) && value.includes(String(predicate.value));
  if (predicate.op === "eq") {
    if (predicate.field === "name" && "aliases" in row) {
      const normalize = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");
      return [row.name, ...row.aliases].some(
        (name) => normalize(name) === normalize(String(predicate.value)),
      );
    }
    return value === predicate.value;
  }
  if (predicate.op === "gt") return Number(value) > Number(predicate.value);
  if (predicate.op === "lt") return Number(value) < Number(predicate.value);
  return predicate.op === "gte"
    ? Number(value) >= Number(predicate.value)
    : Number(value) <= Number(predicate.value);
}

export async function executeQuery(
  input: unknown,
  data: ExecutableQueryDataset,
  cursor?: string,
  budgetMs = 5000,
): Promise<QueryResult> {
  const started = performance.now();
  const spec = validateQuerySpec(input);
  if (spec.scope.datasets[0] !== data.datasetId)
    throw new QueryError(
      "DATASET_UNAVAILABLE",
      "The requested catalogue does not match the loaded data.",
    );
  if (spec.scope.snapshotId && spec.scope.snapshotId !== data.snapshotId)
    throw new QueryError(
      "SNAPSHOT_UNAVAILABLE",
      "The shared snapshot is unavailable. Run a new query on the local catalogue.",
    );
  if (!(QUERY_ENTITIES[spec.from].rowKey in data))
    throw new QueryError("DATASET_UNAVAILABLE", "Catalogue entity mismatch.");
  const sourceRows =
    "objects" in data
      ? data.objects
      : "pulsars" in data
        ? data.pulsars
        : "multipleSystems" in data
          ? data.multipleSystems
          : "stars" in data
            ? data.stars
            : data.systems;
  const resolvedSpec = { ...spec, scope: { ...spec.scope, snapshotId: data.snapshotId } };
  const bytes = new TextEncoder().encode(
    JSON.stringify({ spec: resolvedSpec, contractVersion: data.sources.contractVersion }),
  );
  const queryHash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  let offset = 0;
  if (cursor !== undefined) {
    try {
      if (cursor.length > 500) throw new Error();
      const parsed = JSON.parse(decodeURIComponent(cursor));
      if (
        parsed.queryHash !== queryHash ||
        !Number.isSafeInteger(parsed.offset) ||
        parsed.offset < 0 ||
        parsed.offset > sourceRows.length
      )
        throw new Error();
      offset = parsed.offset;
    } catch {
      throw new QueryError("INVALID_CURSOR", "This page belongs to a different query or snapshot.");
    }
  }
  const planets = new Map<string, PlanetQueryRow[]>();
  for (const planet of "planets" in data ? data.planets : [])
    if (planet.system_id !== null) {
      const group = planets.get(planet.system_id) ?? [];
      group.push(planet);
      planets.set(planet.system_id, group);
    }
  let matches: (
    | SystemQueryRow
    | ObjectQueryRow
    | PulsarQueryRow
    | ConstellationQueryRow
    | MultipleSystemQueryRow
  )[] = [];
  let unknownPredicateCount = 0;
  for (let i = 0; i < sourceRows.length; i++) {
    if (i % 256 === 0 && performance.now() - started > budgetMs)
      throw new QueryError("TIMEOUT", "The local query exceeded its time budget.");
    const row = sourceRows[i];
    const result = spec.where ? evaluate(spec.where, row, planets) : true;
    if (result === true) matches.push(row);
    else if (result === null) unknownPredicateCount++;
  }
  let extremum: QueryResult["extremum"];
  if (spec.extremum) {
    const { field, kind } = spec.extremum;
    const numeric = (row: (typeof matches)[number]) =>
      (row as unknown as Record<string, unknown>)[field];
    let best: number | null = null;
    let unknownValueCount = 0;
    for (const row of matches) {
      const n = numeric(row);
      if (typeof n !== "number" || !Number.isFinite(n)) {
        unknownValueCount++;
        continue;
      }
      if (best === null || (kind === "max" ? n > best : n < best)) best = n;
    }
    extremum = { field, kind, value: best, candidateCount: matches.length, unknownValueCount };
    matches = best === null ? [] : matches.filter((row) => numeric(row) === best);
  }
  matches.sort((a, b) => {
    for (const order of spec.orderBy) {
      const left = (a as unknown as Record<string, QueryScalar>)[order.field],
        right = (b as unknown as Record<string, QueryScalar>)[order.field];
      if (left === right) continue;
      // Nulls last in both directions, independent of numeric zero.
      if (left === null) return 1;
      if (right === null) return -1;
      const comparison = left < right ? -1 : 1;
      return order.direction === "asc" ? comparison : -comparison;
    }
    return 0;
  });
  if (offset > matches.length)
    throw new QueryError("INVALID_CURSOR", "Page offset exceeds the query result.");
  const evidenceFor = (row: (typeof matches)[number]): QueryResult["rows"][number]["evidence"] => {
    if (!("evidence" in row)) return undefined;
    const evidence = row.evidence;
    if ("sourceKey" in evidence) {
      if (!("multipleSystems" in data))
        throw new QueryError(
          "DATASET_UNAVAILABLE",
          "Component evidence requires its source catalogue.",
        );
      return {
        ...evidence,
        sources: [...new Set([evidence.sourceKey, ...(evidence.referenceKeys ?? [])])].map(
          (key) => data.sources.references[key],
        ),
      };
    }
    if ("referenceCodes" in evidence && "pulsars" in data)
      return {
        ...evidence,
        references: evidence.referenceCodes.map((code) => ({
          code,
          citation: data.references[code],
        })),
      };
    return evidence;
  };
  const rows = matches.slice(offset, offset + spec.limit).map((row) => ({
    id: row.id,
    navigable: row.navigable,
    ...("navigationId" in row ? { navigationId: row.navigationId } : {}),
    values: Object.fromEntries(
      spec.select.map((field) => [field, (row as unknown as Record<string, QueryScalar>)[field]]),
    ) as QueryResult["rows"][number]["values"],
    ...("evidence" in row ? { evidence: evidenceFor(row) } : {}),
  }));
  const nextOffset = offset + rows.length;
  return {
    queryHash,
    registryVersion: QUERY_REGISTRY_VERSION,
    resolvedQuery: { spec: resolvedSpec, snapshotId: data.snapshotId },
    columns: spec.select.map((field) => ({
      field,
      unit: queryFieldDefinition(spec.from, field)?.unit ?? null,
    })),
    rows,
    ...(extremum ? { extremum } : {}),
    totalMatched: matches.length,
    unknownPredicateCount,
    executionStatus: "complete",
    populationCoverage: "pinned-cohort",
    truncated: offset > 0 || nextOffset < matches.length,
    offset,
    nextCursor:
      nextOffset < matches.length
        ? encodeURIComponent(JSON.stringify({ queryHash, offset: nextOffset }))
        : null,
    sources: { ...data.sources },
    elapsedMs: performance.now() - started,
  };
}

export function planetCountQuery(
  count = 4,
  comparison: "eq" | "gte" = "eq",
  limit = 100,
): QuerySpec {
  return validateQuerySpec({
    schemaVersion: 1,
    from: "systems",
    where: { op: comparison, field: "catalogued_confirmed_planet_count", value: count },
    limit,
  });
}
