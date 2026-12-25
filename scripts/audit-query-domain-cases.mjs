import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { format as formatWithPrettier, resolveConfig } from "prettier";

const root = fileURLToPath(new URL("../", import.meta.url));
const reportPath = new URL("../reports/query-domain-case-inventory.json", import.meta.url);
const corpus = JSON.parse(
  readFileSync(
    new URL("../src/features/query/fixtures/queryDomainCases.json", import.meta.url),
    "utf8",
  ),
);
if (process.argv.slice(2).some((arg) => arg !== "--check"))
  throw new Error("Usage: node scripts/audit-query-domain-cases.mjs [--check]");
const files = [
  "src/features/cosmos/blackHoleCatalog.ts",
  "src/features/cosmos/blackHoleTypes.ts",
  "src/features/cosmos/galacticLandmarks.ts",
  "src/features/cosmos/galacticReference.ts",
  "src/features/stellar/multipleStarCatalog.ts",
  "src/features/stellar/data/multipleStarCatalog.snapshot.json",
  "src/features/neutron-stars/neutronStarCatalog.ts",
  "src/features/neutron-stars/data/neutronStarCatalog.snapshot.json",
  "src/features/neutron-stars/data/sources/psrcat-2.9.0-data.tar.gz",
  "public/catalog/query/planetary-systems-v1.json",
  "public/catalog/query/atnf-objects-v1.json",
  "src/features/query/pulsarQueryDataset.ts",
  "src/features/query/queryCapabilities.ts",
  "src/features/compact-objects/blackHolePairCatalog.ts",
  "src/features/compact-objects/importedBlackHolePairs.ts",
  "public/catalog/query/multiple-systems-v1.json",
  "src/features/query/multipleSystemQueryDataset.ts",
  "src/features/query/multipleSystemQueryAdapter.ts",
  "src/features/compact-objects/observedPairLandmarks.ts",
];
const sourceSha256 = Object.fromEntries(
  files.map((path) => [
    path,
    createHash("sha256")
      .update(readFileSync(new URL(`../${path}`, import.meta.url)))
      .digest("hex"),
  ]),
);
const fingerprint = createHash("sha256").update(JSON.stringify(sourceSha256)).digest("hex");
const archivePath = fileURLToPath(
  new URL("../src/features/neutron-stars/data/sources/psrcat-2.9.0-data.tar.gz", import.meta.url),
);
const rawText = execFileSync("tar", ["-xOzf", archivePath, "psrcat.db"], {
  encoding: "utf8",
  maxBuffer: 32 * 1024 * 1024,
  env: { ...process.env, LC_ALL: "C" },
});
const rawRecords = new Map();
for (const block of rawText.split(/^@.*$/m)) {
  const fields = {};
  for (const line of block.split(/\r?\n/)) {
    const [key, ...tokens] = line.trim().split(/\s+/);
    if (
      ["PSRJ", "BINARY", "PB", "BINCOMP", "M2", "A1"].includes(key) &&
      !Object.hasOwn(fields, key)
    )
      fields[key] = tokens;
  }
  if (fields.PSRJ) rawRecords.set(fields.PSRJ[0], fields);
}
const server = await createServer({
  root,
  configFile: false,
  cacheDir: "/private/tmp/atlas-query-domain-audit-vite",
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true, hmr: false, watch: null },
});
let report;
try {
  const bh = await server.ssrLoadModule("/src/features/cosmos/blackHoleCatalog.ts");
  const ns = await server.ssrLoadModule("/src/features/neutron-stars/neutronStarCatalog.ts");
  const multiple = await server.ssrLoadModule("/src/features/stellar/multipleStarCatalog.ts");
  const selectors = await server.ssrLoadModule(
    "/src/features/celestial/currentCelestialSystemSelectors.ts",
  );
  const gc = await server.ssrLoadModule("/src/features/galactic-centre/galacticCentreCatalog.ts");
  if (
    rawRecords.size !== ns.NEUTRON_STAR_RECORDS.length ||
    sourceSha256[files[8]] !== ns.NEUTRON_STAR_SOURCE.archiveSha256
  )
    throw new Error("Pinned ATNF archive and normalized catalogue disagree.");
  const pack = JSON.parse(
    readFileSync(
      new URL("../public/catalog/query/planetary-systems-v1.json", import.meta.url),
      "utf8",
    ),
  );
  const multiplePack = JSON.parse(
    readFileSync(
      new URL("../public/catalog/query/multiple-systems-v1.json", import.meta.url),
      "utf8",
    ),
  );
  const byBH = new Map(bh.BLACK_HOLE_CATALOG.map((object) => [object.id, object]));
  const object = (id) => {
    if (!byBH.has(id)) throw new Error(`Missing black-hole control: ${id}`);
    return { kind: "catalogue-object", objectId: id, name: byBH.get(id).name };
  };
  const pulsar = (name) => {
    const record = ns.getNeutronStarRecord(name);
    if (!record) throw new Error(`Missing ATNF control: ${name}`);
    const host = ns.neutronHost(record);
    return {
      kind: "atnf-record",
      psrj: record.name,
      psrb: record.bName,
      canonicalObjectId: host?.objectId ?? ns.neutronObjectId(record),
      existingPlanetHostSystemId: host?.systemId ?? null,
      currentNavigationSystemId: host?.systemId ?? ns.neutronObjectId(record),
      physicalSystemMembershipEstablishedByThisRecordAlone: false,
      periodSeconds: record.periodSeconds,
      binaryTimingModel: record.binaryModel,
      typeCodes: record.typeCodes,
      spatial: ns.hasNeutronStarPosition(record),
      rawArchiveFields: rawRecords.get(record.name),
      note: "Raw source references are retained; BINCOMP is not a canonical companion object ID.",
    };
  };
  const castor = multiple.MULTIPLE_STAR_SNAPSHOT.systems.find((record) => record.name === "Castor");
  const castorTopology = multiple.materializeMultipleStarSystem(castor.id).topology;
  const multiInspection = multiple.MULTIPLE_STAR_SNAPSHOT.systems.find(
    (record) => !record.capabilities.spatialNavigation,
  );
  const nsInspection = ns.NEUTRON_STAR_RECORDS.find((record) => !ns.hasNeutronStarPosition(record));
  const controls = {
    SOLAR: {
      kind: "catalogue-system",
      systemId: "sun",
      cataloguedPlanetCount: pack.systems.find((row) => row.id === "sun")
        .catalogued_confirmed_planet_count,
    },
    ALPHA_CENTAURI: {
      kind: "curated-system",
      systemId: "alpha-centauri",
      starObjectIds: selectors
        .getCurrentSystemStars("alpha-centauri")
        .map((star) => star.id)
        .sort(),
    },
    CASTOR: {
      kind: "catalogue-system",
      systemId: castor.id,
      declaredStarCount: castor.declaredStarCount,
      rawComponentRows: castor.components.length,
      physicalBodyNodeIds: castorTopology.nodes
        .filter((node) => node.kind === "body")
        .map((node) => node.objectId)
        .sort(),
    },
    MULTIPLE_INSPECTION_ONLY: {
      kind: "catalogue-system",
      systemId: multiInspection.id,
      capabilities: multiInspection.capabilities,
    },
    SAGITTARIUS_A: object("sagittarius-a-star"),
    CYGNUS_X1: object("cygnus-x-1"),
    GAIA_BH27: object("gaia-bh27"),
    GAIA_BH1: object("gaia-bh1"),
    GAIA_BH2: object("gaia-bh2"),
    GAIA_BH3: object("gaia-bh3"),
    V404: {
      ...object("v404-cygni"),
      membershipEvidenceNow: byBH.get("v404-cygni").blackHole.companion,
      reviewedCompanionRelationsStillRequired: true,
    },
    M87: object("m87-star"),
    M33_X7: object("m33-x-7"),
    CENTAURUS_A: object("centaurus-a-black-hole"),
    M33_NUCLEUS_LIMIT: {
      kind: "nondetection-evidence",
      hostGalaxyId: "triangulum-galaxy",
      canonicalBlackHoleId: null,
      evidence: bh.M33_NUCLEAR_BLACK_HOLE_NOTE,
      source: bh.M33_NUCLEAR_LIMIT_SOURCE,
    },
    CRAB: pulsar("J0534+2200"),
    LICH: pulsar("J1300+1240"),
    J0437: pulsar("J0437-4715"),
    GEMINGA: pulsar("J0633+1746"),
    DOUBLE_PULSAR_A: pulsar("J0737-3039A"),
    DOUBLE_PULSAR_B: pulsar("J0737-3039B"),
    ATNF_INSPECTION_ONLY: pulsar(nsInspection.name),
    S_STAR_POPULATION: {
      kind: "orbital-population",
      systemId: gc.GALACTIC_CENTRE_SYSTEM_ID,
      catalogueRecords: gc.GALACTIC_CENTRE_CATALOG.stars.length,
      notAHierarchicalMultipleStarMultiplicity: true,
    },
    HIERARCHICAL_QUAD: {
      kind: "synthetic-fixture-design",
      physicalComponents: 4,
      outerSystems: 1,
      innerPairs: 2,
      repeatedReferencesMustNotDuplicateBodies: true,
    },
    UNRELATED_GALACTIC_STAR: {
      kind: "synthetic-fixture-design",
      sharesGalaxyWithBlackHole: true,
      directBlackHoleMembership: false,
    },
    BH_PAIR_UNRESOLVED: {
      kind: "synthetic-fixture-design",
      twoConfirmedMemberBlackHoles: null,
      expected: "unknown; not a fabricated binary",
    },
    BH_PSR_UNRESOLVED: {
      kind: "synthetic-fixture-design",
      verifiedBlackHolePulsarRelation: null,
      expected: "data gap without a global absence claim",
    },
    UNKNOWN_COMPANION: {
      kind: "synthetic-fixture-design",
      timingModel: null,
      membershipComplete: false,
      companionAbsent: null,
    },
    FAST_SPIN_BOUNDARY: {
      kind: "synthetic-fixture-design",
      periodsSeconds: [0.001999, 0.002, 0.002001, null],
      frequencyGreaterThan500HzMatchesIndices: [0],
    },
  };
  const { enabledQuerySkills } = await server.ssrLoadModule("/src/features/ai/querySkills.ts");
  const connectedCaseIds = new Set(enabledQuerySkills().flatMap((skill) => [...skill.caseIds]));
  const ids = new Set();
  for (const item of corpus.cases) {
    if (
      ids.has(item.id) ||
      !item.questions.ru ||
      !item.questions.en ||
      !["not-connected", "connected"].includes(item.currentQuerySupport)
    )
      throw new Error(`Invalid or duplicate planned case: ${item.id}`);
    if (item.currentQuerySupport === "connected" && !connectedCaseIds.has(item.id))
      throw new Error(`Connected case has no enabled skill: ${item.id}`);
    ids.add(item.id);
    for (const ref of item.controlReferences)
      if (!Object.hasOwn(controls, ref)) throw new Error(`Unknown control ${ref} in ${item.id}`);
  }
  const matches = (predicate) =>
    bh.BLACK_HOLE_CATALOG.filter((o) => !o.blackHole.candidate)
      .filter(predicate)
      .map((object) => object.id)
      .sort();
  report = {
    schemaVersion: 1,
    purpose:
      "Source inventory and reference oracles for planned cases, not query-engine or live-AI pass results.",
    casebookFingerprint: `sha256:${createHash("sha256").update(JSON.stringify(corpus)).digest("hex")}`,
    sourceFingerprint: `sha256:${fingerprint}`,
    sourceSha256,
    counts: {
      multipleQueryRows: multiplePack.multipleSystems.length,
      maximumCatalogueComponents: Math.max(
        ...multiplePack.multipleSystems.map((r) => r.component_count ?? 0),
      ),
      plannedCases: corpus.cases.length,
      connectedCases: corpus.cases.filter((item) => item.currentQuerySupport === "connected")
        .length,
      utterances: corpus.cases.length * 2,
      multipleSourceRecords: multiple.MULTIPLE_STAR_SNAPSHOT.systems.length,
      multipleSpatial: multiple.MULTIPLE_STAR_SNAPSHOT.systems.filter(
        (record) => record.capabilities.spatialNavigation,
      ).length,
      multipleInspectionOnly: multiple.MULTIPLE_STAR_SNAPSHOT.systems.filter(
        (record) => !record.capabilities.spatialNavigation,
      ).length,
      blackHoleObjects: bh.BLACK_HOLE_CATALOG.filter((o) => !o.blackHole.candidate).length,
      atnfSourceRecords: ns.NEUTRON_STAR_RECORDS.length,
      atnfSpatial: ns.NEUTRON_STAR_RECORDS.filter(ns.hasNeutronStarPosition).length,
      atnfInspectionOnly: ns.NEUTRON_STAR_RECORDS.filter(
        (record) => !ns.hasNeutronStarPosition(record),
      ).length,
      atnfWithBinaryTimingModel: ns.NEUTRON_STAR_RECORDS.filter(
        (record) => record.binaryModel !== null,
      ).length,
      atnfWithPeriod: ns.NEUTRON_STAR_RECORDS.filter((record) => record.periodSeconds !== null)
        .length,
    },
    atnfSource: ns.NEUTRON_STAR_SOURCE,
    fieldAvailability: Object.fromEntries(
      ["PB", "BINCOMP", "M2", "A1"].map((key) => [
        key,
        {
          rawArchiveRows: [...rawRecords.values()].filter((fields) => Object.hasOwn(fields, key))
            .length,
          normalizedSnapshotRows: ns.NEUTRON_STAR_RECORDS.filter((record) =>
            Object.hasOwn(record.fields, key),
          ).length,
        },
      ]),
    ),
    sourcePredicateOracles: {
      "BH-OBJ-01": matches(() => true),
      "BH-OBJ-02": matches(
        (object) => object.blackHole.massClass === "stellar-mass" && object.massSolar > 20,
      ),
      "BH-OBJ-03": matches(
        (object) =>
          object.blackHole.massClass === "stellar-mass" && object.blackHole.activity === "dormant",
      ),
      "BH-OBJ-04": matches((object) => object.distanceParsecs < 1000),
    },
    controls,
    limitations: [
      "Multiple-source record count is not the deduplicated number of all Atlas physical systems.",
      "ATNF records and navigation system descriptors are not a physical-system membership catalogue.",
      "BINARY is a timing-model label; PB/BINCOMP/M2/A1 are not retained in the current normalized snapshot.",
      "Controls describing future relations are not implemented members or executable ResultSet IDs.",
      "Fingerprint covers the listed files; it is not a hash of the entire dependency graph.",
    ],
  };
} finally {
  await server.close();
}
const content = await formatWithPrettier(JSON.stringify(report), {
  ...(await resolveConfig(fileURLToPath(reportPath))),
  parser: "json",
});
if (process.argv.includes("--check")) {
  if (readFileSync(reportPath, "utf8") !== content)
    throw new Error("Case inventory is stale; review source changes and regenerate.");
} else writeFileSync(reportPath, content);
console.log(
  JSON.stringify({
    checked: process.argv.includes("--check"),
    ...report.counts,
    sourceFingerprint: report.sourceFingerprint,
  }),
);
