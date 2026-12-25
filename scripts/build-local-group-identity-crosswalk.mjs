import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AUDIT_PATH = path.join(ROOT, "scripts/data/extragalactic-source-pilot/audit.json");
const CATALOGUE_PATH = path.join(
  ROOT,
  "src/features/extragalactic/data/localGroupCatalog.snapshot.json",
);
const OUTPUT_PATH = path.join(
  ROOT,
  "src/features/extragalactic/data/localGroupIdentityCrosswalk.snapshot.json",
);
const REBUILD = process.argv.includes("--rebuild");

const CURATED_DECISIONS = {
  m31: {
    atlasId: "andromeda-galaxy",
    localGroupRecordId: "mcconnachie-andromeda",
  },
  m33: {
    atlasId: "triangulum-galaxy",
    localGroupRecordId: "mcconnachie-triangulum",
  },
  lmc: {
    atlasId: "large-magellanic-cloud",
    localGroupRecordId: "mcconnachie-lmc",
  },
  smc: {
    atlasId: "small-magellanic-cloud",
    localGroupRecordId: "mcconnachie-smc",
  },
  "ic-1613": {
    atlasId: "ic-1613",
    localGroupRecordId: "mcconnachie-ic-1613",
  },
  "ngc-6822": {
    atlasId: "ngc-6822",
    localGroupRecordId: "mcconnachie-ngc-6822",
  },
};

if (!REBUILD) {
  await verifySnapshot();
  process.exit(0);
}

const audit = JSON.parse(await readFile(AUDIT_PATH, "utf8"));
const catalogue = JSON.parse(await readFile(CATALOGUE_PATH, "utf8"));
const catalogueById = new Map(catalogue.records.map((record) => [record.id, record]));
const entries = audit.comparisons.map((comparison) => {
  const decision = CURATED_DECISIONS[comparison.id];
  if (!decision) throw new Error(`No curated identity decision for ${comparison.id}`);
  const catalogueRecord = catalogueById.get(decision.localGroupRecordId);
  if (!catalogueRecord) {
    throw new Error(`Missing Local Group record ${decision.localGroupRecordId}`);
  }
  if (catalogueRecord.name !== comparison.identity.mcconnachieName) {
    throw new Error(`McConnachie identity drift for ${decision.localGroupRecordId}`);
  }
  const largestCentreOffsetArcsec = Math.max(
    comparison.checks.mcconnachieToNedArcsec,
    comparison.checks.cosmicflowsToNedArcsec,
  );
  return {
    atlasId: decision.atlasId,
    localGroupRecordId: decision.localGroupRecordId,
    identifiers: {
      pgc: comparison.identity.pgc,
      nedPreferredName: comparison.identity.nedPreferredName,
      simbadName: comparison.identity.simbadName,
    },
    aliases: comparison.identity.aliases,
    match: {
      method: "curated-pgc-with-position-validation",
      reviewState:
        largestCentreOffsetArcsec > 5 ? "accepted-extended-object-centre-offset" : "accepted",
      mcconnachieToNedArcsec: comparison.checks.mcconnachieToNedArcsec,
      cosmicflowsToNedArcsec: comparison.checks.cosmicflowsToNedArcsec,
      largestCentreOffsetArcsec,
      nameOnlyMatchAllowed: false,
    },
  };
});

const snapshot = {
  schemaVersion: 1,
  snapshotId: `local-group-identity-crosswalk@${catalogue.generatedAt.slice(0, 10)}+schema.1`,
  generatedAt: catalogue.generatedAt,
  sources: {
    normalizedCatalogueSnapshotId: catalogue.snapshotId,
    sourceAudit: "scripts/data/extragalactic-source-pilot/audit.json",
    sourceAuditSchemaVersion: audit.schemaVersion,
    identityAuthorities: ["PGC via Cosmicflows-4", "NED preferred name", "SIMBAD name"],
  },
  policy: {
    automaticJoin: "stable catalogue ID plus position validation",
    nameOnlyJoin: "forbidden",
    extendedObjectCentreOffset:
      "Accepted only as an explicit reviewed decision; source centres remain separate measurements.",
  },
  summary: summarize(entries),
  entries,
};

await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
await writeFile(OUTPUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(
  `Built ${path.relative(ROOT, OUTPUT_PATH)}: ${entries.length} accepted identities, ` +
    `${snapshot.summary.acceptedWithCentreOffset} with reviewed centre offsets.`,
);

async function verifySnapshot() {
  const snapshot = JSON.parse(await readFile(OUTPUT_PATH, "utf8"));
  const catalogue = JSON.parse(await readFile(CATALOGUE_PATH, "utf8"));
  const catalogueIds = new Set(catalogue.records.map((record) => record.id));
  if (snapshot.schemaVersion !== 1) throw new Error("Unsupported crosswalk schema version");
  if (snapshot.sources.normalizedCatalogueSnapshotId !== catalogue.snapshotId) {
    throw new Error("Crosswalk points at a stale normalized catalogue snapshot");
  }
  validateEntries(snapshot.entries, catalogueIds);
  if (JSON.stringify(snapshot.summary) !== JSON.stringify(summarize(snapshot.entries))) {
    throw new Error("Local Group identity crosswalk summary is stale");
  }
  console.log(
    `Verified Local Group identity crosswalk: ${snapshot.entries.length} accepted identities.`,
  );
}

function validateEntries(entries, catalogueIds) {
  if (entries.length !== Object.keys(CURATED_DECISIONS).length) {
    throw new Error("Crosswalk does not contain every curated identity decision");
  }
  if (new Set(entries.map((entry) => entry.atlasId)).size !== entries.length) {
    throw new Error("Crosswalk contains duplicate Atlas IDs");
  }
  if (new Set(entries.map((entry) => entry.identifiers.pgc)).size !== entries.length) {
    throw new Error("Crosswalk contains duplicate PGC IDs");
  }
  for (const entry of entries) {
    if (!catalogueIds.has(entry.localGroupRecordId)) {
      throw new Error(`Crosswalk references missing record ${entry.localGroupRecordId}`);
    }
    if (entry.match.method !== "curated-pgc-with-position-validation") {
      throw new Error(`Crosswalk ${entry.atlasId} has an unsupported match method`);
    }
    if (entry.match.nameOnlyMatchAllowed !== false) {
      throw new Error(`Crosswalk ${entry.atlasId} permits a name-only identity join`);
    }
    if (!Number.isInteger(entry.identifiers.pgc) || entry.identifiers.pgc <= 0) {
      throw new Error(`Crosswalk ${entry.atlasId} has an invalid PGC ID`);
    }
  }
}

function summarize(entries) {
  return {
    accepted: entries.length,
    acceptedWithCentreOffset: entries.filter(
      (entry) => entry.match.reviewState === "accepted-extended-object-centre-offset",
    ).length,
    forbiddenNameOnlyMatches: entries.filter((entry) => entry.match.nameOnlyMatchAllowed === false)
      .length,
  };
}
