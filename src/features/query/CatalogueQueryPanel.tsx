import type { QueryEntity } from "./queryCapabilities";
import { useEffect, useRef, useState } from "react";
import {
  planetCountQuery,
  validateQuerySpec,
  type QueryPredicate,
  type QueryResult,
} from "./queryEngine";
import { QueryWorkerClient } from "./queryWorkerClient";
import { AiQueryChat } from "../ai/AiQueryChat";
import { CatalogueQueryResults, type QueryNavigationProps } from "./CatalogueQueryResults";
import { EXOPLANET_QUERY_DATASET_ID, QUERY_DATASET_ID } from "./queryDataset";
import "./catalogueQuery.css";

import type { NavigatorNode } from "../../catalog/navigatorTree";
import type { VisitGuideTarget } from "../ai/atlasDestination";

const QUERY_PARAM = "catalogQuery";

function saveQueryLink(result: QueryResult) {
  const url = new URL(window.location.href);
  url.searchParams.set(QUERY_PARAM, JSON.stringify(result.resolvedQuery.spec));
  window.history.replaceState(null, "", url);
  return url.href;
}

function describe(predicate: QueryPredicate): string {
  if (predicate.op === "and" || predicate.op === "or")
    return `(${predicate.args.map(describe).join(` ${predicate.op} `)})`;
  if (predicate.op === "not") return `not ${describe(predicate.arg)}`;
  if (predicate.op === "exists") return `has a planet where ${describe(predicate.where)}`;
  const label =
    predicate.field === "catalogued_confirmed_planet_count"
      ? "confirmed planet count"
      : predicate.field === "radius_earth"
        ? "planet radius"
        : predicate.field;
  if (predicate.op === "is-null") return `${label} is unknown`;
  if (predicate.op === "is-not-null") return `${label} is known`;
  return `${label} ${{ eq: "=", contains: "includes", gt: ">", lt: "<", gte: "≥", lte: "≤" }[predicate.op]} ${predicate.value}${predicate.unit === "earth-radius" ? " Earth radii" : ""}`;
}

function sharedQuery(): unknown | undefined {
  const value = new URLSearchParams(window.location.search).get(QUERY_PARAM);
  if (!value) return undefined;
  if (value.length > 20_000) throw new Error("The shared query exceeds the supported size.");
  try {
    return JSON.parse(value);
  } catch {
    throw new Error("The shared query is invalid. Run a new query below.");
  }
}

export function CatalogueQueryPanel({
  navigatorTree,
  onVisitTarget,
  onSelect,
  onVisit,
  navigationReady,
  onOrientConstellation,
  highlightedConstellationId,
  inputMode,
  active,
}: {
  navigatorTree: readonly NavigatorNode[];
  onVisitTarget: VisitGuideTarget;
  onSelect: QueryNavigationProps["onSelect"];
  onVisit: (id: string, entity: QueryEntity) => Promise<void>;
  navigationReady: boolean;
  onOrientConstellation?: (id: string | null) => Promise<void>;
  highlightedConstellationId?: string | null;
  inputMode: "filters" | "chat";
  active: boolean;
}) {
  const client = useRef<QueryWorkerClient | null>(null);
  const generation = useRef(0);
  const [initial] = useState(() => {
    try {
      const raw = sharedQuery();
      return { query: raw === undefined ? undefined : validateQuerySpec(raw), error: "" };
    } catch (reason) {
      return {
        query: undefined,
        error: reason instanceof Error ? reason.message : "Invalid shared query.",
      };
    }
  });
  const initialWhere = initial.query?.where;
  const initialCount =
    initialWhere?.op === "and"
      ? initialWhere.args.find(
          (arg) => "field" in arg && arg.field === "catalogued_confirmed_planet_count",
        )
      : initialWhere;
  const [count, setCount] = useState(
    initialCount &&
      "field" in initialCount &&
      initialCount.field === "catalogued_confirmed_planet_count" &&
      "value" in initialCount &&
      typeof initialCount.value === "number"
      ? String(initialCount.value)
      : "4",
  );
  const [comparison, setComparison] = useState<"eq" | "gte">(
    initialCount?.op === "gte" ? "gte" : "eq",
  );
  const [limit, setLimit] = useState(initial.query?.limit ?? 100);
  const [earthSize, setEarthSize] = useState(
    initialWhere?.op === "and" && initialWhere.args.some((arg) => arg.op === "exists"),
  );
  const [result, setResult] = useState<QueryResult | null>(null);
  const [running, setRunning] = useState(initial.query !== undefined);
  const [error, setError] = useState(initial.error);
  const [message, setMessage] = useState("");

  async function run(
    query: unknown,
    cursor?: string,
    signal?: AbortSignal,
  ): Promise<QueryResult | null> {
    const request = ++generation.current;
    setRunning(true);
    setError("");
    setMessage("");
    try {
      client.current ??= new QueryWorkerClient();
      const next = await client.current.run(query, { cursor, signal });
      if (request === generation.current && client.current !== null) {
        setResult(next);
        saveQueryLink(next);
        return next;
      }
    } catch (reason) {
      if (request === generation.current && client.current !== null) {
        if (reason instanceof Error && reason.name === "AbortError")
          setMessage("Query cancelled. The previous result is retained.");
        else setError(reason instanceof Error ? reason.message : "Query failed.");
        if (signal) throw reason;
      }
    } finally {
      if (request === generation.current && client.current !== null) setRunning(false);
    }
    return null;
  }

  useEffect(() => {
    const executor = new QueryWorkerClient();
    client.current = executor;
    let active = true;
    if (initial.query !== undefined) {
      const request = ++generation.current;
      // Start the external worker subscription; React state updates occur in its completion callbacks.
      void Promise.resolve()
        .then(() => executor.run(initial.query))
        .then(
          (next) => {
            if (active && request === generation.current) setResult(next);
          },
          (reason: unknown) => {
            if (active && request === generation.current)
              setError(reason instanceof Error ? reason.message : "Shared query failed.");
          },
        )
        .finally(() => {
          if (active && request === generation.current) setRunning(false);
        });
    }
    return () => {
      active = false;
      executor.dispose();
      client.current = null;
    };
  }, [initial]);

  function submit() {
    try {
      const query = planetCountQuery(Number(count), comparison, limit);
      if (earthSize)
        query.where = {
          op: "and",
          args: [
            query.where!,
            {
              op: "exists",
              relation: "planets",
              where: {
                op: "and",
                args: [
                  { op: "gte", field: "radius_earth", value: 0.8, unit: "earth-radius" },
                  { op: "lte", field: "radius_earth", value: 1.5, unit: "earth-radius" },
                ],
              },
            },
          ],
        };
      void run(query);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Invalid query.");
    }
  }

  function share() {
    if (!result) return;
    const url = saveQueryLink(result);
    void navigator.clipboard?.writeText(url).then(
      () => setMessage("Query link copied."),
      () => setMessage("Query saved in the address bar."),
    );
    setMessage("Query saved in the address bar.");
  }
  const displayedQuery = result?.resolvedQuery.spec ?? initial.query;
  const planetSources = result && "pinnedPlanets" in result.sources ? result.sources : null;

  return (
    <section
      className={`catalogue-query${inputMode === "chat" ? " catalogue-query--chat" : ""}`}
      aria-label="Catalogue queries"
    >
      {inputMode === "filters" && (
        <p className="catalogue-query-intro">
          Search the local scientific catalogue. Counts include confirmed planets in the pinned NASA
          cohort and the eight Solar System planets.
        </p>
      )}
      {inputMode === "filters" &&
        displayedQuery?.scope.datasets[0] === EXOPLANET_QUERY_DATASET_ID && (
          <p role="note">
            This saved search excludes the Solar System.{" "}
            <button
              type="button"
              disabled={running}
              onClick={() =>
                void run({
                  ...displayedQuery,
                  scope: { mode: "local-only", datasets: [QUERY_DATASET_ID] },
                })
              }
            >
              Search all local systems
            </button>
          </p>
        )}
      <div className="catalogue-query-chat-host" hidden={inputMode !== "chat"}>
        <AiQueryChat
          navigatorTree={navigatorTree}
          onVisitTarget={onVisitTarget}
          navigationReady={navigationReady}
          active={active && inputMode === "chat"}
          previousQuery={result?.resolvedQuery.spec ?? null}
          onExecute={(query, signal) => run(query, undefined, signal)}
          renderResult={(answer, busy) => (
            <CatalogueQueryResults
              result={answer}
              chat
              busy={busy}
              onSelect={onSelect}
              onVisit={onVisit}
              navigationReady={navigationReady}
              onOrientConstellation={onOrientConstellation}
              highlightedConstellationId={highlightedConstellationId}
            />
          )}
        />
      </div>
      {inputMode === "filters" && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <label>
            Confirmed planets
            <span className="catalogue-query-count">
              <select
                aria-label="Planet count comparison"
                value={comparison}
                onChange={(event) => setComparison(event.target.value as "eq" | "gte")}
              >
                <option value="eq">Exactly</option>
                <option value="gte">At least</option>
              </select>
              <input
                aria-label="Confirmed planet count"
                type="number"
                min="0"
                max="1000000"
                step="1"
                required
                value={count}
                onChange={(event) => setCount(event.target.value)}
              />
            </span>
          </label>
          <label className="catalogue-query-checkbox">
            <input
              type="checkbox"
              checked={earthSize}
              onChange={(event) => setEarthSize(event.target.checked)}
            />
            With a planet of 0.8–1.5 Earth radii
          </label>
          <label className="catalogue-query-page-size">
            Rows per page{" "}
            <select
              aria-label="Query page size"
              value={limit}
              onChange={(event) => setLimit(Number(event.target.value))}
            >
              <option value="25">25</option>
              <option value="100">100</option>
              {initial.query && ![25, 100].includes(initial.query.limit) && (
                <option value={initial.query.limit}>{initial.query.limit}</option>
              )}
            </select>
          </label>
          <div className="catalogue-query-actions">
            <button type="submit" disabled={running}>
              Run query
            </button>
            {running && (
              <button type="button" onClick={() => client.current?.cancel()}>
                Cancel query
              </button>
            )}
          </div>
        </form>
      )}
      {inputMode === "filters" && running && <p role="status">Querying local catalogue…</p>}
      {inputMode === "filters" && error && (
        <p role="alert" className="catalogue-query-error">
          {error}
        </p>
      )}
      {inputMode === "filters" && message && <p role="status">{message}</p>}
      {inputMode === "filters" && result && (
        <>
          {inputMode === "filters" && (
            <p>
              Criteria:{" "}
              {result.resolvedQuery.spec.where
                ? describe(result.resolvedQuery.spec.where)
                : result.resolvedQuery.spec.from === "systems"
                  ? "all systems in this cohort"
                  : ["pulsars", "atnf"].includes(result.resolvedQuery.spec.from)
                    ? "all ATNF records"
                    : "all black holes in this catalogue"}
            </p>
          )}
          <CatalogueQueryResults
            key={`${result.queryHash}:${result.offset}`}
            result={result}
            onSelect={onSelect}
            onVisit={onVisit}
            navigationReady={navigationReady}
            onOrientConstellation={onOrientConstellation}
            highlightedConstellationId={highlightedConstellationId}
          />
          {inputMode === "filters" && planetSources && (
            <p className="catalogue-query-scope">
              NASA data {planetSources.retrievedAt.slice(0, 10)} ·{" "}
              {planetSources.pinnedPlanets.toLocaleString("en-US")} exoplanets
              {planetSources.localSolar &&
                ` + ${planetSources.localSolar.planetCount} Solar System planets`}{" "}
              · local data only
            </p>
          )}
          <div className="catalogue-query-actions">
            <span>
              {result.totalMatched > 0
                ? `${result.offset + 1}–${result.offset + result.rows.length} of ${result.totalMatched}`
                : "0 rows"}
            </span>
            {result.offset > 0 && (
              <button
                type="button"
                disabled={running}
                onClick={() => void run(result.resolvedQuery.spec)}
              >
                First page
              </button>
            )}
            {result.nextCursor && (
              <button
                type="button"
                disabled={running}
                onClick={() => void run(result.resolvedQuery.spec, result.nextCursor!)}
              >
                Next page
              </button>
            )}
            <button type="button" onClick={share}>
              Share query
            </button>
          </div>
          {inputMode === "filters" && planetSources && (
            <details>
              <summary>Sources, criteria and limitations</summary>
              <p>
                Counts include the local Solar System when selected, plus the pinned NASA exoplanet
                cohort; they are not the total population of undiscovered planets.{" "}
                {planetSources.deferredPlanets} newer source records are outside this cohort. Exact
                counts are unknown for {planetSources.unresolvedSystems} groups whose system
                boundaries are unresolved.
              </p>
              <p>
                Radius filters use NASA composite values or local Solar physical radii normalized to
                Earth's catalogue radius, with no display fallback. Observation basis, uncertainty
                and limit flags are unavailable. No external catalogue is searched.
              </p>
              <p>
                Navigation materializes one system through existing catalogue checks; an available
                3D position does not guarantee that every planet can be rendered.
              </p>
              <p>
                <a
                  href="https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html"
                  target="_blank"
                  rel="noreferrer"
                >
                  NASA field definitions
                </a>
              </p>
              <pre>{JSON.stringify(result.resolvedQuery.spec, null, 2)}</pre>
              <small>Snapshot: {result.resolvedQuery.snapshotId}</small>
            </details>
          )}
        </>
      )}
    </section>
  );
}
