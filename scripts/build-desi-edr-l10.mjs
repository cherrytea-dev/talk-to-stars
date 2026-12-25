import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

import {
  DESI_EDR_L10_BINARY_SCHEMA,
  encodeDesiEdrL10BinaryPack,
} from "./desi-edr-l10-binary-codec.mjs";

import { healpixRingIndex } from "./build-2mrs-nearby-cosmic-web.mjs";

const NSIDE = 16;
const REDSHIFT_BINS_PER_UNIT = 20;
const SOURCE_SHA256 = "83a4c4c4c4e8eb309e6a71459b3e6087113b82ef03edeeb09752ce368443b6d6";
const SOURCE_URL =
  "https://data.desi.lbl.gov/public/edr/vac/edr/epoviz/v1.0/EDR-Viz-Outreach-VAC.csv.gz";
const TRACER_NAMES = Object.freeze(["QSO", "ELG", "LRG", "BGS"]);
const DEFAULT_SAMPLE_MODULO = 4;
const EXPECTED_RECORD_COUNT = 669_377;
const SHELL_REDSHIFTS = Object.freeze([0.1, 0.4, 0.8, 1.2, 2, 3.5]);

export function buildDesiEdrL10(input, options = {}) {
  const compressed = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const sourceSha256 = sha256(compressed);
  if (options.expectedSha256 && sourceSha256 !== options.expectedSha256) {
    throw new Error(`DESI EDR source checksum mismatch: ${sourceSha256}`);
  }
  const text = isGzip(compressed)
    ? gunzipSync(compressed).toString("utf8")
    : compressed.toString("utf8");
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0]?.split(",") ?? [];
  const required = ["TARGETID", "RA", "DEC", "REDSHIFT", "ROSETTE", "TRACER", "X", "Y", "Z"];
  for (const column of required) {
    if (!headers.includes(column)) throw new Error(`DESI EDR source is missing ${column}`);
  }
  const column = Object.fromEntries(headers.map((name, index) => [name, index]));
  const sampleModulo = options.sampleModulo ?? DEFAULT_SAMPLE_MODULO;
  if (!Number.isInteger(sampleModulo) || sampleModulo < 1 || sampleModulo > 65_535) {
    throw new Error("DESI EDR sample modulo must be an integer from 1 to 65535");
  }
  const lookback = createLookbackLookup(3.5);
  const sourceCounts = Object.fromEntries(TRACER_NAMES.map((name) => [name, 0]));
  const displayCounts = Object.fromEntries(TRACER_NAMES.map((name) => [name, 0]));
  const rosettes = Array.from({ length: 20 }, (_, id) => createRosetteAccumulator(id));
  const tracers = [];
  const cells = new Map();
  let minimumRedshift = Number.POSITIVE_INFINITY;
  let maximumRedshift = Number.NEGATIVE_INFINITY;

  for (let lineIndex = 1; lineIndex < lines.length; lineIndex += 1) {
    const values = lines[lineIndex].split(",");
    if (values.length !== headers.length)
      throw new Error(`Malformed DESI EDR CSV row ${lineIndex + 1}`);
    const targetId = values[column.TARGETID];
    const tracerCode = parseInteger(values[column.TRACER], "TRACER");
    const tracer = TRACER_NAMES[tracerCode];
    if (!tracer) throw new Error(`Unknown DESI EDR tracer code ${tracerCode}`);
    const rosette = parseInteger(values[column.ROSETTE], "ROSETTE");
    if (rosette < 0 || rosette >= rosettes.length)
      throw new Error(`Invalid DESI rosette ${rosette}`);
    const record = {
      targetId,
      raDegrees: parseFinite(values[column.RA], "RA"),
      decDegrees: parseFinite(values[column.DEC], "DEC"),
      redshift: parseFinite(values[column.REDSHIFT], "REDSHIFT"),
      rosette,
      tracer,
      xGlyr: parseFinite(values[column.X], "X"),
      yGlyr: parseFinite(values[column.Y], "Y"),
      zGlyr: parseFinite(values[column.Z], "Z"),
    };
    if (record.redshift < 0) throw new Error(`Negative DESI redshift for ${targetId}`);
    sourceCounts[tracer] += 1;
    minimumRedshift = Math.min(minimumRedshift, record.redshift);
    maximumRedshift = Math.max(maximumRedshift, record.redshift);
    const direction = accumulateRosette(rosettes[rosette], record);
    accumulateCell(cells, record, direction);
    if (fnv1a(targetId) % sampleModulo !== 0) continue;
    displayCounts[tracer] += 1;
    tracers.push({ ...record, lookbackTimeGyr: lookback(record.redshift) });
  }

  const sourceRecords = lines.length - 1;
  if (options.expectedRecordCount && sourceRecords !== options.expectedRecordCount) {
    throw new Error(
      `Expected ${options.expectedRecordCount} DESI records, received ${sourceRecords}`,
    );
  }
  tracers.sort(
    (left, right) => left.redshift - right.redshift || left.targetId.localeCompare(right.targetId),
  );
  const rosetteSummary = rosettes.filter((rosette) => rosette.count > 0).map(finalizeRosette);
  const manifest = {
    schemaVersion: 1,
    snapshotId: `desi-edr-epoviz-l10@v1.0+${sourceSha256.slice(0, 12)}`,
    generatedAt: options.generatedAt ?? "2026-11-13",
    publishable: true,
    blockedBy: [],
    source: {
      authority: "DESI Collaboration",
      catalogue: "DESI EDR Visualization and Outreach VAC",
      version: "1.0",
      url: SOURCE_URL,
      documentationUrl: "https://data.desi.lbl.gov/doc/releases/edr/vac/epoviz/",
      licence: "CC-BY-4.0",
      byteSize: compressed.byteLength,
      sha256: sourceSha256,
    },
    frame: {
      angular: "ICRS/J2000",
      radialObserved: "spectroscopic redshift",
      sourceCartesian: "present-day comoving XYZ under DESI fiducial cosmology",
      sourceCartesianUnits: "Glyr",
      rendererProjection: "ICRS direction rotated to ECLIPJ2000; source comoving radius retained",
      lookbackTime: "model-derived with planck-2018-base-lcdm-v1",
    },
    selection: {
      source:
        "Official EDR VAC confidence cuts, assigned locations and duplicate priority QSO>ELG>LRG>BGS",
      tracerRedshiftRanges: {
        QSO: [0.01, 3.5],
        ELG: [0.6, 3.5],
        LRG: [0.01, 1.4],
        BGS: [0.01, 1],
      },
      footprint: "20 One-Percent Survey rosettes",
      randomCatalogueIncluded: false,
      limitation: "Visualization VAC is not a clustering-complete selection-function product.",
    },
    sampling: {
      role: "deterministic display LOD; full source counts and rosette coverage remain in manifest",
      algorithm: "FNV-1a(TARGETID) modulo",
      modulo: sampleModulo,
    },
    shells: SHELL_REDSHIFTS.map((redshift) => ({
      redshift,
      lookbackTimeGyr: lookback(redshift),
      source: "model-derived",
    })),
    rosettes: rosetteSummary,
    binarySchema: DESI_EDR_L10_BINARY_SCHEMA,
    summary: {
      sourceRecords,
      displayTracers: tracers.length,
      rosettes: rosetteSummary.length,
      minimumRedshift,
      maximumRedshift,
      sourceCounts,
      displayCounts,
    },
    assets: {},
  };
  const aggregate = {
    schemaVersion: 1,
    sourceSha256,
    angular: { frame: "ICRS", ordering: "HEALPix RING", nside: NSIDE },
    redshiftBinWidth: 1 / REDSHIFT_BINS_PER_UNIT,
    columns: ["tracer", "pixel", "redshiftBin", "count", "raDegrees", "decDegrees", "distanceGlyr"],
    cells: [...cells.values()]
      .sort((a, b) => a.pixel - b.pixel || a.bin - b.bin || a.tracer.localeCompare(b.tracer))
      .map(({ tracer, pixel, bin, count, x, y, z }) => {
        const radius = Math.hypot(x, y, z);
        const ra = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
        const dec = (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI;
        return [
          tracer,
          pixel,
          bin,
          count,
          +ra.toFixed(7),
          +dec.toFixed(7),
          +(radius / count).toFixed(8),
        ];
      }),
  };
  return { manifest, tracers, aggregate };
}

export function serializeDesiEdrL10(build) {
  const renderPack = encodeDesiEdrL10BinaryPack(build);
  const asset = {
    file: "cosmological-survey.bin",
    byteSize: renderPack.byteLength,
    sha256: sha256(renderPack),
  };
  const aggregateBytes = Buffer.from(JSON.stringify(build.aggregate) + "\n");
  const aggregatePack = {
    file: "observed-cells.json",
    byteSize: aggregateBytes.byteLength,
    sha256: sha256(aggregateBytes),
    cells: build.aggregate.cells.length,
  };
  const manifest = { ...build.manifest, assets: { renderPack: asset, aggregatePack } };
  return {
    manifest,
    files: {
      "manifest.json": `${JSON.stringify(manifest, null, 2)}\n`,
      [asset.file]: renderPack,
      [aggregatePack.file]: aggregateBytes,
    },
  };
}

function createRosetteAccumulator(id) {
  return {
    id,
    count: 0,
    direction: [0, 0, 0],
    directions: [],
    minimumRedshift: Number.POSITIVE_INFINITY,
    maximumRedshift: Number.NEGATIVE_INFINITY,
    tracerCounts: Object.fromEntries(TRACER_NAMES.map((name) => [name, 0])),
  };
}

function accumulateRosette(accumulator, record) {
  const ra = (record.raDegrees * Math.PI) / 180;
  const dec = (record.decDegrees * Math.PI) / 180;
  const direction = [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
  accumulator.count += 1;
  accumulator.direction[0] += direction[0];
  accumulator.direction[1] += direction[1];
  accumulator.direction[2] += direction[2];
  accumulator.directions.push(direction);
  accumulator.minimumRedshift = Math.min(accumulator.minimumRedshift, record.redshift);
  accumulator.maximumRedshift = Math.max(accumulator.maximumRedshift, record.redshift);
  accumulator.tracerCounts[record.tracer] += 1;
  return direction;
}

function accumulateCell(cells, record, direction) {
  const pixel = healpixRingIndex(record.raDegrees, record.decDegrees, NSIDE);
  const bin = Math.floor(record.redshift * REDSHIFT_BINS_PER_UNIT);
  const key = `${record.tracer}/${pixel}/${bin}`;
  let cell = cells.get(key);
  if (!cell) {
    cell = { tracer: record.tracer, pixel, bin, count: 0, x: 0, y: 0, z: 0 };
    cells.set(key, cell);
  }
  const radius = Math.hypot(record.xGlyr, record.yGlyr, record.zGlyr);
  cell.x += direction[0] * radius;
  cell.y += direction[1] * radius;
  cell.z += direction[2] * radius;
  cell.count += 1;
}

function finalizeRosette(accumulator) {
  const length = Math.hypot(...accumulator.direction);
  const centre = accumulator.direction.map((value) => value / length);
  let angularRadiusDegrees = 0;
  for (const direction of accumulator.directions) {
    const dot = Math.min(
      1,
      Math.max(-1, direction[0] * centre[0] + direction[1] * centre[1] + direction[2] * centre[2]),
    );
    angularRadiusDegrees = Math.max(angularRadiusDegrees, (Math.acos(dot) * 180) / Math.PI);
  }
  const raDegrees = ((Math.atan2(centre[1], centre[0]) * 180) / Math.PI + 360) % 360;
  const decDegrees = (Math.asin(centre[2]) * 180) / Math.PI;
  return {
    id: accumulator.id,
    sourceRecords: accumulator.count,
    centreIcrsDegrees: { ra: raDegrees, dec: decDegrees },
    angularRadiusDegrees,
    minimumRedshift: accumulator.minimumRedshift,
    maximumRedshift: accumulator.maximumRedshift,
    tracerCounts: accumulator.tracerCounts,
  };
}

function createLookbackLookup(maximumRedshift) {
  const step = 0.0005;
  const count = Math.ceil(maximumRedshift / step) + 1;
  const values = new Float64Array(count);
  const hubbleTimeGyr = 14.507302989986412;
  for (let index = 1; index < count; index += 1) {
    const z0 = (index - 1) * step;
    const z1 = index * step;
    values[index] =
      values[index - 1] +
      ((lookbackIntegrand(z0) + lookbackIntegrand(z1)) * step * hubbleTimeGyr) / 2;
  }
  return (redshift) => {
    const scaled = Math.min(redshift, maximumRedshift) / step;
    const lower = Math.floor(scaled);
    const progress = scaled - lower;
    return values[lower] + (values[Math.min(lower + 1, count - 1)] - values[lower]) * progress;
  };
}

function lookbackIntegrand(redshift) {
  return 1 / ((1 + redshift) * Math.sqrt(0.315 * (1 + redshift) ** 3 + 0.685));
}

function parseFinite(value, label) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) throw new Error(`DESI ${label} is not finite: ${value}`);
  return numeric;
}

function parseInteger(value, label) {
  const numeric = Number(value);
  if (!Number.isInteger(numeric)) throw new Error(`DESI ${label} is not an integer: ${value}`);
  return numeric;
}

function fnv1a(value) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function isGzip(bytes) {
  return bytes[0] === 0x1f && bytes[1] === 0x8b;
}

function sha256(input) {
  return createHash("sha256").update(input).digest("hex");
}

async function main() {
  const args = process.argv.slice(2);
  const input = readArgument(args, "--input");
  const output = readArgument(args, "--output");
  if (!input || !output) {
    throw new Error(
      "Usage: node scripts/build-desi-edr-l10.mjs --input <csv.gz> --output <directory>",
    );
  }
  const build = buildDesiEdrL10(await readFile(path.resolve(input)), {
    expectedSha256: SOURCE_SHA256,
    expectedRecordCount: EXPECTED_RECORD_COUNT,
  });
  const serialized = serializeDesiEdrL10(build);
  const outputDirectory = path.resolve(output);
  await mkdir(outputDirectory, { recursive: true });
  await Promise.all(
    Object.entries(serialized.files).map(([name, contents]) =>
      writeFile(path.join(outputDirectory, name), contents),
    ),
  );
}

function readArgument(args, name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}

export const DESI_EDR_L10_SOURCE = Object.freeze({
  url: SOURCE_URL,
  sha256: SOURCE_SHA256,
  expectedRecordCount: EXPECTED_RECORD_COUNT,
  sampleModulo: DEFAULT_SAMPLE_MODULO,
});
