import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VIRGO_PATH = path.join(ROOT, ".data-cache/virgo-vcc.tsv");
const FORNAX_PATH = path.join(ROOT, ".data-cache/fornax-fcc.tsv");
const OUTPUT_PATH = path.join(
  ROOT,
  "src/features/extragalactic/data/clusterScaleCatalog.snapshot.json",
);
const REBUILD = process.argv.includes("--rebuild");

const CLUSTERS = {
  virgo: {
    id: "virgo-cluster",
    name: "Virgo Cluster",
    meanDistanceMpc: 16.5,
    catalogue: "J/AJ/90/1681/vcc",
    title: "Virgo Cluster Catalog",
    sourceUrl: "https://cdsarc.cds.unistra.fr/viz-bin/cat/J/AJ/90/1681",
    catalogueDoi: "10.26093/cds/vizier.50901681",
    publicationBibcode: "1985AJ.....90.1681B",
    magnitudeLimit: 12.5,
  },
  fornax: {
    id: "fornax-cluster",
    name: "Fornax Cluster",
    meanDistanceMpc: 20,
    catalogue: "VII/180/p2tbl2",
    title: "Fornax Cluster Catalog · likely members",
    sourceUrl: "https://cdsarc.cds.unistra.fr/viz-bin/cat/VII/180",
    catalogueDoi: "10.26093/cds/vizier.7180",
    publicationBibcode: "1989AJ.....98..367F",
    magnitudeLimit: 12.5,
  },
};

if (!REBUILD) {
  await verifySnapshot();
  process.exit(0);
}

const virgoText = await readFile(VIRGO_PATH, "utf8");
const fornaxText = await readFile(FORNAX_PATH, "utf8");
const virgoRows = parseVizierTsv(virgoText).records;
const fornaxRows = parseVizierTsv(fornaxText).records;

const records = [
  ...virgoRows
    .filter(
      (row) =>
        text(row.Memb) === "M" &&
        numberOrNull(row.BT) != null &&
        Number(row.BT) <= CLUSTERS.virgo.magnitudeLimit,
    )
    .map((row) => normalizeVirgo(row)),
  ...fornaxRows
    .filter(
      (row) =>
        text(row.Mem) === "1" &&
        numberOrNull(row.BTmag) != null &&
        Number(row.BTmag) <= CLUSTERS.fornax.magnitudeLimit,
    )
    .map((row) => normalizeFornax(row)),
].sort((left, right) => left.clusterId.localeCompare(right.clusterId) || left.id.localeCompare(right.id));

assertUnique(records.map((record) => record.id));
const retrievedAt = virgoText.match(/^#\s*Date:\s*([^[]+)/m)?.[1]?.trim() ?? null;
const snapshot = {
  schemaVersion: 1,
  snapshotId: `nearby-cluster-scale@${retrievedAt?.slice(0, 10) ?? "unknown"}+schema.1`,
  generatedAt: retrievedAt,
  scope: {
    frame: "heliocentric ICRS",
    name: "Galaxy cluster scale",
    rule:
      "Bright high-confidence VCC/FCC members; catalogue directions are retained and cluster mean distance is used only as an explicitly unresolved display plane.",
  },
  clusters: Object.fromEntries(
    Object.entries(CLUSTERS).map(([key, cluster]) => [
      key,
      {
        ...cluster,
        retrievedAt,
        sha256: sha256(key === "virgo" ? virgoText : fornaxText),
      },
    ]),
  ),
  summary: {
    records: records.length,
    byCluster: Object.fromEntries(
      Object.values(CLUSTERS).map((cluster) => [
        cluster.id,
        records.filter((record) => record.clusterId === cluster.id).length,
      ]),
    ),
  },
  records,
};

await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
await writeFile(OUTPUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(`Built ${path.relative(ROOT, OUTPUT_PATH)}: ${records.length} bright cluster members.`);

async function verifySnapshot() {
  const snapshot = JSON.parse(await readFile(OUTPUT_PATH, "utf8"));
  if (snapshot.schemaVersion !== 1) throw new Error("Unsupported cluster-scale schema version");
  if (snapshot.records.length !== snapshot.summary.records) {
    throw new Error("Cluster-scale snapshot record count does not match its summary");
  }
  assertUnique(snapshot.records.map((record) => record.id));
  for (const record of snapshot.records) validateRecord(record);
  for (const source of Object.values(snapshot.clusters)) {
    if (!/^[a-f0-9]{64}$/.test(source.sha256)) {
      throw new Error(`Cluster source ${source.catalogue} has an invalid SHA-256`);
    }
  }
  console.log(`Verified cluster-scale snapshot: ${snapshot.records.length} bright members.`);
}

function normalizeVirgo(row) {
  const vcc = Number(row.VCC);
  const alias = nullableText(row.ID);
  return normalize({
    id: `vcc-${vcc}`,
    name: alias && !/^\(R\)|^-/.test(alias) && alias !== "0" ? alias : `VCC ${vcc}`,
    aliases: [`VCC ${vcc}`, alias].filter(Boolean),
    cluster: CLUSTERS.virgo,
    ra: row["_RA.icrs"],
    dec: row["_DE.icrs"],
    morphology: row.MType,
    apparentBMagnitude: row.BT,
    heliocentricVelocityKmS: row.HRV,
    membership: "certain VCC member (M)",
  });
}

function normalizeFornax(row) {
  const fcc = Number(row.FCC);
  const aliases = text(row.Names).split(",").map((value) => value.trim()).filter(Boolean);
  return normalize({
    id: `fcc-${fcc}`,
    name: aliases[0] ?? `FCC ${fcc}`,
    aliases: [`FCC ${fcc}`, ...aliases],
    cluster: CLUSTERS.fornax,
    ra: row["_RA.icrs"],
    dec: row["_DE.icrs"],
    morphology: row.MType,
    apparentBMagnitude: row.BTmag,
    heliocentricVelocityKmS: row.Vhel,
    membership: "definite FCC member (class 1)",
  });
}

function normalize(input) {
  return {
    id: input.id,
    name: input.name,
    aliases: [...new Set(input.aliases.filter(Boolean))],
    clusterId: input.cluster.id,
    clusterName: input.cluster.name,
    astrometry: {
      frame: "ICRS",
      epoch: "J2000",
      raDegrees: raToDegrees(input.ra),
      decDegrees: decToDegrees(input.dec),
    },
    radialCoordinate: {
      kind: "cluster-mean-plane",
      distanceMpc: input.cluster.meanDistanceMpc,
      exactIndividualDepth: false,
      note: `${input.cluster.name} mean distance; not an individual galaxy distance`,
    },
    membership: input.membership,
    morphology: nullableText(input.morphology),
    photometry: { apparentBMagnitude: requiredNumber(input.apparentBMagnitude) },
    kinematics: { heliocentricVelocityKmS: numberOrNull(input.heliocentricVelocityKmS) },
    provenance: { catalogue: input.cluster.catalogue },
  };
}

function validateRecord(record) {
  if (!record.id || !record.name) throw new Error("Cluster member has no identity");
  if (record.radialCoordinate.kind !== "cluster-mean-plane" || record.radialCoordinate.exactIndividualDepth) {
    throw new Error(`Cluster member ${record.id} fabricates individual depth`);
  }
  if (!(record.astrometry.raDegrees >= 0 && record.astrometry.raDegrees < 360)) {
    throw new Error(`Cluster member ${record.id} has invalid RA`);
  }
  if (!(record.astrometry.decDegrees >= -90 && record.astrometry.decDegrees <= 90)) {
    throw new Error(`Cluster member ${record.id} has invalid Dec`);
  }
}

function parseVizierTsv(input) {
  const lines = input.split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => /^recno\t/.test(line));
  if (headerIndex < 0) throw new Error("VizieR TSV header not found");
  const headers = lines[headerIndex].split("\t").map((value) => value.trim());
  const records = lines
    .slice(headerIndex + 3)
    .filter((line) => /^\s*\d+\t/.test(line))
    .map((line) => {
      const values = line.split("\t");
      return Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]));
    });
  return { records };
}

function raToDegrees(value) {
  const [hours, minutes, seconds] = text(value).split(/\s+/).map(Number);
  return (hours + minutes / 60 + seconds / 3600) * 15;
}

function decToDegrees(value) {
  const raw = text(value);
  const sign = raw.startsWith("-") ? -1 : 1;
  const [degrees, minutes, seconds] = raw.replace(/^[+-]/, "").split(/\s+/).map(Number);
  return sign * (degrees + minutes / 60 + seconds / 3600);
}

function assertUnique(values) {
  if (new Set(values).size !== values.length) throw new Error("Cluster member IDs are not unique");
}

function requiredNumber(value) {
  const result = numberOrNull(value);
  if (result == null) throw new Error("Required cluster value is missing");
  return result;
}

function numberOrNull(value) {
  const normalized = text(value);
  if (!normalized) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function nullableText(value) {
  return text(value) || null;
}

function text(value) {
  return String(value ?? "").trim();
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}
