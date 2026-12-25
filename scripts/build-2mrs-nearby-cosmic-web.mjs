import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { auditTwoMrsHeasarcStream, auditTwoMrsTsv } from "./audit-2mrs-source.mjs";
import { encodeTwoMrsBinaryPack, TWO_MRS_BINARY_SCHEMA } from "./two-mrs-binary-codec.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const DEFAULT_TWO_MRS_RADIAL_BIN_EDGES_KM_S = Object.freeze([
  -1_000, 0, 1_000, 2_000, 3_000, 4_000, 5_000, 6_000, 7_000, 8_000, 9_000, 10_000, 12_000, 14_000,
  16_000, 18_000, 20_000, 22_500, 25_000, 27_500, 30_000, 32_500, 35_000, 37_500, 40_000, 42_500,
  45_000, 47_500, 50_000, 52_500, 55_000, 60_000,
]);

const DEFAULT_HEALPIX_NSIDE = 16;
export const TWO_MRS_HEASARC_REQUEST_URL =
  "https://heasarc.gsfc.nasa.gov/xamin/query?table=twomassrsc&format=stream&messages=none&colfilters=dec%2Cnoround&resultmax=50000&fields=name%2Cra%2Cdec%2Clii%2Cbii%2Cks_mag_0%2Cks_mag_0_error%2Cradial_velocity%2Cradial_velocity_error%2Cradial_velocity_source%2Cref_radial_velocity";
const REQUIRED_COLUMNS = [
  "ID",
  "RAJ2000",
  "DEJ2000",
  "GLON",
  "GLAT",
  "Kcmag",
  "e_Kcmag",
  "cz",
  "e_cz",
  "n_cz",
  "r_cz",
];

export function buildTwoMrsNearbyCosmicWeb(input, options = {}) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const expectedRecordCount = options.expectedRecordCount;
  const expectedRedshiftCount = options.expectedRedshiftCount;
  const nside = options.nside ?? DEFAULT_HEALPIX_NSIDE;
  const radialBinEdgesKmS = options.radialBinEdgesKmS ?? DEFAULT_TWO_MRS_RADIAL_BIN_EDGES_KM_S;
  const sourceFormat = options.sourceFormat ?? "vizier-tsv";

  assertHealpixNside(nside);
  assertRadialBinEdges(radialBinEdgesKmS);
  const auditOptions = {
    expectedRecordCount,
    expectedRedshiftCount,
    requestUrl: options.requestUrl,
    retrievedAt: options.retrievedAt,
  };
  const audit =
    sourceFormat === "heasarc-stream"
      ? auditTwoMrsHeasarcStream(bytes, auditOptions)
      : auditTwoMrsTsv(bytes, auditOptions);
  const rows =
    sourceFormat === "heasarc-stream"
      ? parseHeasarcStream(bytes.toString("utf8"))
      : parseVizierTsv(bytes.toString("utf8"));
  const tracers = rows.map(normalizeTracer).sort((left, right) => left.id.localeCompare(right.id));
  assertUnique(tracers.map((tracer) => tracer.id));
  if (tracers.some((tracer) => !tracer.survey.insideFootprint)) {
    throw new Error("2MRS primary table contains a tracer outside its published sky footprint");
  }

  const densityTiles = buildDensityTiles(tracers, nside, radialBinEdgesKmS);
  const surveyMask = buildSurveyMask(nside);
  const sourceRevision = `sha256:${audit.snapshot.sha256}`;
  const publishable = audit.source.redistributionVerified === true;
  const manifest = {
    schemaVersion: 1,
    snapshotId: `2mrs-nearby-cosmic-web@${audit.source.retrievedAt ?? "unknown"}+${audit.snapshot.sha256.slice(0, 12)}`,
    generatedAt: audit.source.retrievedAt,
    publishable,
    blockedBy: publishable ? [] : ["bundled-redistribution-rights"],
    source: {
      catalogue: audit.source.catalogue,
      table: audit.source.table,
      requestUrl: audit.source.requestUrl,
      rightsUri: audit.source.rightsUri,
      accessLevel: audit.source.accessLevel ?? null,
      revision: sourceRevision,
      byteSize: audit.snapshot.byteSize,
    },
    frame: {
      angular: "FK5/J2000",
      radial: "solar-system-barycentric-cz",
      derivedComovingDistanceIncluded: false,
    },
    tiling: {
      angular: "HEALPix RING",
      nside,
      pixelCount: 12 * nside * nside,
      radial: "observed barycentric cz bins",
      radialBinEdgesKmS: [...radialBinEdgesKmS],
    },
    binarySchema: TWO_MRS_BINARY_SCHEMA,
    summary: {
      tracers: tracers.length,
      tracersWithCz: audit.records.withBarycentricCz,
      tracersWithoutCz: audit.records.withoutBarycentricCz,
      populatedDensityTiles: densityTiles.length,
    },
    assets: {},
  };

  return { manifest, tracers, densityTiles, surveyMask };
}

function parseHeasarcStream(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0]?.split("|") ?? [];
  const required = [
    "name",
    "ra",
    "dec",
    "lii",
    "bii",
    "ks_mag_0",
    "ks_mag_0_error",
    "radial_velocity",
    "radial_velocity_error",
    "radial_velocity_source",
    "ref_radial_velocity",
  ];
  for (const column of required) {
    if (!headers.includes(column)) {
      throw new Error(`Required HEASARC builder column is missing: ${column}`);
    }
  }
  const mapping = {
    ID: "name",
    RAJ2000: "ra",
    DEJ2000: "dec",
    GLON: "lii",
    GLAT: "bii",
    Kcmag: "ks_mag_0",
    e_Kcmag: "ks_mag_0_error",
    cz: "radial_velocity",
    e_cz: "radial_velocity_error",
    n_cz: "radial_velocity_source",
    r_cz: "ref_radial_velocity",
  };
  return lines.slice(1).map((line) => {
    const values = line.split("|");
    const source = Object.fromEntries(
      headers.map((header, index) => [header, values[index] ?? ""]),
    );
    return Object.fromEntries(
      Object.entries(mapping).map(([target, origin]) => [target, source[origin] ?? ""]),
    );
  });
}

export function serializeTwoMrsNearbyCosmicWeb(build) {
  const renderPack = encodeTwoMrsBinaryPack(build);
  const assetPayloads = {
    renderPack: {
      file: "nearby-cosmic-web.bin",
      contents: renderPack,
    },
    surveyMask: {
      file: "survey-mask.json",
      contents: `${JSON.stringify(build.surveyMask, null, 2)}\n`,
    },
  };
  const assets = Object.fromEntries(
    Object.entries(assetPayloads).map(([key, payload]) => [
      key,
      {
        file: payload.file,
        byteSize:
          typeof payload.contents === "string"
            ? Buffer.byteLength(payload.contents)
            : payload.contents.byteLength,
        sha256: sha256(payload.contents),
      },
    ]),
  );
  const manifest = { ...build.manifest, assets };
  return {
    manifest,
    files: {
      "manifest.json": `${JSON.stringify(manifest, null, 2)}\n`,
      ...Object.fromEntries(
        Object.values(assetPayloads).map((payload) => [payload.file, payload.contents]),
      ),
    },
  };
}

export function healpixRingIndex(galacticLongitudeDegrees, galacticLatitudeDegrees, nside) {
  assertHealpixNside(nside);
  if (!(galacticLatitudeDegrees >= -90 && galacticLatitudeDegrees <= 90)) {
    throw new Error(`Invalid HEALPix latitude: ${galacticLatitudeDegrees}`);
  }
  const longitude = normalizeUnsignedDegrees(galacticLongitudeDegrees);
  const z = Math.sin(toRadians(galacticLatitudeDegrees));
  const za = Math.abs(z);
  const tt = longitude / 90;
  const pixelCount = 12 * nside * nside;
  const northCapPixelCount = 2 * nside * (nside - 1);

  if (za <= 2 / 3) {
    const ascendingEdge = Math.floor(nside * (0.5 + tt - 0.75 * z));
    const descendingEdge = Math.floor(nside * (0.5 + tt + 0.75 * z));
    const ring = nside + 1 + ascendingEdge - descendingEdge;
    const parityShift = 1 - (ring & 1);
    let ringPixel = Math.floor((ascendingEdge + descendingEdge - nside + parityShift + 1) / 2) + 1;
    ringPixel = positiveModulo(ringPixel - 1, 4 * nside) + 1;
    return northCapPixelCount + (ring - 1) * 4 * nside + ringPixel - 1;
  }

  const quadrantFraction = tt - Math.floor(tt);
  const polarScale = nside * Math.sqrt(3 * (1 - za));
  const ascendingEdge = Math.floor(quadrantFraction * polarScale);
  const descendingEdge = Math.floor((1 - quadrantFraction) * polarScale);
  const ring = ascendingEdge + descendingEdge + 1;
  let ringPixel = Math.floor(tt * ring) + 1;
  if (ringPixel > 4 * ring) ringPixel -= 4 * ring;
  return z >= 0
    ? 2 * ring * (ring - 1) + ringPixel - 1
    : pixelCount - 2 * ring * (ring + 1) + ringPixel - 1;
}

function normalizeTracer(row) {
  const sourceId = requiredText(row.ID, "ID");
  const longitude = requiredNumber(row.GLON, `${sourceId}.GLON`);
  const latitude = requiredNumber(row.GLAT, `${sourceId}.GLAT`);
  const cz = optionalNumber(row.cz, `${sourceId}.cz`);
  const czUncertainty = optionalNumber(row.e_cz, `${sourceId}.e_cz`);
  return {
    id: `2mrs:${sourceId}`,
    sourceId,
    provenance: "catalogued",
    astrometry: {
      frame: "FK5",
      epoch: "J2000",
      raDegrees: requiredNumber(row.RAJ2000, `${sourceId}.RAJ2000`),
      decDegrees: requiredNumber(row.DEJ2000, `${sourceId}.DEJ2000`),
      galacticLongitudeDegrees: longitude,
      galacticLatitudeDegrees: latitude,
    },
    photometry: {
      extinctionCorrectedKsIsophotalMagnitude: requiredNumber(row.Kcmag, `${sourceId}.Kcmag`),
      uncertaintyMagnitude: optionalNumber(row.e_Kcmag, `${sourceId}.e_Kcmag`),
    },
    radialCoordinate: {
      kind: "observed-barycentric-cz",
      czKmPerSecond: cz,
      uncertaintyKmPerSecond: czUncertainty,
      sourceCode: optionalText(row.n_cz),
      reference: optionalText(row.r_cz),
    },
    derived: {
      comovingDistanceMpc: null,
      cosmologyId: null,
      peculiarVelocityCorrectionId: null,
    },
    survey: {
      insideFootprint: isInsideTwoMrsFootprint(longitude, latitude),
    },
  };
}

function buildDensityTiles(tracers, nside, radialBinEdgesKmS) {
  const groups = new Map();
  for (const tracer of tracers) {
    const cz = tracer.radialCoordinate.czKmPerSecond;
    if (cz === null) continue;
    const radialBin = radialBinIndex(cz, radialBinEdgesKmS);
    if (radialBin < 0) throw new Error(`2MRS tracer ${tracer.id} is outside configured cz bins`);
    const pixel = healpixRingIndex(
      tracer.astrometry.galacticLongitudeDegrees,
      tracer.astrometry.galacticLatitudeDegrees,
      nside,
    );
    const key = `${pixel}:${radialBin}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        pixel,
        radialBin,
        count: 0,
        czTotal: 0,
        ksMagnitudeTotal: 0,
        directionX: 0,
        directionY: 0,
        directionZ: 0,
      };
      groups.set(key, group);
    }
    const direction = galacticUnitVector(
      tracer.astrometry.galacticLongitudeDegrees,
      tracer.astrometry.galacticLatitudeDegrees,
    );
    group.count += 1;
    group.czTotal += cz;
    group.ksMagnitudeTotal += tracer.photometry.extinctionCorrectedKsIsophotalMagnitude;
    group.directionX += direction.x;
    group.directionY += direction.y;
    group.directionZ += direction.z;
  }

  return [...groups.values()]
    .sort((left, right) => left.radialBin - right.radialBin || left.pixel - right.pixel)
    .map((group) => {
      const centroid = galacticDirectionFromVector(
        group.directionX,
        group.directionY,
        group.directionZ,
      );
      return {
        id: `2mrs-hp-ring-n${nside}-p${group.pixel}-cz${group.radialBin}`,
        provenance: "aggregate",
        healpix: { order: "RING", nside, pixel: group.pixel },
        radialCoordinate: {
          kind: "observed-barycentric-cz-bin",
          lowerInclusiveKmPerSecond: radialBinEdgesKmS[group.radialBin],
          upperExclusiveKmPerSecond: radialBinEdgesKmS[group.radialBin + 1],
        },
        count: group.count,
        meanCzKmPerSecond: round(group.czTotal / group.count, 3),
        meanExtinctionCorrectedKsMagnitude: round(group.ksMagnitudeTotal / group.count, 4),
        centroidGalacticDegrees: centroid,
      };
    });
}

function buildSurveyMask(nside) {
  return {
    id: "2mrs-published-sky-selection-v1",
    provenance: "coverage",
    coordinateFrame: "galactic",
    analyticRule: {
      general: {
        longitudeDegrees: { minimumInclusive: 30, maximumInclusive: 330 },
        minimumAbsoluteLatitudeDegrees: 5,
      },
      bulge: {
        longitudeDegrees: [
          { minimumInclusive: 0, maximumExclusive: 30 },
          { minimumExclusive: 330, maximumExclusive: 360 },
        ],
        minimumAbsoluteLatitudeDegrees: 8,
      },
    },
    healpixReference: {
      order: "RING",
      nside,
      note: "Density tiles use HEALPix cell IDs; exact coverage remains the analytic longitude/latitude rule.",
    },
    syntheticFillInsideZoneOfAvoidance: false,
  };
}

function parseVizierTsv(text) {
  const lines = text.split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => line.startsWith("recno\tID\t"));
  if (headerIndex < 0) throw new Error("2MRS VizieR header was not found");
  const headers = lines[headerIndex].split("\t").map((header) => header.trim());
  for (const column of REQUIRED_COLUMNS) {
    if (!headers.includes(column)) throw new Error(`Required builder column is missing: ${column}`);
  }
  return lines
    .slice(headerIndex + 1)
    .filter((line) => /^\s*\d+\t/.test(line))
    .map((line) => {
      const values = line.split("\t");
      return Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]));
    });
}

function isInsideTwoMrsFootprint(longitudeDegrees, latitudeDegrees) {
  const longitude = normalizeUnsignedDegrees(longitudeDegrees);
  const insideBulgeLongitude = longitude < 30 || longitude > 330;
  return Math.abs(latitudeDegrees) >= (insideBulgeLongitude ? 8 : 5);
}

function radialBinIndex(czKmPerSecond, edges) {
  for (let index = 0; index < edges.length - 1; index += 1) {
    if (czKmPerSecond >= edges[index] && czKmPerSecond < edges[index + 1]) {
      return index;
    }
  }
  return -1;
}

function galacticUnitVector(longitudeDegrees, latitudeDegrees) {
  const longitude = toRadians(longitudeDegrees);
  const latitude = toRadians(latitudeDegrees);
  const latitudeCosine = Math.cos(latitude);
  return {
    x: latitudeCosine * Math.cos(longitude),
    y: latitudeCosine * Math.sin(longitude),
    z: Math.sin(latitude),
  };
}

function galacticDirectionFromVector(x, y, z) {
  const length = Math.hypot(x, y, z);
  return {
    longitude: round(normalizeUnsignedDegrees((Math.atan2(y, x) * 180) / Math.PI), 5),
    latitude: round((Math.asin(z / length) * 180) / Math.PI, 5),
  };
}

function assertHealpixNside(nside) {
  if (!Number.isInteger(nside) || nside < 1 || (nside & (nside - 1)) !== 0) {
    throw new Error(`HEALPix nside must be a positive power of two: ${nside}`);
  }
}

function assertRadialBinEdges(edges) {
  if (!Array.isArray(edges) || edges.length < 2)
    throw new Error("At least two cz bin edges are required");
  for (let index = 0; index < edges.length; index += 1) {
    if (!Number.isFinite(edges[index]) || (index > 0 && edges[index] <= edges[index - 1])) {
      throw new Error("cz bin edges must be finite and strictly increasing");
    }
  }
}

function assertUnique(values) {
  if (new Set(values).size !== values.length) throw new Error("2MRS normalized IDs are not unique");
}

function requiredText(value, label) {
  const normalized = String(value ?? "").trim();
  if (!normalized) throw new Error(`Missing required 2MRS value: ${label}`);
  return normalized;
}

function optionalText(value) {
  const normalized = String(value ?? "").trim();
  return normalized || null;
}

function requiredNumber(value, label) {
  const number = optionalNumber(value, label);
  if (number === null) throw new Error(`Missing required 2MRS number: ${label}`);
  return number;
}

function optionalNumber(value, label) {
  const normalized = String(value ?? "").trim();
  if (!normalized) return null;
  const number = Number(normalized);
  if (!Number.isFinite(number)) throw new Error(`Invalid 2MRS number ${label}: ${normalized}`);
  return number;
}

function normalizeUnsignedDegrees(value) {
  if (!Number.isFinite(value)) throw new Error(`Invalid longitude: ${value}`);
  return ((value % 360) + 360) % 360;
}

function positiveModulo(value, modulus) {
  return ((value % modulus) + modulus) % modulus;
}

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

function round(value, places) {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function parseArguments(argv) {
  const values = new Map();
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key?.startsWith("--") || value === undefined) {
      throw new Error(
        "Usage: node scripts/build-2mrs-nearby-cosmic-web.mjs --input <catalog> --output <directory> [--source vizier|heasarc] [--retrieved-at ISO] [--nside N]",
      );
    }
    values.set(key, value);
  }
  const inputPath = values.get("--input");
  const outputDirectory = values.get("--output");
  if (!inputPath || !outputDirectory) throw new Error("Both --input and --output are required");
  const resolvedOutputDirectory = path.resolve(outputDirectory);
  const source = values.get("--source") ?? "vizier";
  if (source !== "vizier" && source !== "heasarc") {
    throw new Error(`Unsupported 2MRS source: ${source}`);
  }
  return {
    inputPath: path.resolve(inputPath),
    outputDirectory: resolvedOutputDirectory,
    nside: values.has("--nside") ? Number(values.get("--nside")) : DEFAULT_HEALPIX_NSIDE,
    sourceFormat: source === "heasarc" ? "heasarc-stream" : "vizier-tsv",
    retrievedAt: values.get("--retrieved-at") ?? null,
    requestUrl: source === "heasarc" ? TWO_MRS_HEASARC_REQUEST_URL : undefined,
  };
}

export function assertNonProductionOutputDirectory(outputDirectory) {
  const relative = path.relative(ROOT, outputDirectory);
  const insideRepository =
    relative === "" || (relative !== ".." && !relative.startsWith(`..${path.sep}`));
  const insideDataCache =
    relative === ".data-cache" || relative.startsWith(`.data-cache${path.sep}`);
  if (insideRepository && !insideDataCache) {
    throw new Error(
      "2MRS rights gate is open: write pilot output outside the repository or under .data-cache",
    );
  }
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const input = await readFile(options.inputPath);
  const build = buildTwoMrsNearbyCosmicWeb(input, {
    nside: options.nside,
    expectedRecordCount: 44_599,
    expectedRedshiftCount: 43_533,
    sourceFormat: options.sourceFormat,
    retrievedAt: options.retrievedAt,
    requestUrl: options.requestUrl,
  });
  if (!build.manifest.publishable) {
    assertNonProductionOutputDirectory(options.outputDirectory);
  }
  const serialized = serializeTwoMrsNearbyCosmicWeb(build);
  await mkdir(options.outputDirectory, { recursive: true });
  await Promise.all(
    Object.entries(serialized.files).map(([file, contents]) =>
      writeFile(path.join(options.outputDirectory, file), contents),
    ),
  );
  process.stdout.write(
    `${JSON.stringify(
      {
        outputDirectory: options.outputDirectory,
        snapshotId: serialized.manifest.snapshotId,
        tracers: serialized.manifest.summary.tracers,
        densityTiles: serialized.manifest.summary.populatedDensityTiles,
        renderPackBytes: serialized.manifest.assets.renderPack.byteSize,
        publishable: serialized.manifest.publishable,
      },
      null,
      2,
    )}\n`,
  );
}

const entryPath = process.argv[1] ? fileURLToPath(new URL(`file://${process.argv[1]}`)) : null;
if (entryPath && fileURLToPath(import.meta.url) === entryPath) await main();
