import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const REQUIRED_COLUMNS = [
  "ID",
  "RAJ2000",
  "DEJ2000",
  "GLON",
  "GLAT",
  "Kcmag",
  "cz",
  "e_cz",
  "n_cz",
  "r_cz",
];

const HEASARC_REQUIRED_COLUMNS = [
  "name",
  "ra",
  "dec",
  "lii",
  "bii",
  "ks_mag_0",
  "radial_velocity",
  "radial_velocity_error",
  "radial_velocity_source",
  "ref_radial_velocity",
];

export function auditTwoMrsTsv(input, options = {}) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const text = bytes.toString("utf8");
  const lines = text.split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => line.startsWith("recno\tID\t"));
  if (headerIndex < 0) throw new Error("2MRS VizieR header was not found");

  const columns = lines[headerIndex].split("\t");
  for (const required of REQUIRED_COLUMNS) {
    if (!columns.includes(required))
      throw new Error(`Required 2MRS column is missing: ${required}`);
  }

  const columnIndex = new Map(columns.map((column, index) => [column, index]));
  const ids = new Set();
  let recordCount = 0;
  let withBarycentricCz = 0;
  let withoutBarycentricCz = 0;
  let minimumCzKmPerSecond = Number.POSITIVE_INFINITY;
  let maximumCzKmPerSecond = Number.NEGATIVE_INFINITY;

  for (const line of lines.slice(headerIndex + 1)) {
    const values = line.split("\t");
    const recno = values[columnIndex.get("recno")]?.trim();
    if (!/^\d+$/.test(recno ?? "")) continue;

    const id = values[columnIndex.get("ID")]?.trim();
    if (!id) throw new Error(`2MRS record ${recno} has no stable ID`);
    if (ids.has(id)) throw new Error(`Duplicate 2MRS ID: ${id}`);
    ids.add(id);

    assertFiniteRange(values, columnIndex, "RAJ2000", 0, 360, recno);
    assertFiniteRange(values, columnIndex, "DEJ2000", -90, 90, recno);
    assertFiniteRange(values, columnIndex, "GLON", 0, 360, recno);
    assertFiniteRange(values, columnIndex, "GLAT", -90, 90, recno);

    const czText = values[columnIndex.get("cz")]?.trim();
    if (!czText) {
      withoutBarycentricCz += 1;
    } else {
      const cz = Number(czText);
      if (!Number.isFinite(cz)) throw new Error(`2MRS record ${recno} has invalid cz: ${czText}`);
      withBarycentricCz += 1;
      minimumCzKmPerSecond = Math.min(minimumCzKmPerSecond, cz);
      maximumCzKmPerSecond = Math.max(maximumCzKmPerSecond, cz);
    }
    recordCount += 1;
  }

  assertExpected("record count", recordCount, options.expectedRecordCount);
  assertExpected("redshift count", withBarycentricCz, options.expectedRedshiftCount);

  return {
    source: {
      catalogue: metadataValue(lines, /^#Name:\s*(J\/ApJS\/199\/26)$/),
      table: metadataValue(lines, /^#Name:\s*(J\/ApJS\/199\/26\/table3)$/),
      requestUrl: infoValue(lines, "request"),
      retrievedAt: infoValue(lines, "request_date"),
      rightsUri: infoValue(lines, "rights_uri"),
      redistributionVerified: false,
    },
    snapshot: {
      byteSize: bytes.byteLength,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    },
    schema: {
      stableIdentityColumn: "ID",
      rejectedIdentityColumn: "recno",
      angularFrame: "FK5/J2000",
      radialFrame: "solar-system-barycentric",
      requiredColumns: REQUIRED_COLUMNS,
      modelDerivedDistanceIncluded: false,
    },
    records: {
      total: recordCount,
      withBarycentricCz,
      withoutBarycentricCz,
      minimumCzKmPerSecond: withBarycentricCz > 0 ? minimumCzKmPerSecond : null,
      maximumCzKmPerSecond: withBarycentricCz > 0 ? maximumCzKmPerSecond : null,
    },
  };
}

export function auditTwoMrsHeasarcStream(input, options = {}) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const lines = bytes.toString("utf8").trim().split(/\r?\n/);
  const columns = lines[0]?.split("|") ?? [];
  for (const required of HEASARC_REQUIRED_COLUMNS) {
    if (!columns.includes(required)) {
      throw new Error(`Required HEASARC 2MRS column is missing: ${required}`);
    }
  }
  const columnIndex = new Map(columns.map((column, index) => [column, index]));
  const ids = new Set();
  let withBarycentricCz = 0;
  let withoutBarycentricCz = 0;
  let minimumCzKmPerSecond = Number.POSITIVE_INFINITY;
  let maximumCzKmPerSecond = Number.NEGATIVE_INFINITY;

  for (let index = 1; index < lines.length; index += 1) {
    const values = lines[index].split("|");
    const id = values[columnIndex.get("name")]?.trim();
    if (!id) throw new Error(`HEASARC 2MRS record ${index} has no stable ID`);
    if (ids.has(id)) throw new Error(`Duplicate 2MRS ID: ${id}`);
    ids.add(id);
    assertFiniteRange(values, columnIndex, "ra", 0, 360, index);
    assertFiniteRange(values, columnIndex, "dec", -90, 90, index);
    assertFiniteRange(values, columnIndex, "lii", 0, 360, index);
    assertFiniteRange(values, columnIndex, "bii", -90, 90, index);

    const czText = values[columnIndex.get("radial_velocity")]?.trim();
    if (!czText) {
      withoutBarycentricCz += 1;
    } else {
      const cz = Number(czText);
      if (!Number.isFinite(cz)) {
        throw new Error(`HEASARC 2MRS record ${index} has invalid radial_velocity: ${czText}`);
      }
      withBarycentricCz += 1;
      minimumCzKmPerSecond = Math.min(minimumCzKmPerSecond, cz);
      maximumCzKmPerSecond = Math.max(maximumCzKmPerSecond, cz);
    }
  }

  const recordCount = lines.length - 1;
  assertExpected("record count", recordCount, options.expectedRecordCount);
  assertExpected("redshift count", withBarycentricCz, options.expectedRedshiftCount);
  return {
    source: {
      catalogue: "NASA HEASARC 2MASS Redshift Survey (2MRS)",
      table: "twomassrsc",
      requestUrl: options.requestUrl ?? null,
      retrievedAt: options.retrievedAt ?? null,
      rightsUri: "https://www.usa.gov/government-works",
      redistributionVerified: true,
      accessLevel: "public",
    },
    snapshot: {
      byteSize: bytes.byteLength,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    },
    schema: {
      stableIdentityColumn: "name",
      angularFrame: "FK5/J2000",
      radialFrame: "solar-system-barycentric",
      requiredColumns: HEASARC_REQUIRED_COLUMNS,
      modelDerivedDistanceIncluded: false,
    },
    records: {
      total: recordCount,
      withBarycentricCz,
      withoutBarycentricCz,
      minimumCzKmPerSecond: withBarycentricCz > 0 ? minimumCzKmPerSecond : null,
      maximumCzKmPerSecond: withBarycentricCz > 0 ? maximumCzKmPerSecond : null,
    },
  };
}

function assertFiniteRange(values, columnIndex, column, minimum, maximum, recno) {
  const raw = values[columnIndex.get(column)]?.trim();
  const value = Number(raw);
  if (!Number.isFinite(value) || value < minimum || value > maximum) {
    throw new Error(`2MRS record ${recno} has invalid ${column}: ${raw ?? ""}`);
  }
}

function assertExpected(label, actual, expected) {
  if (expected !== undefined && actual !== expected) {
    throw new Error(`Unexpected 2MRS ${label}: expected ${expected}, received ${actual}`);
  }
}

function infoValue(lines, key) {
  const prefix = `#INFO\t${key}=`;
  const line = lines.find((candidate) => candidate.startsWith(prefix));
  return line?.slice(prefix.length).split("\t")[0].trim() ?? null;
}

function metadataValue(lines, pattern) {
  for (const line of lines) {
    const match = line.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function parseArguments(argv) {
  const values = new Map();
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key?.startsWith("--") || value === undefined) {
      throw new Error(
        "Usage: node scripts/audit-2mrs-source.mjs --input <VizieR TSV> [--expect-records N] [--expect-redshifts N]",
      );
    }
    values.set(key, value);
  }
  const inputPath = values.get("--input");
  if (!inputPath) throw new Error("Missing required --input path");
  return {
    inputPath,
    expectedRecordCount: parseOptionalInteger(values.get("--expect-records")),
    expectedRedshiftCount: parseOptionalInteger(values.get("--expect-redshifts")),
  };
}

function parseOptionalInteger(value) {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0)
    throw new Error(`Expected a non-negative integer: ${value}`);
  return parsed;
}

function main() {
  const options = parseArguments(process.argv.slice(2));
  const report = auditTwoMrsTsv(readFileSync(options.inputPath), options);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

const entryPath = process.argv[1] ? fileURLToPath(new URL(`file://${process.argv[1]}`)) : null;
if (entryPath && fileURLToPath(import.meta.url) === entryPath) main();
