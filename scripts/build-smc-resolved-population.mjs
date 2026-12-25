import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW_ROOT = path.join(ROOT, ".data-cache/smc-resolved-population/raw");
const OUTPUT_PATH = path.join(
  ROOT,
  "src/features/extragalactic/data/smcResolvedCepheids.snapshot.json",
);
const REFRESH = process.argv.includes("--refresh");
const REBUILD = REFRESH || process.argv.includes("--rebuild");

const SOURCES = {
  vmc: {
    file: "ripepi-vmc-xxv-table2.tsv",
    url: "https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=J%2FMNRAS%2F472%2F808%2Ftable2&-out.all&-out.max=unlimited",
  },
  ogleIdentity: {
    file: "ogle4-smc-cepheid-identities.tsv",
    url: "https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=J%2FAcA%2F65%2F297%2Fsmcident&-out.all&-out.max=unlimited",
  },
  oglePhotometry: {
    file: "ogle4-smc-cepheid-photometry.tsv",
    url: "https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=J%2FAcA%2F65%2F297%2Fsmccep&-out.all&-out.max=unlimited",
  },
};

const SMC_CENTRE = { raDegrees: 12.54, decDegrees: -73.11, distanceParsecs: 63_000 };
const DISTANCE_UNCERTAINTY_PARSECS = 1_600;
const SIGMA_CLIP = 3.5;
const RELATIONS = {
  "F-short": { mode: "F", maximumLogPeriod: 0.47, slope: -3.567, intercept: 16.527, rms: 0.17 },
  "F-long": { mode: "F", minimumLogPeriod: 0.47, slope: -3.291, intercept: 16.375, rms: 0.155 },
  "1O": { mode: "1O", slope: -3.544, intercept: 15.967, rms: 0.178 },
};

if (!REBUILD) {
  await verifySnapshot();
  process.exit(0);
}

await mkdir(RAW_ROOT, { recursive: true });
if (REFRESH) await refreshRawSources();

const raw = Object.fromEntries(
  await Promise.all(
    Object.entries(SOURCES).map(async ([key, source]) => [
      key,
      await readFile(path.join(RAW_ROOT, source.file), "utf8"),
    ]),
  ),
);
const vmcRecords = parseVizierTsv(raw.vmc).records;
const identityByName = new Map(
  parseVizierTsv(raw.ogleIdentity).records.map((record) => [text(record.Star), record]),
);
const photometryByName = new Map(
  parseVizierTsv(raw.oglePhotometry).records.map((record) => [text(record.Star), record]),
);

const rejected = {
  unsupportedMode: 0,
  missingJoin: 0,
  missingPhotometry: 0,
  outsidePublishedSigmaClip: 0,
};
const records = [];
for (const vmc of vmcRecords) {
  const name = text(vmc.Name);
  const mode = text(vmc.Mode);
  if (mode !== "F" && mode !== "1O") {
    rejected.unsupportedMode += 1;
    continue;
  }
  const identity = identityByName.get(name);
  const photometry = photometryByName.get(name);
  if (!identity || !photometry) {
    rejected.missingJoin += 1;
    continue;
  }
  const periodDays = numberOrNull(vmc.Per) ?? numberOrNull(photometry.Per);
  const vMagnitude = numberOrNull(photometry["<Vmag>"]);
  const ksMagnitude = numberOrNull(vmc["<Ksmag>"]);
  if (periodDays == null || periodDays <= 0 || vMagnitude == null || ksMagnitude == null) {
    rejected.missingPhotometry += 1;
    continue;
  }
  const logPeriod = Math.log10(periodDays);
  const relation = selectRelation(mode, logPeriod);
  const wesenheitMagnitude = ksMagnitude - 0.13 * (vMagnitude - ksMagnitude);
  const predictedWesenheitMagnitude = relation.slope * logPeriod + relation.intercept;
  const residualMagnitude = wesenheitMagnitude - predictedWesenheitMagnitude;
  if (Math.abs(residualMagnitude) > SIGMA_CLIP * relation.rms) {
    rejected.outsidePublishedSigmaClip += 1;
    continue;
  }
  const distanceParsecs = SMC_CENTRE.distanceParsecs * 10 ** (residualMagnitude / 5);
  records.push({
    id: name.toLowerCase(),
    ogleId: name,
    mode,
    raDegrees: round(raToDegrees(identity.RAJ2000), 7),
    decDegrees: round(decToDegrees(identity.DEJ2000), 7),
    periodDays: round(periodDays, 7),
    vMagnitude: round(vMagnitude, 3),
    ksMagnitude: round(ksMagnitude, 3),
    wesenheitVKsMagnitude: round(wesenheitMagnitude, 5),
    distanceParsecs: Math.round(distanceParsecs),
    relation: relation.id,
    residualMagnitude: round(residualMagnitude, 6),
  });
}
records.sort((left, right) => left.ogleId.localeCompare(right.ogleId));

const distances = records.map((record) => record.distanceParsecs);
const retrievedAt = sourceDate(raw.vmc);
const snapshot = {
  schemaVersion: 1,
  snapshotId: `smc-vmc-cepheids@${retrievedAt?.slice(0, 10) ?? "unknown"}+schema.1`,
  generatedAt: retrievedAt,
  sources: {
    vmc: {
      catalogue: "J/MNRAS/472/808/table2",
      title: "The VMC survey XXV: 3D structure of the SMC from Classical Cepheids",
      catalogueDoi: "10.26093/cds/vizier.64720808",
      publicationDoi: "10.1093/mnras/stx2096",
      sha256: sha256(raw.vmc),
    },
    ogle: {
      catalogue: "J/AcA/65/297",
      title: "OGLE-IV Classical Cepheids in the Magellanic System",
      catalogueDoi: "10.26093/cds/vizier.120650297",
      identitySha256: sha256(raw.ogleIdentity),
      photometrySha256: sha256(raw.oglePhotometry),
    },
  },
  method: {
    tracer: "Classical Cepheids",
    population: "young, approximately 10–900 Myr",
    centre: SMC_CENTRE,
    wesenheitDefinition: "W(V,Ks) = Ks - 0.13 × (V - Ks)",
    distanceDefinition: "D = 63 kpc × 10^(ΔW/5)",
    individualUncertaintyParsecs: DISTANCE_UNCERTAINTY_PARSECS,
    qualityCutSigma: SIGMA_CLIP,
    relations: RELATIONS,
    caveat:
      "The radial coordinate is derived from observed photometry and published period-Wesenheit relations; it is not a geometric Gaia parallax.",
  },
  summary: {
    inputVmcRecords: vmcRecords.length,
    records: records.length,
    modes: countBy(records, (record) => record.mode),
    rejected,
    minimumDistanceParsecs: Math.min(...distances),
    maximumDistanceParsecs: Math.max(...distances),
    medianDistanceParsecs: median(distances),
  },
  records,
};

await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
await writeFile(OUTPUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(
  `Built ${path.relative(ROOT, OUTPUT_PATH)}: ${records.length}/${vmcRecords.length} Cepheids, ` +
    `${Math.round(snapshot.summary.minimumDistanceParsecs / 1_000)}–${Math.round(snapshot.summary.maximumDistanceParsecs / 1_000)} kpc.`,
);

async function refreshRawSources() {
  for (const source of Object.values(SOURCES)) {
    const body = await fetchText(source.url);
    await writeFile(path.join(RAW_ROOT, source.file), body);
    console.log(`Fetched ${source.file}`);
  }
}

async function verifySnapshot() {
  const snapshot = JSON.parse(await readFile(OUTPUT_PATH, "utf8"));
  if (snapshot.schemaVersion !== 1) throw new Error("Unsupported SMC snapshot schema");
  if (snapshot.records.length !== snapshot.summary.records) {
    throw new Error("SMC record count does not match the summary");
  }
  if (new Set(snapshot.records.map((record) => record.id)).size !== snapshot.records.length) {
    throw new Error("SMC snapshot contains duplicate OGLE IDs");
  }
  for (const record of snapshot.records) {
    if (record.mode !== "F" && record.mode !== "1O") {
      throw new Error(`Unsupported SMC pulsation mode ${record.mode}`);
    }
    if (!(record.distanceParsecs > 0)) {
      throw new Error(`Invalid distance for ${record.id}`);
    }
  }
  console.log(`Verified SMC resolved-population snapshot: ${snapshot.records.length} Cepheids.`);
}

async function fetchText(url) {
  let lastError;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": "talk-to-stars-exg003a-smc-pilot/1.0" },
      });
      if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
      const body = await response.text();
      if (!body.includes("#RESOURCE=") || !body.includes("\t")) {
        throw new Error(`${url} returned an incomplete VizieR response`);
      }
      return body;
    } catch (error) {
      lastError = error;
      if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, attempt * 500));
    }
  }
  throw lastError;
}

function selectRelation(mode, logPeriod) {
  if (mode === "1O") return { id: "1O", ...RELATIONS["1O"] };
  if (logPeriod < 0.47) return { id: "F-short", ...RELATIONS["F-short"] };
  return { id: "F-long", ...RELATIONS["F-long"] };
}

function parseVizierTsv(source) {
  const lines = source.split(/\r?\n/);
  const headerIndex = lines.findIndex(
    (line) => !line.startsWith("#") && line.includes("\t") && line.trim().length > 0,
  );
  if (headerIndex < 0) throw new Error("VizieR TSV header not found");
  const headers = lines[headerIndex].split("\t").map((value) => value.trim());
  const separatorIndex = lines.findIndex(
    (line, index) => index > headerIndex && /^[-\t ]+$/.test(line) && line.includes("-"),
  );
  if (separatorIndex < 0) throw new Error("VizieR TSV separator not found");
  return {
    records: lines
      .slice(separatorIndex + 1)
      .filter((line) => line.trim() && !line.startsWith("#"))
      .map((line) => {
        const values = line.split("\t");
        return Object.fromEntries(headers.map((header, index) => [header, text(values[index])]));
      }),
  };
}

function raToDegrees(value) {
  const [hours, minutes, seconds] = text(value).split(/\s+/).map(Number);
  return (hours + minutes / 60 + seconds / 3_600) * 15;
}

function decToDegrees(value) {
  const parts = text(value).split(/\s+/).map(Number);
  const sign = text(value).startsWith("-") ? -1 : 1;
  return sign * (Math.abs(parts[0]) + parts[1] / 60 + parts[2] / 3_600);
}

function countBy(records, getKey) {
  return Object.fromEntries(
    [
      ...records.reduce((counts, record) => {
        const key = getKey(record);
        counts.set(key, (counts.get(key) ?? 0) + 1);
        return counts;
      }, new Map()),
    ].sort(([left], [right]) => left.localeCompare(right)),
  );
}

function median(values) {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[middle - 1] + sorted[middle]) / 2)
    : sorted[middle];
}

function sourceDate(source) {
  return source.match(/^#\s*Date:\s*([^[]+)/m)?.[1]?.trim() ?? null;
}

function numberOrNull(value) {
  const normalized = text(value);
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function text(value) {
  return String(value ?? "").trim();
}

function round(value, digits) {
  return Number(value.toFixed(digits));
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}
