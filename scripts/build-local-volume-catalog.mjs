import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CATALOGUE_PATH = path.join(ROOT, ".data-cache/ungc-catalog.tsv");
const DISTANCES_PATH = path.join(ROOT, ".data-cache/ungc-distances.tsv");
const OUTPUT_PATH = path.join(
  ROOT,
  "src/features/extragalactic/data/localVolumeCatalog.snapshot.json",
);
const REBUILD = process.argv.includes("--rebuild");
const MAX_DISTANCE_MPC = 8;

if (!REBUILD) {
  await verifySnapshot();
  process.exit(0);
}

const catalogueText = await readFile(CATALOGUE_PATH, "utf8");
const distancesText = await readFile(DISTANCES_PATH, "utf8");
const catalogue = parseVizierTsv(catalogueText);
const adoptedDistances = new Map(
  parseVizierTsv(distancesText)
    .records.filter((record) => numberOrNull(record.C) === 1)
    .map((record) => [text(record.Name), record]),
);

const records = catalogue.records
  .filter((record) => {
    const distanceMpc = numberOrNull(record.Dist);
    return distanceMpc != null && distanceMpc > 0 && distanceMpc <= MAX_DISTANCE_MPC;
  })
  .map((record) => normalizeRecord(record, adoptedDistances.get(text(record.Name)) ?? null))
  .sort((left, right) => left.id.localeCompare(right.id));

assertUnique(
  records.map((record) => record.id),
  "runtime IDs",
);
assertUnique(
  records.map((record) => record.name),
  "UNGC names",
);

const retrievedAt = catalogueText.match(/^#\s*Date:\s*([^[]+)/m)?.[1]?.trim() ?? null;
const snapshot = {
  schemaVersion: 1,
  snapshotId: `ungc-local-volume@${retrievedAt?.slice(0, 10) ?? "unknown"}+schema.1`,
  generatedAt: retrievedAt,
  boundary: {
    frame: "heliocentric ICRS",
    maximumDistanceMpc: MAX_DISTANCE_MPC,
    rule: "0 < UNGC Dist <= 8 Mpc; no redshift-derived radial coordinates",
  },
  sources: {
    catalogue: {
      catalogue: "J/AJ/145/101/catalog",
      title: "Updated Nearby Galaxy Catalog",
      sourceUrl: "https://cdsarc.cds.unistra.fr/viz-bin/cat/J/AJ/145/101",
      catalogueDoi: "10.26093/cds/vizier.51450101",
      publicationBibcode: "2013AJ....145..101K",
      retrievedAt,
      sha256: sha256(catalogueText),
    },
    distances: {
      catalogue: "J/AJ/145/101/table6",
      title: "UNGC distance measurements",
      sourceUrl: "https://vizier.cds.unistra.fr/viz-bin/VizieR-3?-source=J/AJ/145/101/table6",
      retrievedAt: distancesText.match(/^#\s*Date:\s*([^[]+)/m)?.[1]?.trim() ?? null,
      sha256: sha256(distancesText),
    },
  },
  environmentPolicy: {
    groupMember:
      "Theta1 >= 0 with a named main disturber is exposed as a dominant-neighbour association, not as a dynamically proven group catalogue.",
    field:
      "Theta1 < 0 is exposed as field/isolated context; the named main disturber remains the strongest catalogue neighbour.",
    unknown: "Missing Theta1 or main-disturber data is not assigned to a group.",
  },
  summary: summarize(records),
  records,
};

await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
await writeFile(OUTPUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(
  `Built ${path.relative(ROOT, OUTPUT_PATH)}: ${records.length} galaxies within ${MAX_DISTANCE_MPC} Mpc.`,
);

async function verifySnapshot() {
  const snapshot = JSON.parse(await readFile(OUTPUT_PATH, "utf8"));
  if (snapshot.schemaVersion !== 1) throw new Error("Unsupported Local Volume schema version");
  if (snapshot.boundary.maximumDistanceMpc !== MAX_DISTANCE_MPC) {
    throw new Error("Local Volume snapshot has the wrong distance boundary");
  }
  if (snapshot.records.length !== snapshot.summary.records) {
    throw new Error("Local Volume snapshot record count does not match its summary");
  }
  assertUnique(
    snapshot.records.map((record) => record.id),
    "runtime IDs",
  );
  snapshot.records.forEach(validateRecord);
  if (JSON.stringify(summarize(snapshot.records)) !== JSON.stringify(snapshot.summary)) {
    throw new Error("Local Volume snapshot summary is stale");
  }
  for (const source of Object.values(snapshot.sources)) {
    if (!/^[a-f0-9]{64}$/.test(source.sha256)) {
      throw new Error(`Local Volume source ${source.catalogue} has an invalid SHA-256`);
    }
  }
  console.log(
    `Verified Local Volume snapshot: ${snapshot.summary.records} galaxies, ` +
      `${snapshot.summary.withDistanceUncertainty} with published distance uncertainty.`,
  );
}

function normalizeRecord(record, adoptedDistance) {
  const name = text(record.Name);
  const distanceMpc = requiredNumber(record.Dist, `${name} distance`);
  const distanceModulus = numberOrNull(adoptedDistance?.DM);
  const distanceModulusError = numberOrNull(adoptedDistance?.e_DM);
  const distanceParsecs = distanceMpc * 1_000_000;
  const uncertaintyParsecs =
    distanceModulusError == null
      ? null
      : distanceParsecs * (Math.log(10) / 5) * distanceModulusError;
  const theta1 = numberOrNull(record.Ti1);
  const mainDisturber = nullableText(record.MD);
  const linearMajorKpc = numberOrNull(record.A26);
  const angularMajorArcminutes = numberOrNull(record.a26);

  return {
    id: `ungc-${slug(name)}`,
    name,
    aliases: unique([nullableText(record.SimbadName), nullableText(record.NEDname)]).filter(
      (value) => value && value.toLowerCase() !== name.toLowerCase(),
    ),
    astrometry: {
      frame: "ICRS",
      epoch: "J2000",
      raDegrees: raToDegrees(record.RAJ2000),
      decDegrees: decToDegrees(record.DEJ2000),
      centreDefinition: "UNGC catalogue position",
    },
    radialCoordinate: {
      kind: "direct-distance",
      distanceParsecs,
      distanceMpc,
      method: nullableText(adoptedDistance?.n_DM) ?? nullableText(record.f_Dist),
      distanceModulus,
      distanceModulusError,
      uncertaintyPlusParsecs: uncertaintyParsecs,
      uncertaintyMinusParsecs: uncertaintyParsecs,
      referenceCode: nullableText(adoptedDistance?.r_DM),
    },
    environment: {
      kind:
        theta1 == null || mainDisturber == null
          ? "unknown"
          : theta1 >= 0
            ? "dominant-neighbour-association"
            : "field",
      mainDisturber,
      tidalIndexTheta1: theta1,
      tidalIndexTheta5: numberOrNull(record.Ti5),
      densityIndexThetaJ: numberOrNull(record.Tij),
      basis: "UNGC main disturber and tidal index Theta1",
    },
    classification: {
      tType: numberOrNull(record.TT),
      dwarfMorphology: nullableText(record.Mcl),
      dwarfSurfaceBrightnessClass: nullableText(record.Tdw),
    },
    morphology: {
      angularMajorArcminutes,
      axisRatio: numberOrNull(record["b/a"]),
      linearMajorKpc,
      inclinationDegrees: numberOrNull(record.i),
      positionAngleDegrees: null,
      extentDefinition:
        linearMajorKpc == null
          ? "symbolic marker; UNGC linear diameter unavailable"
          : "UNGC Holmberg diameter A26; position angle unavailable",
    },
    photometry: {
      apparentBMagnitude: numberOrNull(record.Bmag),
      absoluteBMagnitude: numberOrNull(record.BMag),
      meanBSurfaceBrightnessMagArcsec2: numberOrNull(record["<Bmu>"]),
    },
    gas: {
      hiLineMagnitude: numberOrNull(record.HImag),
      hiLineWidthKmS: numberOrNull(record.W50),
      logHiMassSolar: numberOrNull(record.MHI),
    },
    kinematics: {
      heliocentricRadialVelocityKmS: numberOrNull(record.HRV),
      localGroupRadialVelocityKmS: numberOrNull(record.Vlg),
      rotationAmplitudeKmS: numberOrNull(record.vAmp),
    },
    provenance: {
      catalogue: "J/AJ/145/101/catalog",
      sourceRecordNumber: numberOrNull(record.recno),
      distanceCatalogue: adoptedDistance ? "J/AJ/145/101/table6" : null,
    },
  };
}

function validateRecord(record) {
  if (!record.id || !record.name) throw new Error("Local Volume record has no identity");
  if (
    !Number.isFinite(record.astrometry.raDegrees) ||
    record.astrometry.raDegrees < 0 ||
    record.astrometry.raDegrees >= 360 ||
    !Number.isFinite(record.astrometry.decDegrees) ||
    record.astrometry.decDegrees < -90 ||
    record.astrometry.decDegrees > 90
  ) {
    throw new Error(`Local Volume record ${record.id} has an invalid ICRS direction`);
  }
  if (
    !(record.radialCoordinate.distanceMpc > 0) ||
    record.radialCoordinate.distanceMpc > MAX_DISTANCE_MPC
  ) {
    throw new Error(`Local Volume record ${record.id} is outside the L6 boundary`);
  }
  if (record.morphology.positionAngleDegrees != null) {
    throw new Error(`Local Volume record ${record.id} fabricates an unavailable position angle`);
  }
}

function summarize(records) {
  return {
    records: records.length,
    minimumDistanceMpc: Math.min(...records.map((record) => record.radialCoordinate.distanceMpc)),
    maximumDistanceMpc: Math.max(...records.map((record) => record.radialCoordinate.distanceMpc)),
    withDistanceUncertainty: records.filter(
      (record) => record.radialCoordinate.uncertaintyPlusParsecs != null,
    ).length,
    environment: Object.fromEntries(
      ["dominant-neighbour-association", "field", "unknown"].map((kind) => [
        kind,
        records.filter((record) => record.environment.kind === kind).length,
      ]),
    ),
    distanceMethod: countBy(
      records,
      (record) => record.radialCoordinate.method ?? "unpublished-method",
    ),
    withLinearDiameter: records.filter((record) => record.morphology.linearMajorKpc != null).length,
    withAbsoluteBMagnitude: records.filter((record) => record.photometry.absoluteBMagnitude != null)
      .length,
  };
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

function parseVizierTsv(input) {
  const lines = input.split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => /^recno\tName\t/.test(line));
  if (headerIndex < 0) throw new Error("VizieR TSV header not found");
  const headers = lines[headerIndex].split("\t").map((value) => value.trim());
  const records = [];
  for (const line of lines.slice(headerIndex + 3)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const values = line.split("\t");
    if (!/^\s*\d+\s*$/.test(values[0] ?? "")) continue;
    records.push(Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
  }
  return { headers, records };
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

function requiredNumber(value, label) {
  const number = numberOrNull(value);
  if (number == null) throw new Error(`Missing ${label}`);
  return number;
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

function unique(values) {
  return [...new Set(values)];
}

function assertUnique(values, label) {
  if (new Set(values).size !== values.length) {
    throw new Error(`Local Volume snapshot contains duplicate ${label}`);
  }
}

function slug(value) {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}
