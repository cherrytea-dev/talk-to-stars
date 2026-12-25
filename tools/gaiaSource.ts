import type { IncomingMessage, ServerResponse } from "node:http";

export const GAIA_SOURCE_PATH = "/api/gaia/source/";

const TAP_ENDPOINTS = [
  "https://gea.esac.esa.int/tap-server/tap/sync",
  "https://gaia.aip.de/tap/sync",
] as const;
const SOURCE_COLUMNS =
  "source_id,designation,ra,dec,parallax,parallax_error,phot_g_mean_mag,bp_rp,teff_gspphot";
const CACHE_LIMIT = 256;
const cache = new Map<string, string>();

export async function gaiaSource(request: IncomingMessage, response: ServerResponse) {
  const pathname = request.url?.split("?")[0] ?? "";
  if (!pathname.startsWith(GAIA_SOURCE_PATH)) {
    sendJson(response, 404, { error: "Unknown Gaia route" });
    return;
  }
  if (request.method !== "GET") {
    response.setHeader("allow", "GET");
    sendJson(response, 405, { error: "Use GET for Gaia source lookup" });
    return;
  }
  const sourceId = pathname.slice(GAIA_SOURCE_PATH.length);
  if (!/^\d{10,22}$/.test(sourceId)) {
    sendJson(response, 400, { error: "A numeric Gaia DR3 source_id is required" });
    return;
  }
  const cached = cache.get(sourceId);
  if (cached) {
    response.writeHead(200, { "content-type": "application/json", "x-atlas-cache": "hit" });
    response.end(cached);
    return;
  }

  const adql = `SELECT TOP 1 ${SOURCE_COLUMNS} FROM gaiadr3.gaia_source WHERE source_id=${sourceId}`;
  try {
    const [source] = await queryTap(adql);
    if (!source || !(source.parallaxMas > 0)) {
      sendJson(response, 404, { error: "Source is absent or has no positive parallax" });
      return;
    }
    const body = JSON.stringify(source);
    cache.set(sourceId, body);
    if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value ?? "");
    response.writeHead(200, { "content-type": "application/json", "x-atlas-cache": "miss" });
    response.end(body);
  } catch (error) {
    sendJson(response, 502, {
      error: error instanceof Error ? error.message : "Gaia TAP request failed",
    });
  }
}

async function queryTap(adql: string) {
  let lastError: unknown;
  for (const endpoint of TAP_ENDPOINTS) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    try {
      const body = new URLSearchParams({
        REQUEST: "doQuery",
        LANG: "ADQL",
        FORMAT: "csv",
        QUERY: adql,
      });
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body,
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`${endpoint}: HTTP ${response.status}`);
      return parseGaiaSources(await response.text());
    } catch (error) {
      lastError = error;
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Every Gaia TAP mirror failed");
}

export function parseGaiaSources(csv: string) {
  const [header, ...rows] = csv.trim().split(/\r?\n/);
  if (
    splitCsvRow(header)
      .map((field) => field.toLowerCase())
      .join(",") !== SOURCE_COLUMNS
  ) {
    throw new Error("TAP returned an unexpected table");
  }
  return rows.filter(Boolean).map(parseSourceRow);
}

function parseSourceRow(row: string) {
  const values = splitCsvRow(row);
  if (
    values.length !== 9 ||
    !/^\d+$/.test(values[0]) ||
    values.slice(2, 5).some((value) => !value || !Number.isFinite(Number(value)))
  ) {
    throw new Error("Invalid Gaia source row");
  }
  const numberOrNull = (value: string) => (value === "" ? null : Number(value));
  return {
    sourceId: values[0],
    designation: values[1] || `Gaia DR3 ${values[0]}`,
    raDegrees: Number(values[2]),
    decDegrees: Number(values[3]),
    parallaxMas: Number(values[4]),
    parallaxErrorMas: numberOrNull(values[5]),
    apparentMagnitudeG: numberOrNull(values[6]),
    bpRp: numberOrNull(values[7]),
    temperatureKelvin: numberOrNull(values[8]),
  };
}

function splitCsvRow(row: string) {
  const values: string[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < row.length; index += 1) {
    const character = row[index];
    if (character === '"') {
      if (quoted && row[index + 1] === '"') {
        value += '"';
        index += 1;
      } else quoted = !quoted;
    } else if (character === "," && !quoted) {
      values.push(value);
      value = "";
    } else value += character;
  }
  values.push(value);
  return values;
}

function sendJson(response: ServerResponse, status: number, value: unknown) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(value));
}
