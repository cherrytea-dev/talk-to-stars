import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { format } from "prettier";

// Offline, additive appearance evidence import. Never refreshes or admits catalogue objects.
const { values } = parseArgs({
  options: { input: { type: "string" }, "retrieved-at": { type: "string" } },
});
if (!values.input || !/^\d{4}-\d{2}-\d{2}$/.test(values["retrieved-at"] ?? "")) {
  throw new Error("Required: --input NASA TAP JSON --retrieved-at YYYY-MM-DD");
}
const raw = await readFile(values.input, "utf8");
const source = JSON.parse(raw);
const pinned = JSON.parse(
  await readFile(
    new URL("../src/features/stellar/data/nasaExoplanetCatalog.snapshot.json", import.meta.url),
    "utf8",
  ),
);
const names = new Set(pinned.rows.map((row) => row[pinned.columns.indexOf("pl_name")]));
const columns = [
  "pl_name",
  "pl_rade",
  "pl_radeerr1",
  "pl_radeerr2",
  "pl_radelim",
  "pl_rade_reflink",
  "pl_bmasse",
  "pl_bmasseerr1",
  "pl_bmasseerr2",
  "pl_bmasselim",
  "pl_bmassprov",
  "pl_bmasse_reflink",
  "pl_eqt",
  "pl_eqterr1",
  "pl_eqterr2",
  "pl_eqtlim",
];
const references = [];
function reference(html) {
  if (typeof html !== "string" || !html) return null;
  const found = references.indexOf(html);
  if (found >= 0) return found;
  references.push(html);
  return references.length - 1;
}
const selected = source
  .filter((row) => names.has(row.pl_name))
  .sort((a, b) => a.pl_name.localeCompare(b.pl_name));
if (new Set(selected.map((row) => row.pl_name)).size !== selected.length) {
  throw new Error("Duplicate appearance evidence identities");
}
const snapshot = {
  schemaVersion: 1,
  retrievedAt: values["retrieved-at"],
  sourceUrl: "https://exoplanetarchive.ipac.caltech.edu/TAP/sync",
  sourceRevision: `sha256:${createHash("sha256").update(raw).digest("hex")}`,
  catalogueRevision: pinned.sourceRevision,
  query: `select ${columns.join(",")} from pscomppars`,
  missingPlanetNames: [...names].filter((name) => !selected.some((row) => row.pl_name === name)),
  columns,
  references,
  rows: selected.map((row) =>
    columns.map((column) =>
      column.endsWith("_reflink") ? reference(row[column]) : (row[column] ?? null),
    ),
  ),
};
await writeFile(
  new URL(
    "../src/features/stellar/data/exoplanetAppearanceEvidence.snapshot.json",
    import.meta.url,
  ),
  await format(JSON.stringify(snapshot), { parser: "json" }),
);
console.log(
  `Pinned appearance evidence for ${selected.length}/${names.size} existing planets; ${references.length} references.`,
);
