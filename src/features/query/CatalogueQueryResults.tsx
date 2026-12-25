import { exportQueryCsv } from "./queryResultCsv";
import { CONSTELLATION_NAMES_BY_ID, resolveConstellationName } from "../cosmos/constellationNames";
import type { QueryPredicate } from "./queryEngine";
import { queryFieldDefinition, type QueryEntity } from "./queryCapabilities";
import { useEffect, useRef, useState } from "react";
import type { QueryResult } from "./queryEngine";
import { QueryWorkerClient } from "./queryWorkerClient";
import { querySystemName } from "./querySystemPresentation";

export interface QueryNavigationProps {
  onSelect: (id: string, entity: QueryEntity, revealDetails?: boolean) => Promise<void>;
  onVisit: (id: string, entity: QueryEntity) => Promise<void>;
  navigationReady: boolean;
  onOrientConstellation?: (id: string | null) => Promise<void>;
  highlightedConstellationId?: string | null;
}

/** The same compact row/actions serve manual queries and historical chat answers. */
export function CatalogueQueryResults({
  result,
  chat = false,
  busy = false,
  ...navigation
}: QueryNavigationProps & {
  result: QueryResult;
  chat?: boolean;
  busy?: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [rows, setRows] = useState(result.rows);
  const [visible, setVisible] = useState(chat ? 8 : result.rows.length);
  const [cursor, setCursor] = useState(result.nextCursor);
  const [loading, setLoading] = useState(false);
  const exporter = useRef<QueryWorkerClient | null>(null);
  const [exporting, setExporting] = useState(false);
  useEffect(() => () => exporter.current?.dispose(), []);
  async function downloadCsv() {
    if (exporter.current) return;
    const client = new QueryWorkerClient();
    exporter.current = client;
    setExporting(true);
    setError("");
    try {
      const csv = await exportQueryCsv(result, client);
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `atlas-${result.resolvedQuery.spec.from}-${result.queryHash}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) {
      if (!(reason instanceof Error && reason.name === "AbortError"))
        setError("CSV export failed. Try again.");
    } finally {
      client.dispose();
      exporter.current = null;
      setExporting(false);
    }
  }
  const paging = useRef<QueryWorkerClient | null>(null);
  useEffect(() => () => paging.current?.dispose(), []);
  const multiples = result.resolvedQuery.spec.from === "multiple_systems";
  const multipleMetric =
    result.extremum?.field ??
    (result.resolvedQuery.spec.orderBy[0]?.field.endsWith("_count")
      ? result.resolvedQuery.spec.orderBy[0].field
      : "component_count");
  const constellationStars = result.resolvedQuery.spec.from === "constellation_stars";
  const pulsars = ["pulsars", "atnf"].includes(result.resolvedQuery.spec.from);
  const objects = result.resolvedQuery.spec.from !== "systems" && !multiples;
  const population = multiples
    ? result.totalMatched === 1
      ? "multiple system"
      : "multiple systems"
    : constellationStars
      ? result.totalMatched === 1
        ? "star"
        : "stars"
      : pulsars
        ? "ATNF records"
        : objects
          ? result.totalMatched === 1
            ? "black hole"
            : "black holes"
          : "systems";

  const references = (p?: QueryPredicate): string[] =>
    !p
      ? []
      : p.op === "and" || p.op === "or"
        ? p.args.flatMap(references)
        : p.op === "contains" && p.field === "constellation_id"
          ? [String(p.value)]
          : [];
  const constellationIds = [...new Set(references(result.resolvedQuery.spec.where))];
  async function orient(id: string | null) {
    setError("");
    try {
      await navigation.onOrientConstellation?.(id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not orient the sky.");
    }
  }
  async function open(row: QueryResult["rows"][number], action: "select" | "details" | "fly") {
    setOpening(row.id);
    setError("");
    try {
      const id = row.navigationId ?? row.id;
      const entity = result.resolvedQuery.spec.from;
      if (action === "fly") await navigation.onVisit(id, entity);
      else await navigation.onSelect(id, entity, action === "details");
      setSelected(row.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "This target could not be opened.");
    } finally {
      setOpening(null);
    }
  }
  async function more() {
    if (visible < rows.length) {
      setVisible((n) => n + 8);
      return;
    }
    if (!cursor || loading || busy) return;
    setLoading(true);
    setError("");
    try {
      paging.current ??= new QueryWorkerClient();
      const next = await paging.current.run(result.resolvedQuery.spec, { cursor });
      setRows((current) => [...current, ...next.rows]);
      setCursor(next.nextCursor);
      setVisible((n) => n + 8);
    } catch (reason) {
      if (!(reason instanceof Error && reason.name === "AbortError"))
        setError("Could not load more results. Try again.");
    } finally {
      setLoading(false);
    }
  }
  const shown = chat ? rows.slice(0, visible) : rows;
  return (
    <section
      className={`catalogue-query-result${chat ? " catalogue-query-result--chat" : ""}`}
      aria-label="Query results"
    >
      <p role="status" data-testid="query-result-count">
        <strong>
          {result.totalMatched} {population} found
        </strong>
        {!chat && result.unknownPredicateCount > 0 && (
          <span> · {result.unknownPredicateCount} records have unknown criteria</span>
        )}
      </p>
      {!chat && (
        <button type="button" disabled={exporting || busy} onClick={() => void downloadCsv()}>
          {exporting ? "Exporting…" : `Export all ${result.totalMatched} rows (CSV)`}
        </button>
      )}
      {constellationStars && navigation.onOrientConstellation && (
        <div className="catalogue-query-actions">
          {constellationIds.map((id) => (
            <button
              type="button"
              key={id}
              disabled={!navigation.navigationReady}
              title={
                navigation.highlightedConstellationId === `constellation-${id.toLowerCase()}`
                  ? "Click again to clear the sky highlight"
                  : "Turn toward this constellation and highlight its stars, names and lines"
              }
              aria-pressed={
                navigation.highlightedConstellationId === `constellation-${id.toLowerCase()}`
              }
              onClick={() =>
                void orient(
                  navigation.highlightedConstellationId === `constellation-${id.toLowerCase()}`
                    ? null
                    : id,
                )
              }
            >
              Highlight constellation ·{" "}
              {CONSTELLATION_NAMES_BY_ID.get(resolveConstellationName(id) ?? "")?.latinName ?? id}
            </button>
          ))}
        </div>
      )}
      <div className="catalogue-query-table">
        <table aria-label="Catalogue query results">
          <thead>
            <tr>
              <th>{objects ? "Object" : "System"}</th>
              <th>
                {multiples
                  ? multipleMetric === "component_count"
                    ? "Components"
                    : multipleMetric === "distance_pc"
                      ? "Distance (pc)"
                      : queryFieldDefinition("multiple_systems", multipleMetric)?.label
                  : constellationStars
                    ? "Distance (pc)"
                    : pulsars
                      ? "Period (ms)"
                      : objects
                        ? "Mass (M☉)"
                        : "Planets"}
              </th>
              <th>
                <span className="sr-only">Navigation</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => {
              const name = querySystemName(row.id, row.values.name ?? row.id);
              return (
                <tr key={row.id} aria-selected={selected === row.id}>
                  <td>
                    <button
                      type="button"
                      disabled={!row.navigable || !navigation.navigationReady || opening !== null}
                      onClick={() => void open(row, "select")}
                      aria-label={`Select query ${objects ? "object" : "system"} ${name}`}
                      title={row.values.name ?? row.id}
                    >
                      {name}
                    </button>
                    {name !== (row.values.name ?? row.id) && (
                      <small>Catalogue: {row.values.name}</small>
                    )}
                    {pulsars && <small>{row.id.replace(/^atnf:/, "PSR ")}</small>}
                    {!row.navigable && <small>Table only</small>}
                    {row.evidence && "sourceKey" in row.evidence && (
                      <details className="catalogue-query-evidence">
                        <summary>Sources and component counts</summary>
                        <p>
                          Reported components: {row.evidence.declaredCount ?? "Unknown"}. Distinct
                          identified members:{" "}
                          {row.values.resolved_component_count ?? "Not selected"}.
                        </p>
                        <p>
                          Counts include ordinary stars, white dwarfs, neutron stars, black holes
                          and brown dwarfs. Planets, barycentres and combined subsystem light are
                          excluded.
                        </p>
                        <p>
                          Source hierarchy:{" "}
                          {row.values.membership_complete ? "complete" : "partial or unresolved"}.
                          Classification:{" "}
                          {row.values.classification_complete
                            ? "complete for reported members"
                            : "incomplete; typed counts remain unknown"}
                          . These are catalogue counts, not an exhaustive companion census.
                        </p>
                        <p>Source record: {row.evidence.sourceRecord}</p>
                        <ul>
                          {row.evidence.members.map(([id, kind]) => (
                            <li key={id}>
                              {id} · {kind.replaceAll("-", " ")}
                            </li>
                          ))}
                        </ul>
                        <ul>
                          {row.evidence.sources?.map((source) => (
                            <li key={source.url}>
                              <a href={source.url} target="_blank" rel="noreferrer">
                                {source.label}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {row.evidence && "figureMembership" in row.evidence && (
                      <details className="catalogue-query-evidence">
                        <summary>Sources and coverage</summary>
                        <p>{row.evidence.figureMembership}</p>
                        <p>
                          Figures:{" "}
                          {row.values.constellation_id
                            ?.map((id) => CONSTELLATION_NAMES_BY_ID.get(id)?.latinName ?? id)
                            .join(", ")}
                        </p>
                        <p>Distance basis: {row.evidence.distanceBasis}</p>
                        <ul>
                          {row.evidence.sources.map((source) => (
                            <li key={source.url}>
                              <a href={source.url} target="_blank" rel="noreferrer">
                                {source.label}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {row.evidence && "classificationNote" in row.evidence && (
                      <details className="catalogue-query-evidence">
                        <summary>Sources and measurements</summary>
                        <p>
                          Source class: {row.values.pulsar_class?.replaceAll("-", " ")} · TYPE:{" "}
                          {row.evidence.rawTypeCodes || "No special TYPE"}
                        </p>
                        <p>{row.evidence.classificationNote}</p>
                        <p>{row.evidence.spinBasis}</p>
                        <p>
                          Spin frequency:{" "}
                          {row.values.spin_frequency_hz?.toLocaleString("en-US", {
                            maximumSignificantDigits: 7,
                          }) ?? "Unknown"}{" "}
                          Hz
                        </p>
                        <p>
                          Distance:{" "}
                          {row.values.distance_pc?.toLocaleString("en-US", {
                            maximumSignificantDigits: 7,
                          }) ?? "Unknown"}{" "}
                          pc · {row.values.distance_basis}
                        </p>
                        <p>{row.evidence.distanceNote}</p>
                        <dl>
                          {Object.entries(row.evidence.sourceFields).map(([key, values]) => (
                            <div key={key}>
                              <dt>{key}</dt>
                              <dd>{values.join(" ")}</dd>
                            </div>
                          ))}
                        </dl>
                        <ul>
                          {row.evidence.references?.map(({ code, citation }) => (
                            <li key={code}>{citation}</li>
                          ))}
                        </ul>
                        <ul>
                          {row.evidence.sources.map((source) => (
                            <li key={source.url}>
                              <a href={source.url} target="_blank" rel="noreferrer">
                                {source.label}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {row.evidence && "massPolicy" in row.evidence && (
                      <details className="catalogue-query-evidence">
                        <summary>Sources and measurements</summary>
                        <p>
                          {row.values.mass_class === "stellar-mass"
                            ? "Stellar-mass black hole"
                            : "Supermassive black hole"}
                        </p>
                        <p>{row.evidence.massNote}</p>
                        {row.evidence.massUncertaintySolar !== null && (
                          <p>
                            Quoted mass uncertainty: {row.evidence.massUncertaintySolar} M☉. Use the
                            source note for its convention.
                          </p>
                        )}
                        <p>
                          Distance:{" "}
                          {row.values.distance_pc?.toLocaleString("en-US", {
                            maximumSignificantDigits: 6,
                          }) ?? "Unknown"}{" "}
                          pc · {row.values.activity?.replaceAll("-", " ") ?? "Unknown activity"}
                        </p>
                        <p>
                          {row.evidence.distanceBasis === "individual-distance"
                            ? "Individual distance"
                            : "Adopted host-galaxy distance"}
                          : {row.evidence.distanceNote}
                        </p>
                        <ul>
                          {row.evidence.sources.map((source, index) => (
                            <li key={`${source.url}:${index}`}>
                              <a href={source.url} target="_blank" rel="noreferrer">
                                {source.label}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </td>
                  <td>
                    {multiples
                      ? (row.values[multipleMetric] ?? "Unknown")
                      : constellationStars
                        ? (row.values.distance_pc?.toLocaleString("en-US", {
                            maximumSignificantDigits: 6,
                          }) ?? "Unknown")
                        : pulsars
                          ? row.values.spin_period_s === undefined ||
                            row.values.spin_period_s === null
                            ? "Unknown"
                            : (row.values.spin_period_s * 1000).toLocaleString("en-US", {
                                maximumSignificantDigits: 7,
                              })
                          : objects
                            ? (row.values.mass_solar?.toLocaleString("en-US", {
                                maximumSignificantDigits: 6,
                              }) ?? "Unknown")
                            : Object.hasOwn(row.values, "catalogued_confirmed_planet_count")
                              ? (row.values.catalogued_confirmed_planet_count ?? "Unknown")
                              : "Not selected"}
                  </td>
                  <td>
                    {row.navigable && (
                      <button
                        type="button"
                        disabled={!navigation.navigationReady || opening !== null}
                        onClick={() => void open(row, "details")}
                        aria-label={`View details for ${name}`}
                        title={`View details for ${name}`}
                      >
                        ⓘ
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!row.navigable || !navigation.navigationReady || opening !== null}
                      onClick={() => void open(row, "fly")}
                      aria-label={`Fly to query ${objects ? "object" : "system"} ${name}`}
                    >
                      {opening === row.id ? "…" : "Fly"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {result.totalMatched === 0 && <p>No {population} match these criteria in this catalogue.</p>}
      {chat && (visible < rows.length || cursor) && (
        <button
          className="catalogue-query-more"
          type="button"
          disabled={loading || busy}
          onClick={() => void more()}
        >
          {loading ? "Loading…" : "Show more"}
        </button>
      )}
      {error && (
        <p role="alert" className="catalogue-query-error">
          {error}
        </p>
      )}
    </section>
  );
}
