import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import {
  parseCompactBinaryVotable,
  normalizeCompactBinary,
  compactIdentity,
} from "./lib/compact-binaries.mjs";
const base = new URL("../src/features/compact-objects/data/", import.meta.url);
const definitions = [
  [
    "fortin-lmxb",
    "fortin-lmxb-2024.vot",
    "b4cd9ff13e196e57ff7ac31f5e82e41b86f27dd1b7105deb0515c636e3eb7643",
    "https://binary-revolution.github.io/LMXBwebcat/",
    "Fortin et al. 2024 · LMXB v2024-01",
  ],
  [
    "fortin-hmxb",
    "fortin-hmxb-2024.vot",
    "1026cb151274dd02982175e90f8c3a3b9e3910647595f8734f4252c1cbc42824",
    "https://binary-revolution.github.io/HMXBwebcat/",
    "Fortin et al. 2023 · HMXB v2024-08",
  ],
];
const supplementBytes = readFileSync(new URL("sources/literature-supplement.json", base));
const supplement = JSON.parse(supplementBytes);
const sources = [],
  records = [],
  omitted = [],
  merged = [];
for (const [id, file, expected, url, label] of definitions) {
  const bytes = readFileSync(new URL(`sources/${file}`, base));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (sha256 !== expected) throw new Error(`Pinned source changed: ${file}`);
  sources.push({ id, label, url, file: `sources/${file}`, sha256, retrievedOn: "2026-11-27" });
  const { rows, units } = parseCompactBinaryVotable(bytes.toString());
  for (const originalRow of rows) {
    const annotation = supplement.classifications?.find(
      (c) => compactIdentity(c.matchAlias) === compactIdentity(originalRow.Main_ID),
    );
    const row = annotation
      ? {
          ...originalRow,
          Compact: annotation.compactType,
          Compact_flag: "0",
          Compact_ref: annotation.reference,
        }
      : originalRow;
    if (!row.Compact) {
      omitted.push({ sourceId: id, sourceRow: row.Main_ID, reason: "compact-type-unavailable" });
      continue;
    }
    const r = normalizeCompactBinary(row, id, units);
    // Main_ID is the source's canonical system identity. Broad aliases can
    // identify a host cluster or a blended survey source shared by several binaries.
    const previous = records.find(
      (p) =>
        compactIdentity(p.sourceRow) === compactIdentity(r.sourceRow) ||
        (p.sourceId !== r.sourceId &&
          p.gaiaId &&
          p.gaiaId === r.gaiaId &&
          p.gaiaAssociationFlag !== "1" &&
          r.gaiaAssociationFlag !== "1" &&
          (p.aliases.some((a) => compactIdentity(a) === compactIdentity(r.sourceRow)) ||
            r.aliases.some((a) => compactIdentity(a) === compactIdentity(p.sourceRow)))),
    );
    if (previous) {
      previous.aliases = [...new Set([...previous.aliases, ...r.aliases])];
      previous.additionalEvidence = [...(previous.additionalEvidence ?? []), r];
      merged.push({ sourceId: id, sourceRow: row.Main_ID, into: previous.id });
    } else records.push(r);
  }
}
sources.push(
  ...supplement.sources.map((s) => ({
    ...s,
    file: "sources/literature-supplement.json",
    sha256: createHash("sha256").update(supplementBytes).digest("hex"),
    retrievedOn: "2026-11-27",
  })),
);
for (const r of supplement.records)
  records.push({
    aliases: [r.name, ...(r.gaiaId ? [`Gaia DR3 ${r.gaiaId}`] : [])],
    compactKind: "black-hole",
    confidence: "secure",
    status: "confirmed",
    companionKind: "star",
    distanceBasis: "Published binary solution; existing atlas anchor takes precedence",
    evidence: {},
    ...r,
  });
for (const enrichment of supplement.enrichments) {
  const record = records.find((r) =>
    r.aliases.some((a) => compactIdentity(a) === compactIdentity(enrichment.matchAlias)),
  );
  if (!record) throw new Error(`Unmatched literature enrichment: ${enrichment.matchAlias}`);
  record.literatureEvidence = { sourceId: enrichment.sourceId, sourceRow: enrichment.sourceRow };
  for (const key of [
    "compactMassSolar",
    "companionMassSolar",
    "periodDays",
    "tertiary",
    "radiusSolar",
    "temperatureKelvin",
  ])
    if (key in enrichment) record[key] = enrichment[key];
}
const snapshot = { schemaVersion: 1, sources, records };
const audit = {
  sourceRows: definitions.map(([id]) => ({
    sourceId: id,
    imported: records.filter((r) => r.sourceId === id).length,
  })),
  totalSystems: records.length,
  classifications: Object.fromEntries(
    ["black-hole", "neutron-star", "unknown"].map((k) => [
      k,
      records.filter((r) => r.compactKind === k).length,
    ]),
  ),
  omitted,
  merged,
  policy:
    "No coordinate-only membership. Ambiguous compact types remain unknown. Reliability flags and original references are retained. Catalogue-only membership does not fabricate spatial geometry. Literature excerpts supplement source coverage; existing atlas IDs/anchors remain authoritative.",
};
for (const [url, value] of [
  [new URL("compactBinaryCatalog.snapshot.json", base), snapshot],
  [new URL("../reports/compact-binary-import-audit.json", import.meta.url), audit],
]) {
  const content = `${JSON.stringify(value, null, 2)}\n`;
  if (process.argv.includes("--check")) {
    if (readFileSync(url, "utf8") !== content) throw new Error(`Stale generated output: ${url}`);
  } else writeFileSync(url, content);
}
console.log(
  `${records.length} compact binary systems; ${omitted.length} rows without compact type omitted; ${merged.length} exact-identity duplicates merged`,
);
