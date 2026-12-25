import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const cache = join(root, ".data-cache/gaia-dr4");
const output = join(root, "public/catalog/gaia-dr4/sources.json");
const tapEndpoints = [
  "https://gea.esac.esa.int/tap-server/tap/sync",
  "https://gaia.aip.de/tap/sync",
  "https://gaia.ari.uni-heidelberg.de/tap/sync",
];
const sourceIdPattern = /^\d{10,19}$/;
const batchSize = 250;
const rowLimit = 4000;
const tapColumns = [
  "dr3_source_id",
  "dr4_source_id",
  "angular_distance",
  "magnitude_difference",
  "probable_match",
  "ref_epoch",
  "ra",
  "dec",
  "parallax",
  "parallax_error",
  "pmra",
  "pmdec",
  "phot_g_mean_mag",
  "bp_rp",
  "teff",
  "ruwe",
];
const nearestColumns = [
  "dr3_source_id",
  "source_id",
  "ref_epoch",
  "ra",
  "dec",
  "parallax",
  "parallax_error",
  "pmra",
  "pmdec",
  "g_mag",
  "bp_rp",
];

const args = process.argv.slice(2);
const refresh = args[0] === "--refresh" && args.length === 1;
const nearestInput = args[0] === "--nearest-csv" && args.length === 2 ? resolve(args[1]) : null;
if (args.length && !refresh && !nearestInput) {
  throw new Error(
    "Usage: node scripts/build-gaia-dr4-snapshot.mjs [--refresh | --nearest-csv file]",
  );
}

const scope = await readAtlasScope();
const candidates = refresh || !nearestInput ? await loadTapCandidates(scope, refresh) : [];
const nearest = nearestInput
  ? parseNumericCsv(await readFile(nearestInput, "utf8"), nearestColumns).filter((row) =>
      scope.has(row.dr3_source_id),
    )
  : [];
const [sourceRows, matches] = buildIndex(
  nearestInput ? nearest : candidates,
  scope,
  !!nearestInput,
);
if (!sourceRows.length) throw new Error("Gaia DR4 returned no usable rows. Snapshot retained.");
const snapshot = {
  schemaVersion: 1,
  dataProduct: nearestInput ? "nearest_stars_dynamics" : "gaia_source",
  lookupScope: nearestInput ? "nearest-stars-pilot" : "atlas-selection",
  requestedSourceCount: scope.size,
  coverage: { matched: sourceRows.length, ...matches },
  sources: sourceRows,
};
await mkdir(dirname(output), { recursive: true });
const staging = `${output}.${process.pid}.tmp`;
await writeFile(staging, `${JSON.stringify(snapshot)}\n`);
await rename(staging, output);
console.log(
  `${snapshot.lookupScope}: ${sourceRows.length} local DR4 records for ${scope.size} Atlas IDs`,
);

async function readAtlasScope() {
  const tileDirectory = join(root, "public/catalog/gaia-dr3/tiles");
  const tiles = await Promise.all(
    (await readdir(tileDirectory))
      .filter((file) => file.endsWith(".json"))
      .map((file) => readJson(join(tileDirectory, file))),
  );
  const stellar = "src/features/stellar";
  const [hosts, multiples, dwarfs, curated, figures] = await Promise.all([
    readJson(join(root, stellar, "data/exoplanetHostCrosswalk.snapshot.json")),
    readJson(join(root, stellar, "data/multipleStarCatalog.snapshot.json")),
    readJson(join(root, stellar, "data/nearbyDwarfCatalog.snapshot.json")),
    readFile(join(root, stellar, "stellarCatalog.ts"), "utf8"),
    readFile(join(root, "src/features/cosmos/constellationFigureStars.generated.ts"), "utf8"),
  ]);
  return new Set(
    [
      ...tiles.flatMap((rows) => rows.map(([id]) => id)),
      ...hosts.hosts.map(({ identifiers }) => identifiers.gaiaDr3),
      ...multiples.sourceIdentities.map(({ sourceId }) => sourceId),
      ...multiples.ambiguousSourceIdentities.map(({ sourceId }) => sourceId),
      ...dwarfs.records.map(({ gaiaSourceId }) => gaiaSourceId),
      ...[...curated.matchAll(/"([0-9]{10,19})"/g)].map(([, id]) => id),
      ...[...figures.matchAll(/sourceId: "([0-9]{10,19})"/g)].map(([, id]) => id),
    ]
      .filter((id) => typeof id === "string" && sourceIdPattern.test(id))
      .sort(),
  );
}

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function loadTapCandidates(scope, download) {
  await mkdir(cache, { recursive: true });
  const requested = [...scope];
  const rows = [];
  let endpointOrder = tapEndpoints;
  for (let offset = 0; offset < requested.length; offset += batchSize) {
    const ids = requested.slice(offset, offset + batchSize);
    const query = `SELECT TOP ${rowLimit} x.dr3_source_id,x.source_id AS dr4_source_id,x.angular_distance,x.magnitude_difference,x.probable_match,g.ref_epoch,g.ra,g.dec,g.parallax,g.parallax_error,g.pmra,g.pmdec,g.phot_g_mean_mag,g.bp_rp,g.teff,g.ruwe
      FROM gaiadr4.dr3_neighbourhood AS x LEFT OUTER JOIN gaiadr4.gaia_source AS g ON x.source_id=g.source_id
      WHERE x.dr3_source_id IN (${ids.join(",")})`;
    const path = join(cache, `${createHash("sha256").update(query).digest("hex")}.csv`);
    let csv = await readFile(path, "utf8").catch((error) => {
      if (error.code !== "ENOENT") throw error;
      return null;
    });
    if (csv === null && !download) {
      throw new Error("Incomplete local TAP cache. Use --refresh to download the missing batches.");
    }
    if (csv === null) {
      const result = await downloadTap(query, endpointOrder);
      endpointOrder = [result.endpoint, ...tapEndpoints.filter((url) => url !== result.endpoint)];
      csv = result.csv;
      validateBatch(parseNumericCsv(csv, tapColumns), new Set(ids));
      const staging = `${path}.${process.pid}.tmp`;
      await writeFile(staging, csv);
      await rename(staging, path);
    }
    const batch = parseNumericCsv(csv, tapColumns);
    validateBatch(batch, new Set(ids));
    rows.push(...batch);
    console.log(
      `Read ${Math.min(offset + batchSize, requested.length)} / ${requested.length} Atlas source IDs`,
    );
  }
  return rows;
}

function validateBatch(rows, ids) {
  if (rows.length >= rowLimit || rows.some(({ dr3_source_id }) => !ids.has(dr3_source_id))) {
    throw new Error("Incomplete or unexpected Gaia DR4 cross-match response.");
  }
}

async function downloadTap(query, endpoints) {
  const errors = [];
  for (const endpoint of endpoints) {
    try {
      const url = new URL(endpoint);
      url.search = new URLSearchParams({
        REQUEST: "doQuery",
        LANG: "ADQL",
        FORMAT: "csv",
        QUERY: query,
      });
      const response = await fetch(url, { signal: AbortSignal.timeout(25_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (response.headers.get("content-type")?.includes("text/html"))
        throw new Error("HTML response");
      const csv = await response.text();
      parseNumericCsv(csv, tapColumns);
      return { csv, endpoint };
    } catch (error) {
      errors.push(`${new URL(endpoint).hostname} ${error.message}`);
    }
  }
  throw new Error(`Gaia DR4 TAP unavailable (${errors.join(", ")}). Snapshot retained.`);
}

function parseNumericCsv(csv, expected) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (header?.toLowerCase().replaceAll('"', "") !== expected.join(",")) {
    throw new Error("Unexpected Gaia DR4 CSV header.");
  }
  return lines.map((line) => {
    const values = line.replaceAll('"', "").split(",");
    if (values.length !== expected.length) throw new Error("Unexpected Gaia DR4 CSV row.");
    return Object.fromEntries(
      expected.map((column, i) => {
        const value = values[i].trim();
        if (column.endsWith("source_id")) {
          if (!sourceIdPattern.test(value)) throw new Error(`Invalid Gaia source ID: ${value}`);
          return [column, value];
        }
        if (!value) return [column, null];
        if (column === "probable_match") {
          if (/^(t|true|1)$/i.test(value)) return [column, true];
          if (/^(f|false|0)$/i.test(value)) return [column, false];
          throw new Error(`Invalid Gaia probable_match: ${value}`);
        }
        const number = Number(value);
        if (!Number.isFinite(number)) throw new Error(`Invalid Gaia field ${column}: ${value}`);
        return [column, number];
      }),
    );
  });
}

function buildIndex(candidates, scope, nearest) {
  const byDr3 = new Map();
  const byDr4 = new Map();
  for (const row of candidates) {
    const dr4 = row.dr4_source_id ?? row.source_id;
    const matches = byDr3.get(row.dr3_source_id) ?? new Map();
    if (matches.has(dr4))
      throw new Error(`Duplicate Gaia input row for ${row.dr3_source_id} / ${dr4}`);
    matches.set(dr4, row);
    byDr3.set(row.dr3_source_id, matches);
    const previousIds = byDr4.get(dr4) ?? new Set();
    previousIds.add(row.dr3_source_id);
    byDr4.set(dr4, previousIds);
  }
  const sources = [];
  let ambiguous = 0;
  let unconfirmed = 0;
  let missingMainRow = 0;
  for (const [dr3, matches] of byDr3) {
    const [[dr4, row]] = matches;
    if (matches.size !== 1 || byDr4.get(dr4).size !== 1) {
      ambiguous += 1;
      continue;
    }
    if (!nearest && row.probable_match !== true) {
      unconfirmed += 1;
      continue;
    }
    if (row.ref_epoch !== 2017.5 || row.ra === null || row.dec === null) {
      missingMainRow += 1;
      continue;
    }
    sources.push([
      dr3,
      dr4,
      row.ra,
      row.dec,
      row.parallax,
      row.parallax_error,
      row.pmra,
      row.pmdec,
      nearest ? row.g_mag : row.phot_g_mean_mag,
      row.bp_rp,
      row.teff ?? null,
      row.ruwe ?? null,
      row.angular_distance ?? null,
      row.magnitude_difference ?? null,
    ]);
  }
  sources.sort(([a], [b]) => a.localeCompare(b, "en"));
  return [
    sources,
    {
      ambiguous,
      missingMainRow,
      ...(nearest
        ? { outsidePilot: scope.size - byDr3.size }
        : { unconfirmed, noCounterpart: scope.size - byDr3.size }),
    },
  ];
}
