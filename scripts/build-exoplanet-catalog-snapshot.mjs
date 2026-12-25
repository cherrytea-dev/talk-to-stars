import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { format as formatWithPrettier } from "prettier";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, "..");
const options = parseOptions(process.argv.slice(2));
const csv = await readFile(options.input, "utf8");
const rows = parseCsvObjects(csv);
const hostSnapshot = JSON.parse(
  await readFile(
    path.join(PROJECT_ROOT, "src/features/stellar/data/exoplanetHostCrosswalk.snapshot.json"),
    "utf8",
  ),
);

const pinnedKeys = new Set(
  hostSnapshot.hosts.flatMap((host) =>
    host.planetNames.map((planetName) => recordKey(planetName, host.name)),
  ),
);
const rowsByKey = new Map(rows.map((row) => [recordKey(row.pl_name, row.hostname), row]));
const missing = [...pinnedKeys].filter((key) => !rowsByKey.has(key));
if (missing.length > 0) {
  throw new Error(
    `Current PSCompPars is missing ${missing.length} pinned records: ${missing.slice(0, 5)}`,
  );
}

const selectedRows = [...pinnedKeys]
  .map((key) => rowsByKey.get(key))
  .sort((left, right) => left.pl_name.localeCompare(right.pl_name));
const deferredRows = rows
  .filter((row) => !pinnedKeys.has(recordKey(row.pl_name, row.hostname)))
  .map((row) => ({ name: row.pl_name, hostName: row.hostname }));

const columns = [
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
];
const numericColumns = new Set(columns.slice(2));
const snapshot = {
  schemaVersion: 1,
  retrievedAt: `${options.retrievedAt}T00:00:00.000Z`,
  sourceRevision: `sha256:${createHash("sha256").update(csv).digest("hex")}`,
  sourceUrl: "https://exoplanetarchive.ipac.caltech.edu/TAP/sync",
  hostSnapshotRevision: `sha256:${hostSnapshot.sources.nasa.sha256}`,
  cohort: {
    pinnedPlanets: selectedRows.length,
    sourcePlanets: rows.length,
    deferredNewPlanets: deferredRows,
  },
  columns,
  rows: selectedRows.map((row) =>
    columns.map((column) =>
      numericColumns.has(column) ? optionalNumber(row[column]) : row[column],
    ),
  ),
};

await writeFile(
  options.output,
  await formatWithPrettier(JSON.stringify(snapshot), { parser: "json" }),
);
console.log(
  `Wrote ${path.relative(PROJECT_ROOT, options.output)} (${selectedRows.length} pinned, ${deferredRows.length} deferred)`,
);

function parseOptions(args) {
  const values = new Map();
  for (let index = 0; index < args.length; index += 2) values.set(args[index], args[index + 1]);
  const input = values.get("--input");
  if (!input) throw new Error("Missing required --input CSV path.");
  return {
    input: path.resolve(input),
    output: path.resolve(
      PROJECT_ROOT,
      values.get("--output") ?? "src/features/stellar/data/nasaExoplanetCatalog.snapshot.json",
    ),
    retrievedAt: values.get("--retrieved-at") ?? new Date().toISOString().slice(0, 10),
  };
}

function recordKey(planetName, hostName) {
  return `${planetName}\u0000${hostName}`;
}

function optionalNumber(value) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function parseCsvObjects(input) {
  const records = parseCsv(input);
  const headers = records.shift() ?? [];
  return records
    .filter((record) => record.some((value) => value !== ""))
    .map((record) =>
      Object.fromEntries(headers.map((header, index) => [header, record[index] ?? ""])),
    );
}

function parseCsv(input) {
  const records = [];
  let record = [];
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
