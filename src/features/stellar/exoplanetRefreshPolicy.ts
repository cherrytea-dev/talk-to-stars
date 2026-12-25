import {
  evaluateExoplanetSnapshot,
  EXOPLANET_SNAPSHOT_SCHEMA_VERSION,
  type ExoplanetAdmissionContext,
  type ExoplanetAdmissionReport,
  type ExoplanetCatalogSnapshot,
} from "./exoplanetImportPolicy";
import { EXOPLANET_HOSTS_BY_NAME } from "./exoplanetHostCatalog";
import {
  NASA_EXOPLANET_ADMISSION_CONTEXT,
  NASA_EXOPLANET_CATALOG_SNAPSHOT,
  NASA_EXOPLANET_SOURCE_SNAPSHOT,
} from "./nasaExoplanetCatalog";
import {
  nasaExoplanetExternalId,
  normalizeNasaPsCompParsRow,
  type NasaPsCompParsRow,
} from "./nasaExoplanetNormalizer";

export interface NasaExoplanetRefreshPayload {
  retrievedAt: string;
  sourceRevision: string;
  sourceUrl: string;
  rows: readonly NasaPsCompParsRow[];
}

export interface NasaExoplanetChangedRow {
  key: string;
  current: NasaPsCompParsRow;
  incoming: NasaPsCompParsRow;
}

export interface NasaExoplanetRefreshPreview {
  payload: NasaExoplanetRefreshPayload;
  newRows: readonly NasaPsCompParsRow[];
  changedRows: readonly NasaExoplanetChangedRow[];
  removedRows: readonly NasaPsCompParsRow[];
  duplicateKeys: readonly string[];
  newHostNames: readonly string[];
  admission: ExoplanetAdmissionReport;
  /** Only these additive records may be applied without review. */
  automaticAdditions: ExoplanetAdmissionReport["additions"];
  requiresReview: boolean;
}

/**
 * Produces a side-effect-free refresh plan. Changed and removed upstream rows
 * never mutate the pinned catalogue; only genuinely new rows enter admission.
 */
export function previewNasaExoplanetRefresh(
  payload: NasaExoplanetRefreshPayload,
  currentRows: readonly NasaPsCompParsRow[] = decodePinnedRows(),
): NasaExoplanetRefreshPreview {
  const currentByKey = indexUniqueRows(currentRows);
  const incoming = indexRows(payload.rows);
  const newRows = payload.rows.filter((row) => !currentByKey.rowsByKey.has(rowKey(row)));
  const removedRows = [...currentByKey.rowsByKey]
    .filter(([key]) => !incoming.rowsByKey.has(key))
    .map(([, row]) => row);
  const changedRows = [...incoming.rowsByKey].flatMap(([key, row]) => {
    const current = currentByKey.rowsByKey.get(key);
    return current && canonicalRow(current) !== canonicalRow(row)
      ? [{ key, current, incoming: row }]
      : [];
  });
  const newHostNames = [
    ...new Set(
      newRows
        .map((row) => requiredText(row.hostname, "hostname"))
        .filter((hostName) => !EXOPLANET_HOSTS_BY_NAME.has(hostName)),
    ),
  ].sort((left, right) => left.localeCompare(right));

  const candidates = newRows.map((row) => {
    const hostName = requiredText(row.hostname, "hostname");
    const host = EXOPLANET_HOSTS_BY_NAME.get(hostName);
    return normalizeNasaPsCompParsRow(row, {
      matchedHostObjectId: host?.id ?? null,
      matchedOrbitCentreId: host?.systemId ?? null,
      sourceUrl: payload.sourceUrl,
    });
  });
  const snapshot: ExoplanetCatalogSnapshot = {
    schemaVersion: EXOPLANET_SNAPSHOT_SCHEMA_VERSION,
    retrievedAt: payload.retrievedAt,
    sourceRevision: payload.sourceRevision,
    candidates,
  };
  const admission = evaluateExoplanetSnapshot(snapshot, refreshAdmissionContext(currentRows));
  const duplicateKeys = [
    ...new Set([...currentByKey.duplicateKeys, ...incoming.duplicateKeys]),
  ].sort((left, right) => left.localeCompare(right));

  return {
    payload,
    newRows,
    changedRows,
    removedRows,
    duplicateKeys,
    newHostNames,
    admission,
    automaticAdditions: admission.additions,
    requiresReview:
      changedRows.length > 0 ||
      removedRows.length > 0 ||
      duplicateKeys.length > 0 ||
      newHostNames.length > 0 ||
      admission.rejected.length > 0,
  };
}

function refreshAdmissionContext(
  currentRows: readonly NasaPsCompParsRow[],
): ExoplanetAdmissionContext {
  return {
    ...NASA_EXOPLANET_ADMISSION_CONTEXT,
    existingExternalIds: new Set([
      ...NASA_EXOPLANET_ADMISSION_CONTEXT.existingExternalIds,
      ...NASA_EXOPLANET_CATALOG_SNAPSHOT.candidates.map(({ externalId }) => externalId),
      ...currentRows.map((row) => nasaExoplanetExternalId(requiredText(row.pl_name, "pl_name"))),
    ]),
  };
}

function decodePinnedRows(): readonly NasaPsCompParsRow[] {
  return NASA_EXOPLANET_SOURCE_SNAPSHOT.rows.map((values) =>
    Object.fromEntries(
      NASA_EXOPLANET_SOURCE_SNAPSHOT.columns.map((column, index) => [
        column,
        values[index] ?? null,
      ]),
    ),
  );
}

function indexUniqueRows(rows: readonly NasaPsCompParsRow[]) {
  return indexRows(rows);
}

function indexRows(rows: readonly NasaPsCompParsRow[]) {
  const rowsByKey = new Map<string, NasaPsCompParsRow>();
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = rowKey(row);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (!rowsByKey.has(key)) rowsByKey.set(key, row);
  }
  return {
    rowsByKey,
    duplicateKeys: [...counts].filter(([, count]) => count > 1).map(([key]) => key),
  };
}

function rowKey(row: NasaPsCompParsRow) {
  return `${requiredText(row.pl_name, "pl_name")}\u0000${requiredText(row.hostname, "hostname")}`;
}

function canonicalRow(row: NasaPsCompParsRow) {
  return JSON.stringify([
    row.pl_name ?? null,
    row.hostname ?? null,
    optionalNumber(row.sy_snum),
    optionalNumber(row.cb_flag),
    optionalNumber(row.pl_rade),
    optionalNumber(row.pl_bmasse),
    optionalNumber(row.st_mass),
    optionalNumber(row.pl_orbsmax),
    optionalNumber(row.pl_orbper),
    optionalNumber(row.pl_orbeccen),
  ]);
}

function optionalNumber(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function requiredText(value: unknown, column: string) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`NASA refresh row is missing ${column}.`);
  }
  return value.trim();
}
