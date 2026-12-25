import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseAtnfDatabase } from "./lib/atnf-pulsar.mjs";

const base = new URL("../src/features/neutron-stars/data/", import.meta.url);
const archive = new URL("sources/psrcat-2.9.0-data.tar.gz", base);
const sha256 = createHash("sha256").update(readFileSync(archive)).digest("hex");
if (sha256 !== "565441e5690df0c2e25a18eb6c3c15c0c4ad943d263b40e926bbdd6f512de1f1")
  throw new Error("ATNF source changed; review the pinned archive and importer together");
const extract = (name) =>
  execFileSync("tar", ["-xOzf", fileURLToPath(archive), name], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, LC_ALL: "C" },
  });
const parsed = parseAtnfDatabase(extract("psrcat.db"));
const references = JSON.parse(extract("references.json"));
const snapshot = {
  schemaVersion: 1,
  source: {
    catalogue: "ATNF Pulsar Catalogue",
    version: parsed.version,
    retrievedOn: "2026-11-27",
    url: "https://www.atnf.csiro.au/research/pulsar/psrcat/",
    archiveUrl: "https://doi.org/10.25919/qkn0-vm25",
    archiveFile: "sources/psrcat-2.9.0-data.tar.gz",
    licenseUrl: "/catalog/query/ATNF-LICENSE.txt",
    archiveSha256: sha256,
    citation: "Manchester, Hobbs, Teoh & Hobbs (2005), AJ 129, 1993–2006; doi:10.1086/428488",
    scope:
      "Published rotation-powered pulsars and selected coherently pulsed AXP/SGR/XINS; excludes accretion-powered systems. Not a census of every neutron star.",
  },
  records: parsed.records,
  references,
};
const serialized = JSON.stringify(snapshot) + "\n";
const output = new URL("neutronStarCatalog.snapshot.json", base);
if (process.argv.includes("--check")) {
  if (readFileSync(output, "utf8") !== serialized) throw new Error("ATNF snapshot is stale");
} else writeFileSync(output, serialized);
console.log(
  `ATNF ${parsed.version}: ${parsed.records.length} records; ${parsed.records.filter((r) => r.distance.parsecs !== null && r.raDegrees !== null).length} spatial; SHA256 ${sha256}`,
);
