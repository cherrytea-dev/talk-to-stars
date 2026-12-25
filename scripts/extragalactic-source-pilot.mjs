import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT_ROOT = path.join(ROOT, "scripts/data/extragalactic-source-pilot");
const RAW_ROOT = path.join(ROOT, ".data-cache/extragalactic-source-pilot/raw");
const REFRESH = process.argv.includes("--refresh");
const REBUILD = process.argv.includes("--rebuild");

const MCCONNACHIE_URL =
  "https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=J%2FAJ%2F144%2F4%2Fcatalog&-out.all&-out.max=unlimited";
const COSMICFLOWS_URL =
  "https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=J%2FApJ%2F944%2F94%2Ftable2&-out.all";
const NED_API_URL = "https://ned.ipac.caltech.edu/NED::API/ConeSearchByTarget";
const NED_LVS_URL = "https://ned.ipac.caltech.edu/NED::LVS/";

const GALAXY_SAMPLE = [
  { id: "m31", mcconnachieName: "Andromeda", nedTarget: "M31", pgc: 2557 },
  { id: "m33", mcconnachieName: "Triangulum", nedTarget: "M33", pgc: 5818 },
  { id: "lmc", mcconnachieName: "LMC", nedTarget: "Large Magellanic Cloud", pgc: 17223 },
  { id: "smc", mcconnachieName: "SMC", nedTarget: "Small Magellanic Cloud", pgc: 3085 },
  { id: "ic-1613", mcconnachieName: "IC 1613", nedTarget: "IC 1613", pgc: 3844 },
  { id: "ngc-6822", mcconnachieName: "NGC 6822", nedTarget: "NGC 6822", pgc: 63616 },
];

const STRUCTURE_SAMPLE = [
  { id: "virgo-cluster", nedTarget: "Virgo Cluster" },
  { id: "fornax-cluster", nedTarget: "Fornax Cluster" },
  { id: "m81-group", nedTarget: "M81 Group" },
];

if (!REFRESH && !REBUILD) {
  await verifyCommittedOutputs();
  process.exit(0);
}

await mkdir(RAW_ROOT, { recursive: true });
await mkdir(OUTPUT_ROOT, { recursive: true });
if (REFRESH) await refreshRawSources();

const rawFiles = await loadRawSources();
const mcconnachie = parseVizierTsv(rawFiles.mcconnachie);
const cosmicflowsByPgc = new Map(
  rawFiles.cosmicflows.map(({ pgc, text }) => [pgc, parseVizierTsv(text).records[0] ?? null]),
);
const nedById = new Map(rawFiles.ned.map(({ id, text }) => [id, parseNedVotable(text)]));

const comparisons = GALAXY_SAMPLE.map((target) => {
  const mc = mcconnachie.records.find(
    (record) => clean(record.Name).toLowerCase() === target.mcconnachieName.toLowerCase(),
  );
  const cf4 = cosmicflowsByPgc.get(target.pgc);
  const ned = nedById.get(target.id);
  if (!mc) throw new Error(`McConnachie record not found for ${target.mcconnachieName}`);

  const mcPosition = {
    raDegrees: raToDegrees(mc.RAJ2000),
    decDegrees: decToDegrees(mc.DEJ2000),
  };
  const cf4Position = cf4
    ? { raDegrees: numberOrNull(cf4.RAJ2000), decDegrees: numberOrNull(cf4.DEJ2000) }
    : null;
  const nedPosition = ned.record
    ? { raDegrees: numberOrNull(ned.record.ra), decDegrees: numberOrNull(ned.record.dec) }
    : null;

  return {
    id: target.id,
    identity: {
      mcconnachieName: clean(mc.Name),
      aliases: clean(mc.OName)
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
      simbadName: clean(mc.SimbadName) || null,
      pgc: target.pgc,
      nedPreferredName: ned.record?.prefname ?? null,
    },
    mcconnachie: {
      subgroup: clean(mc.SubG) || null,
      association: clean(mc.n_Name) || null,
      morphology: clean(mc.MType) || null,
      ...mcPosition,
      heliocentricDistanceKpc: numberOrNull(mc.D),
      distanceErrorPlusKpc: numberOrNull(mc.E_D),
      distanceErrorMinusKpc: numberOrNull(mc.e_D),
      heliocentricVelocityKmS: numberOrNull(mc.HRV),
      halfLightRadiusArcmin: numberOrNull(mc.R1),
      positionAngleDegrees: numberOrNull(mc.PA),
      ellipticity: numberOrNull(mc.Ell),
    },
    cosmicflows4: cf4
      ? {
          pgc: numberOrNull(cf4.PGC),
          groupPrincipalPgc: numberOrNull(cf4["1PGC"]),
          tempelGroupId: numberOrNull(cf4.T17),
          ...cf4Position,
          cmbVelocityKmS: numberOrNull(cf4.Vcmb),
          distanceModulus: numberOrNull(cf4.DM),
          distanceModulusError: numberOrNull(cf4.e_DM),
          distanceMpc: distanceMpcFromModulus(numberOrNull(cf4.DM)),
          availableMethods: [
            ["snia", cf4.DMsnIa],
            ["tully-fisher", cf4.DMtf],
            ["fundamental-plane", cf4.DMfp],
            ["surface-brightness-fluctuation", cf4.DMsbf],
            ["snii", cf4.DMsnII],
            ["trgb", cf4.DMtrgb],
            ["cepheid", cf4.DMceph],
            ["maser", cf4.DMmas],
          ]
            .filter(([, value]) => numberOrNull(value) != null)
            .map(([method]) => method),
        }
      : null,
    ned: ned.record
      ? {
          preferredName: ned.record.prefname,
          ...nedPosition,
          redshift: numberOrNull(ned.record.z),
          redshiftFlag: clean(ned.record.zflag) || null,
          physicalType: clean(ned.record.ptype) || null,
          referenceCount: numberOrNull(ned.record.n_ref),
          redshiftMeasurementCount: numberOrNull(ned.record.n_zdf),
          redshiftIndependentDistanceCount: numberOrNull(ned.record.n_dist),
          diameterMeasurementCount: numberOrNull(ned.record.n_ddf),
        }
      : null,
    checks: {
      mcconnachieToNedArcsec: angularSeparationArcsec(mcPosition, nedPosition),
      cosmicflowsToNedArcsec: angularSeparationArcsec(cf4Position, nedPosition),
      distanceDifferencePercent:
        cf4 && numberOrNull(mc.D) != null && distanceMpcFromModulus(numberOrNull(cf4.DM)) != null
          ? percentDifference(numberOrNull(mc.D) / 1_000, distanceMpcFromModulus(Number(cf4.DM)))
          : null,
    },
  };
});

const structures = STRUCTURE_SAMPLE.map((target) => {
  const ned = nedById.get(target.id);
  return {
    id: target.id,
    query: target.nedTarget,
    recordsReturned: ned.recordsReturned,
    preferredName: ned.record?.prefname ?? null,
    physicalType: ned.record?.ptype ?? null,
    raDegrees: numberOrNull(ned.record?.ra),
    decDegrees: numberOrNull(ned.record?.dec),
    redshift: numberOrNull(ned.record?.z),
  };
});

const nedLvs = parseNedLvsMetadata(rawFiles.nedLvs);
const audit = {
  schemaVersion: 1,
  sample: {
    galaxies: comparisons.length,
    structures: structures.length,
    mcconnachieRows: mcconnachie.records.length,
    cosmicflowsRowsFound: [...cosmicflowsByPgc.values()].filter(Boolean).length,
    nedObjectsFound: [...nedById.values()].filter((entry) => entry.record).length,
  },
  sourceCoverage: {
    mcconnachie: completeness(mcconnachie.records, [
      "Name",
      "MType",
      "RAJ2000",
      "DEJ2000",
      "D",
      "E_D",
      "e_D",
      "HRV",
      "R1",
      "PA",
      "Ell",
      "SimbadName",
    ]),
    cosmicflows4Sample: completeness([...cosmicflowsByPgc.values()].filter(Boolean), [
      "PGC",
      "1PGC",
      "T17",
      "Vcmb",
      "DM",
      "e_DM",
      "RAJ2000",
      "DEJ2000",
    ]),
    nedApiSample: completeness(
      [...nedById.values()].flatMap((entry) => (entry.record ? [entry.record] : [])),
      ["prefname", "ra", "dec", "z", "zflag", "ptype", "n_ref", "n_dist", "n_ddf"],
    ),
  },
  nedLvs,
  comparisons,
  structures,
  decision: {
    broadBackbone:
      "NED-LVS is the broad upstream galaxy census candidate, but its ~1 GB mutable release must be imported into an immutable local snapshot rather than queried from the render loop.",
    localGroupAuthority:
      "McConnachie J/AJ/144/4 is the authority layer for Local Group membership, dwarf-galaxy distances, asymmetric uncertainties and structural parameters.",
    distanceEnrichment:
      "Cosmicflows-4 J/ApJ/944/94 supplies method-aware distance moduli and group identifiers; it enriches matched PGC identities and is not the sole identity catalogue.",
    identityAndVerification:
      "The current NED API supplies preferred names, positions, redshift method flags, physical types and literature counts for verification and provenance links.",
    crossmatchRule:
      "Cross-match by stable catalogue identifiers and verified sky position. Names are aliases only; ambiguous name-only joins are rejected.",
    radialCoordinateRule:
      "Prefer redshift-independent distance with uncertainty. Otherwise retain redshift and its frame/method without silently converting it into an exact 3D distance.",
  },
};

const sourceFiles = [
  ["mcconnachie-j-aj-144-4.tsv", rawFiles.mcconnachie],
  ["ned-lvs.html", rawFiles.nedLvs],
  ...rawFiles.cosmicflows.map(({ pgc, text }) => [`cosmicflows4-pgc-${pgc}.tsv`, text]),
  ...rawFiles.ned.map(({ id, text }) => [`ned-${id}.xml`, text]),
];

const manifest = {
  schemaVersion: 1,
  snapshotId: "extragalactic-source-pilot@2026-11-10+schema.1",
  generatedAt: new Date().toISOString(),
  purpose: "EXG-001 source-selection pilot; not a runtime galaxy catalogue",
  sources: [
    {
      id: "mcconnachie-local-group",
      catalogue: "J/AJ/144/4/catalog",
      url: MCCONNACHIE_URL,
      role: "Local Group membership, distances and structure",
    },
    {
      id: "cosmicflows-4",
      catalogue: "J/ApJ/944/94/table2",
      url: COSMICFLOWS_URL,
      query: `PGC in (${GALAXY_SAMPLE.map((target) => target.pgc).join(", ")})`,
      role: "Distance-method and group enrichment",
    },
    {
      id: "ned-api",
      url: NED_API_URL,
      query: "ConeSearchByTarget with RADIUS=0 for the named pilot objects",
      role: "Identity, redshift/type verification and provenance counts",
    },
    {
      id: "ned-lvs-metadata",
      url: NED_LVS_URL,
      role: "Backbone release/access/coverage evaluation; the ~1 GB FITS file is not vendored",
    },
  ],
  files: sourceFiles.map(([relativePath, text]) => ({
    cachePath: `.data-cache/extragalactic-source-pilot/raw/${relativePath}`,
    bytes: Buffer.byteLength(text),
    sha256: sha256(text),
  })),
  recordCounts: audit.sample,
};

await writeJson(path.join(OUTPUT_ROOT, "audit.json"), audit);
await writeJson(path.join(OUTPUT_ROOT, "manifest.json"), manifest);

console.log(
  `EXG-001 source pilot: ${audit.sample.mcconnachieRows} McConnachie rows, ` +
    `${audit.sample.cosmicflowsRowsFound}/${GALAXY_SAMPLE.length} CF4 matches, ` +
    `${audit.sample.nedObjectsFound}/${GALAXY_SAMPLE.length + STRUCTURE_SAMPLE.length} NED objects.`,
);
console.log(`Wrote ${path.relative(ROOT, OUTPUT_ROOT)}/audit.json and manifest.json`);

async function refreshRawSources() {
  const mcconnachie = await fetchText(MCCONNACHIE_URL, (body) =>
    body.includes("\nrecno\tSubG\tn_Name\tName\t"),
  );
  const nedLvs = await fetchText(NED_LVS_URL, (body) => body.includes("Download Latest NED-LVS"));
  await writeFile(path.join(RAW_ROOT, "mcconnachie-j-aj-144-4.tsv"), mcconnachie);
  await writeFile(path.join(RAW_ROOT, "ned-lvs.html"), nedLvs);

  for (const target of GALAXY_SAMPLE) {
    const url = `${COSMICFLOWS_URL}&PGC=${target.pgc}`;
    const text = await fetchText(url, (body) => body.includes("\nrecno\tPGC\t"));
    await writeFile(path.join(RAW_ROOT, `cosmicflows4-pgc-${target.pgc}.tsv`), text);
  }

  await Promise.all(
    [...GALAXY_SAMPLE, ...STRUCTURE_SAMPLE].map(async (target) => {
      const url = new URL(NED_API_URL);
      url.searchParams.set("TARGET", target.nedTarget);
      url.searchParams.set("RADIUS", "0");
      await writeFile(
        path.join(RAW_ROOT, `ned-${target.id}.xml`),
        await fetchText(
          url,
          (body) => body.includes('name="QUERY_STATUS"') && body.includes('<TABLE ID="conesearch"'),
        ),
      );
    }),
  );
}

async function verifyCommittedOutputs() {
  const audit = JSON.parse(await readFile(path.join(OUTPUT_ROOT, "audit.json"), "utf8"));
  const manifest = JSON.parse(await readFile(path.join(OUTPUT_ROOT, "manifest.json"), "utf8"));
  if (audit.schemaVersion !== 1 || manifest.schemaVersion !== 1) {
    throw new Error("Unsupported EXG-001 pilot schema version");
  }
  if (
    audit.sample.mcconnachieRows !== manifest.recordCounts.mcconnachieRows ||
    audit.sample.cosmicflowsRowsFound !== manifest.recordCounts.cosmicflowsRowsFound ||
    audit.sample.nedObjectsFound !== manifest.recordCounts.nedObjectsFound
  ) {
    throw new Error("EXG-001 pilot audit and manifest counts disagree");
  }
  if (manifest.files.some((file) => !/^[a-f0-9]{64}$/.test(file.sha256))) {
    throw new Error("EXG-001 pilot manifest contains an invalid SHA-256");
  }
  console.log(
    `Verified EXG-001 source pilot: ${audit.sample.mcconnachieRows} McConnachie rows, ` +
      `${audit.sample.cosmicflowsRowsFound} CF4 matches, ${audit.sample.nedObjectsFound} NED objects.`,
  );
}

async function loadRawSources() {
  const read = (name) => readFile(path.join(RAW_ROOT, name), "utf8");
  try {
    return {
      mcconnachie: await read("mcconnachie-j-aj-144-4.tsv"),
      nedLvs: await read("ned-lvs.html"),
      cosmicflows: await Promise.all(
        GALAXY_SAMPLE.map(async ({ pgc }) => ({
          pgc,
          text: await read(`cosmicflows4-pgc-${pgc}.tsv`),
        })),
      ),
      ned: await Promise.all(
        [...GALAXY_SAMPLE, ...STRUCTURE_SAMPLE].map(async ({ id }) => ({
          id,
          text: await read(`ned-${id}.xml`),
        })),
      ),
    };
  } catch (error) {
    if (error?.code === "ENOENT" && !REFRESH) {
      throw new Error(
        "Pilot fixture is missing. Run with --refresh to download the source samples.",
        { cause: error },
      );
    }
    throw error;
  }
}

async function fetchText(url, validate = () => true) {
  let lastError;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": "talk-to-stars-exg001-source-pilot/1.0" },
      });
      if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
      const text = await response.text();
      if (!validate(text)) throw new Error(`${url} returned an incomplete catalogue response`);
      return text;
    } catch (error) {
      lastError = error;
      if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, attempt * 500));
    }
  }
  throw lastError;
}

function parseVizierTsv(text) {
  const lines = text.split(/\r?\n/);
  const headerIndex = lines.findIndex(
    (line) => !line.startsWith("#") && line.includes("\t") && line.trim().length > 0,
  );
  if (headerIndex < 0) throw new Error("VizieR TSV header not found");
  const headers = lines[headerIndex].split("\t").map((value) => value.trim());
  const separatorIndex = lines.findIndex(
    (line, index) => index > headerIndex && /^[-\t ]+$/.test(line) && line.includes("-"),
  );
  if (separatorIndex < 0) throw new Error("VizieR TSV separator not found");
  const records = lines
    .slice(separatorIndex + 1)
    .filter((line) => line.trim() && !line.startsWith("#"))
    .map((line) => {
      const values = line.split("\t");
      return Object.fromEntries(headers.map((header, index) => [header, clean(values[index])]));
    });
  return { headers, records };
}

function parseNedVotable(xml) {
  const fields = [...xml.matchAll(/<FIELD\s+[^>]*ID="([^"]+)"[^>]*>/g)].map((match) => match[1]);
  const rowMatch = xml.match(/<TR>([\s\S]*?)<\/TR>/);
  const values = rowMatch
    ? [...rowMatch[1].matchAll(/<TD>([\s\S]*?)<\/TD>/g)].map((match) => decodeXml(match[1]))
    : [];
  const returned = Number(
    xml.match(/name="RECORDS_RETURNED"[^>]*value="(\d+)"/)?.[1] ?? (values.length > 0 ? 1 : 0),
  );
  return {
    recordsReturned: returned,
    record:
      values.length > 0
        ? Object.fromEntries(fields.map((field, index) => [field, values[index]]))
        : null,
  };
}

function parseNedLvsMetadata(html) {
  return {
    releaseDate: html.match(/Download Latest NED-LVS \(([^)]+)\)/)?.[1] ?? null,
    downloadSize: html.match(/\(~([^<]+) FITS table\)/)?.[1]?.trim() ?? null,
    downloadPath:
      html.match(/window\.open\('([^']+)'[^)]*\)[\s\S]{0,200}Download Latest/)?.[1] ?? null,
    coverageMpc: 1_000,
    statedObjectCount: "over 2 million",
    completenessNotes: {
      below30Mpc: "roughly 100% relative to NIR luminosity",
      at300Mpc: "roughly 70% relative to NIR luminosity",
      brightGalaxiesTo400Mpc: "roughly 100% for >L* galaxies",
    },
    mutable: true,
  };
}

function completeness(records, fields) {
  return Object.fromEntries(
    fields.map((field) => {
      const present = records.filter((record) => clean(record[field]) !== "").length;
      return [
        field,
        { present, total: records.length, fraction: records.length ? present / records.length : 0 },
      ];
    }),
  );
}

function angularSeparationArcsec(left, right) {
  if (
    !left ||
    !right ||
    Object.values(left).some((value) => value == null) ||
    Object.values(right).some((value) => value == null)
  ) {
    return null;
  }
  const degrees = Math.PI / 180;
  const ra1 = left.raDegrees * degrees;
  const ra2 = right.raDegrees * degrees;
  const dec1 = left.decDegrees * degrees;
  const dec2 = right.decDegrees * degrees;
  const cosine =
    Math.sin(dec1) * Math.sin(dec2) + Math.cos(dec1) * Math.cos(dec2) * Math.cos(ra1 - ra2);
  return (Math.acos(Math.min(1, Math.max(-1, cosine))) / degrees) * 3_600;
}

function percentDifference(left, right) {
  return (Math.abs(left - right) / ((Math.abs(left) + Math.abs(right)) / 2)) * 100;
}

function distanceMpcFromModulus(modulus) {
  return modulus == null ? null : 10 ** ((modulus - 25) / 5);
}

function raToDegrees(value) {
  const [hours, minutes, seconds] = clean(value).split(/\s+/).map(Number);
  return (hours + minutes / 60 + seconds / 3_600) * 15;
}

function decToDegrees(value) {
  const parts = clean(value).split(/\s+/).map(Number);
  const sign = String(value).trim().startsWith("-") ? -1 : 1;
  return sign * (Math.abs(parts[0]) + parts[1] / 60 + parts[2] / 3_600);
}

function numberOrNull(value) {
  const normalized = clean(value);
  if (!normalized) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function clean(value) {
  return String(value ?? "").trim();
}

function decodeXml(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .trim();
}

function sha256(text) {
  return createHash("sha256").update(text).digest("hex");
}

async function writeJson(filePath, value) {
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`);
}
