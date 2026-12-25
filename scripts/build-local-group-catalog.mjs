import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_PATH = path.join(
  ROOT,
  ".data-cache/extragalactic-source-pilot/raw/mcconnachie-j-aj-144-4.tsv",
);
const OUTPUT_PATH = path.join(
  ROOT,
  "src/features/extragalactic/data/localGroupCatalog.snapshot.json",
);
const REBUILD = process.argv.includes("--rebuild");

if (!REBUILD) {
  await verifySnapshot();
  process.exit(0);
}

const sourceText = await readFile(SOURCE_PATH, "utf8");
const parsed = parseVizierTsv(sourceText);
const records = parsed.records
  .map(normalizeRecord)
  .sort((left, right) => left.id.localeCompare(right.id));
const retrievedAt = sourceText.match(/^#\s*Date:\s*([^[]+)/m)?.[1]?.trim() ?? null;
const sourceSha256 = sha256(sourceText);
const summary = summarize(records);
const snapshot = {
  schemaVersion: 1,
  snapshotId: `mcconnachie-local-group@${retrievedAt?.slice(0, 10) ?? "unknown"}+schema.1`,
  generatedAt: retrievedAt,
  sources: {
    mcconnachie: {
      catalogue: "J/AJ/144/4/catalog",
      title: "Observed properties of dwarf galaxies in and around the Local Group",
      sourceUrl: "https://cdsarc.cds.unistra.fr/viz-bin/cat/J/AJ/144/4",
      catalogueDoi: "10.26093/cds/vizier.51440004",
      publicationBibcode: "2012AJ....144....4M",
      retrievedAt,
      sha256: sourceSha256,
      coordinateFrame: "ICRS",
      coordinateEpoch: "J2000",
    },
  },
  radialCoordinatePolicy: {
    directDistance: "Published heliocentric catalogue distance with asymmetric uncertainty.",
    missing: "Direction-only record; no exact XYZ position may be generated.",
    redshiftConversion: "Not used for this Local Group snapshot.",
  },
  summary,
  records,
};

await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
await writeFile(OUTPUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(
  `Built ${path.relative(ROOT, OUTPUT_PATH)}: ${summary.records} records, ` +
    `${summary.radialCoordinate["direct-distance"]} direct distances, ` +
    `${summary.radialCoordinate.missing} direction-only.`,
);

async function verifySnapshot() {
  const snapshot = JSON.parse(await readFile(OUTPUT_PATH, "utf8"));
  if (snapshot.schemaVersion !== 1) throw new Error("Unsupported Local Group schema version");
  if (snapshot.records.length !== snapshot.summary.records) {
    throw new Error("Local Group snapshot record count does not match its summary");
  }
  if (new Set(snapshot.records.map((record) => record.id)).size !== snapshot.records.length) {
    throw new Error("Local Group snapshot contains duplicate IDs");
  }
  snapshot.records.forEach(validateRecord);
  if (!/^[a-f0-9]{64}$/.test(snapshot.sources.mcconnachie.sha256)) {
    throw new Error("Local Group snapshot source SHA-256 is invalid");
  }
  const summary = summarize(snapshot.records);
  if (JSON.stringify(summary) !== JSON.stringify(snapshot.summary)) {
    throw new Error("Local Group snapshot summary is stale");
  }
  console.log(
    `Verified Local Group snapshot: ${summary.records} records, ` +
      `${summary.radialCoordinate["direct-distance"]} direct distances.`,
  );
}

function validateRecord(record) {
  if (!record.id || !record.name) throw new Error("Local Group record has no stable identity");
  if (
    !Number.isFinite(record.astrometry.raDegrees) ||
    record.astrometry.raDegrees < 0 ||
    record.astrometry.raDegrees >= 360 ||
    !Number.isFinite(record.astrometry.decDegrees) ||
    record.astrometry.decDegrees < -90 ||
    record.astrometry.decDegrees > 90
  ) {
    throw new Error(`Local Group record ${record.id} has an invalid ICRS direction`);
  }
  if (
    record.radialCoordinate.kind === "direct-distance" &&
    !(record.radialCoordinate.distanceParsecs > 0)
  ) {
    throw new Error(`Local Group record ${record.id} has an invalid direct distance`);
  }
  if (
    record.radialCoordinate.kind === "missing" &&
    record.radialCoordinate.distanceParsecs != null
  ) {
    throw new Error(`Local Group record ${record.id} has a fabricated missing distance`);
  }
}

function normalizeRecord(record) {
  const name = text(record.Name);
  const distanceKpc = numberOrNull(record.D);
  const distanceErrorPlusKpc = numberOrNull(record.E_D);
  const distanceErrorMinusKpc = numberOrNull(record.e_D);
  const aliases = unique([
    ...text(record.OName)
      .split(",")
      .map((value) => value.trim()),
    text(record.SimbadName),
  ]).filter((value) => value && value.toLowerCase() !== name.toLowerCase());
  const distanceKind = distanceKpc == null ? "missing" : "direct-distance";

  return {
    id: `mcconnachie-${slug(name)}`,
    name,
    aliases,
    identifiers: {
      simbadName: nullableText(record.SimbadName),
      pgc: null,
      nedPreferredName: null,
    },
    membership: {
      subgroup: normalizeSubgroup(record.SubG),
      association: normalizeAssociation(record.n_Name),
      rawSubgroup: nullableText(record.SubG),
      rawAssociationFlag: nullableText(record.n_Name),
    },
    classification: {
      morphology: nullableText(record.MType),
      hasSurroundingStream: text(record.S) === "h",
    },
    astrometry: {
      frame: "ICRS",
      epoch: "J2000",
      raDegrees: raToDegrees(record.RAJ2000),
      decDegrees: decToDegrees(record.DEJ2000),
      centreDefinition: "McConnachie catalogue position",
    },
    radialCoordinate: {
      kind: distanceKind,
      distanceParsecs: distanceKpc == null ? null : distanceKpc * 1_000,
      uncertaintyPlusParsecs: distanceErrorPlusKpc == null ? null : distanceErrorPlusKpc * 1_000,
      uncertaintyMinusParsecs: distanceErrorMinusKpc == null ? null : distanceErrorMinusKpc * 1_000,
      distanceModulus: numberOrNull(record["(m-M)"]),
      distanceModulusErrorPlus: numberOrNull(record["E_(m-M)"]),
      distanceModulusErrorMinus: numberOrNull(record["e_(m-M)"]),
      qualityFlag: nullableText(record.u_D) ?? nullableText(record["u_(m-M)"]),
      method: distanceKind === "direct-distance" ? "published-catalogue-distance" : null,
      referenceCode: nullableText(record.Ref2),
    },
    kinematics: {
      heliocentricRadialVelocityKmS: numberOrNull(record.HRV),
      heliocentricRadialVelocityErrorKmS: numberOrNull(record.e_HRV),
      heliocentricRadialVelocityFlag: nullableText(record.f_HRV),
      localGroupDistanceKpc: numberOrNull(record["D(LG)"]),
      localGroupVelocityKmS: numberOrNull(record["V(LG)"]),
    },
    morphology: {
      halfLightRadiusArcmin: numberOrNull(record.R1),
      halfLightRadiusParsecs: numberOrNull(record.R2),
      positionAngleDegrees: numberOrNull(record.PA),
      positionAngleErrorDegrees: numberOrNull(record.e_PA),
      ellipticity: numberOrNull(record.Ell),
      ellipticityError: numberOrNull(record.e_Ell),
    },
    photometry: {
      apparentVMagnitude: numberOrNull(record.Vmag),
      absoluteVMagnitude: numberOrNull(record.VMag),
      centralSurfaceBrightnessVMagArcsec2: numberOrNull(record.muV),
      meanSurfaceBrightnessWithinHalfLightVMagArcsec2: numberOrNull(record.muEff),
    },
    gas: {
      hiMassSolar: numberOrNull(record["M.HI"]),
      hiMassFlag: nullableText(record["f_M.HI"]),
      hiVelocityDispersionKmS: numberOrNull(record.sigHI),
      hiVelocityDispersionErrorKmS: numberOrNull(record.e_sigHI),
      hiRotationVelocityKmS: numberOrNull(record["v.HI"]),
      hiRotationVelocityErrorKmS: numberOrNull(record["e_v.HI"]),
    },
    stellarPopulation: {
      stellarMassSolar: numberOrNull(record.Mass),
      meanMetallicityFeH: numberOrNull(record["[Fe/H]"]),
      meanMetallicityError: numberOrNull(record["e_[Fe/H]"]),
      metallicityMethod: nullableText(record.Meth),
    },
    provenance: {
      catalogue: "J/AJ/144/4/catalog",
      sourceRecordNumber: numberOrNull(record.recno),
      referenceCodes: {
        identityAndPosition: nullableText(record.Ref1),
        distanceAndVelocity: nullableText(record.Ref2),
        luminosityAndStructure: nullableText(record.Ref3),
        massAndKinematics: nullableText(record.Ref4),
        metallicity: nullableText(record.Ref5),
      },
      notes: {
        identity: nullableText(record.Com1),
        luminosityAndStructure: nullableText(record.Com3),
        massAndKinematics: nullableText(record.Com4),
        metallicity: nullableText(record.Com5),
      },
    },
  };
}

function summarize(records) {
  return {
    records: records.length,
    radialCoordinate: countBy(records, (record) => record.radialCoordinate.kind),
    subgroup: countBy(records, (record) => record.membership.subgroup),
    association: countBy(records, (record) => record.membership.association),
    withDistanceUncertainty: records.filter(
      (record) =>
        record.radialCoordinate.uncertaintyPlusParsecs != null &&
        record.radialCoordinate.uncertaintyMinusParsecs != null,
    ).length,
    withPositionAngle: records.filter((record) => record.morphology.positionAngleDegrees != null)
      .length,
    withEllipticity: records.filter((record) => record.morphology.ellipticity != null).length,
    withHiMass: records.filter((record) => record.gas.hiMassSolar != null).length,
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

function normalizeSubgroup(value) {
  const normalized = text(value);
  if (normalized === "MW") return "milky-way";
  if (normalized === "M31") return "andromeda";
  return "rest";
}

function normalizeAssociation(value) {
  const normalized = text(value);
  if (normalized === "G") return "milky-way";
  if (normalized === "A") return "andromeda";
  if (normalized === "L") return "local-group";
  if (normalized === "N") return "nearby-neighbour";
  return "unspecified";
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
  const records = lines
    .slice(separatorIndex + 1)
    .filter((line) => line.trim() && !line.startsWith("#"))
    .map((line) => {
      const values = line.split("\t");
      return Object.fromEntries(headers.map((header, index) => [header, text(values[index])]));
    });
  return { headers, records };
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

function slug(value) {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function unique(values) {
  return [...new Set(values)];
}

function numberOrNull(value) {
  const normalized = text(value);
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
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
