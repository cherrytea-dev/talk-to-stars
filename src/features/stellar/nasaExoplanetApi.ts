import type { NasaExoplanetRefreshPayload } from "./exoplanetRefreshPolicy";
import type { NasaPsCompParsRow } from "./nasaExoplanetNormalizer";

export const NASA_EXOPLANET_TAP_URL = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync";
export const NASA_EXOPLANET_REFRESH_COLUMNS = [
  "pl_name",
  "hostname",
  "sy_snum",
  "cb_flag",
  "pl_rade",
  "pl_bmasse",
  "st_mass",
  "pl_orbsmax",
  "pl_orbper",
  "pl_orbeccen",
] as const;

export interface ExoplanetRefreshTransport {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

/** Network transport is injected so the future button may use direct TAP, a proxy or a test fixture. */
export async function fetchNasaExoplanetRefreshPayload(
  transport: ExoplanetRefreshTransport = { fetch: globalThis.fetch.bind(globalThis) },
  signal?: AbortSignal,
): Promise<NasaExoplanetRefreshPayload> {
  const query = `select ${NASA_EXOPLANET_REFRESH_COLUMNS.join(",")} from pscomppars order by pl_name`;
  const url = new URL(NASA_EXOPLANET_TAP_URL);
  url.searchParams.set("query", query);
  url.searchParams.set("format", "csv");
  const response = await transport.fetch(url, { signal, headers: { Accept: "text/csv" } });
  if (!response.ok) {
    throw new Error(`NASA Exoplanet Archive refresh failed with HTTP ${response.status}.`);
  }
  const csv = await response.text();
  return {
    retrievedAt: new Date().toISOString(),
    sourceRevision: `sha256:${await sha256(csv)}`,
    sourceUrl: NASA_EXOPLANET_TAP_URL,
    rows: parseNasaExoplanetCsv(csv),
  };
}

export function parseNasaExoplanetCsv(input: string): readonly NasaPsCompParsRow[] {
  const records = parseCsv(input);
  const headers = records.shift() ?? [];
  const missing = NASA_EXOPLANET_REFRESH_COLUMNS.filter((column) => !headers.includes(column));
  if (missing.length > 0)
    throw new Error(`NASA refresh CSV is missing columns: ${missing.join(", ")}`);
  return records
    .filter((record) => record.some((value) => value !== ""))
    .map((record) =>
      Object.fromEntries(headers.map((header, index) => [header, record[index] ?? ""])),
    );
}

function parseCsv(input: string) {
  const records: string[][] = [];
  let record: string[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (character === '"') {
      if (quoted && input[index + 1] === '"') {
        value += '"';
        index += 1;
      } else quoted = !quoted;
    } else if (character === "," && !quoted) {
      record.push(value);
      value = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && input[index + 1] === "\n") index += 1;
      record.push(value);
      records.push(record);
      record = [];
      value = "";
    } else value += character;
  }
  if (value !== "" || record.length > 0) {
    record.push(value);
    records.push(record);
  }
  return records;
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
