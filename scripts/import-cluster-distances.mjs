import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const CACHE = path.join(ROOT, ".data-cache/cluster-distances");
const OUTPUT = path.join(ROOT, "src/features/extragalactic/data/clusterDistances.snapshot.json");
const NGVS_URL =
  "https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?" +
  new URLSearchParams({
    "-source": "J/ApJ/966/145/galaxies",
    "-out.all": "",
    "-out.max": "unlimited",
  });
const ACS_URL = "https://arxiv.org/html/0901.1138v1";

function number(value, label) {
  if (String(value).trim() === "" || !Number.isFinite(Number(value)))
    throw new Error(`Missing/invalid ${label}`);
  return Number(value);
}

/** VizieR's combined Tables 1+2: dRef is the authors' preferred estimate. */
export function parseNgvsDistances(input) {
  if (input.includes("#INFO\tError=")) throw new Error("VizieR returned an error");
  const lines = input.split(/\r?\n/);
  const header = lines.findIndex((line) => line.startsWith("VCC\tAName\tNGVS\t"));
  if (header < 0) throw new Error("NGVS header not found");
  const keys = lines[header].split("\t");
  return lines
    .slice(header + 3)
    .filter((line) => line.trim() && !line.startsWith("#"))
    .map((line) => {
      const values = line.split("\t").map((value) => value.trim());
      if (values.length !== keys.length) throw new Error("Truncated NGVS row");
      const row = Object.fromEntries(keys.map((key, i) => [key, values[i]]));
      const catalogueId = row.VCC ? `vcc-${number(row.VCC, "VCC")}` : row.NGVS;
      if (!catalogueId || !["q1", "q2", "q3"].includes(row.Q))
        throw new Error("Invalid NGVS identity/quality");
      return {
        id: `ngvs-2024:${catalogueId}`,
        sourceId: "ngvs-2024",
        catalogueId,
        aliases: [row.AName, row.NGVS].filter(Boolean),
        raDegrees: number(row.RAJ2000, "RA"),
        decDegrees: number(row.DEJ2000, "Dec"),
        distanceMpc: number(row.dRef, "dRef"),
        uncertaintyMpc: number(row.e_dRef, "e_dRef"),
        distanceModulus: number(row["(m-M)"], "modulus"),
        modulusUncertainty: number(row["e_(m-M)"], "modulus uncertainty"),
        quality: row.Q,
        notes:
          row.Q === "q3" ? ["Low-quality SBF estimate; retained but not used for placement."] : [],
      };
    });
}

function plainText(html) {
  return html
    .replace(/<annotation\b[^>]*>[\s\S]*?<\/annotation>/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;|&#xA0;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function pair(text) {
  const result = text.match(/^([\d.]+)\s*±\s*([\d.]+)/);
  if (!result) throw new Error(`Invalid ACS value/error pair: ${text}`);
  return result.slice(1).map(Number);
}

/** Scope parsing to the two published tables, excluding equations and annotations. */
export function parseAcsDistances(input) {
  return ["S6.T1", "S6.T2"].flatMap((table) => {
    const escaped = table.replaceAll(".", "\\.");
    const figure = input.match(
      new RegExp(`<figure id="${escaped}"[^>]*>([\\s\\S]*?)<\\/figure>`),
    )?.[1];
    if (!figure) throw new Error(`ACS table ${table} not found`);
    return [...figure.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].flatMap((match) => {
      const cells = [...match[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((cell) =>
        plainText(cell[1]),
      );
      if (cells.length !== 7 || !/^(FCC|VCC|NGC|IC)\d+/.test(cells[0])) return [];
      const identity = cells[0].match(/^(FCC|VCC|NGC|IC)(\d+)/);
      const catalogueId = `${identity[1].toLowerCase()}-${Number(identity[2])}`;
      const [distanceMpc, uncertaintyMpc] = pair(cells[4]);
      const [distanceModulus, modulusUncertainty] = pair(cells[3]);
      const blue = cells[0].includes("less well constrained");
      return [
        {
          id: `acs-2009:${catalogueId}`,
          sourceId: "acs-2009",
          catalogueId,
          aliases: cells[6]
            .split(",")
            .map((value) => value.trim())
            .filter((value) => value && value !== "…"),
          raDegrees: null,
          decDegrees: null,
          distanceMpc,
          uncertaintyMpc,
          distanceModulus,
          modulusUncertainty,
          quality: blue ? "blue-calibration" : "published",
          notes: [
            ...(blue ? ["Distance calibration less well constrained at these blue colors."] : []),
            ...(cells[0].includes("group galaxy")
              ? ["Published Virgo W-prime group assignment."]
              : []),
          ],
        },
      ];
    });
  });
}

export function validateClusterDistances(snapshot) {
  if (snapshot.schemaVersion !== 1) throw new Error("Unsupported cluster-distance schema");
  const ids = new Set(),
    sources = new Set(snapshot.sources.map((source) => source.id));
  for (const row of snapshot.measurements) {
    if (ids.has(row.id)) throw new Error(`Duplicate measurement ${row.id}`);
    ids.add(row.id);
    if (!sources.has(row.sourceId) || !row.catalogueId)
      throw new Error(`Unknown measurement source/identity ${row.id}`);
    if (
      ![row.distanceMpc, row.uncertaintyMpc, row.distanceModulus, row.modulusUncertainty].every(
        (n) => Number.isFinite(n) && n > 0,
      )
    )
      throw new Error(`Invalid distance/error ${row.id}`);
    if (Math.abs(10 ** ((row.distanceModulus - 25) / 5) - row.distanceMpc) > 0.06)
      throw new Error(`Distance/modulus mismatch ${row.id}`);
  }
  for (const source of snapshot.sources) {
    if (!/^[a-f0-9]{64}$/.test(source.sha256)) throw new Error("Invalid source SHA-256");
    if (snapshot.measurements.filter((row) => row.sourceId === source.id).length !== source.rows)
      throw new Error(`Incorrect source row count ${source.id}`);
  }
}

async function main() {
  if (process.argv.includes("--fetch")) {
    await mkdir(CACHE, { recursive: true });
    for (const [file, url] of [
      ["ngvs-2024.tsv", NGVS_URL],
      ["acs-2009.html", ACS_URL],
    ]) {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`Download failed: ${response.status} ${url}`);
      const body = await response.text();
      if (!body.trim()) throw new Error(`Empty download: ${url}`);
      await writeFile(path.join(CACHE, file), body);
    }
  }
  if (process.argv.includes("--rebuild")) {
    const ngvs = await readFile(path.join(CACHE, "ngvs-2024.tsv"), "utf8");
    const acs = await readFile(path.join(CACHE, "acs-2009.html"), "utf8");
    const retrievedAt = ngvs.match(/#INFO\trequest_date=([^\t\n]+)/)?.[1]?.slice(0, 10);
    if (!retrievedAt) throw new Error("Missing retrieval date");
    const ngvsRows = parseNgvsDistances(ngvs),
      acsRows = parseAcsDistances(acs);
    if (ngvsRows.length !== 278 || acsRows.length !== 134)
      throw new Error(`Unexpected published census: ${ngvsRows.length}/${acsRows.length}`);
    const snapshot = {
      schemaVersion: 1,
      snapshotId: `cluster-sbf-distances@${retrievedAt.slice(0, 10)}+schema.1`,
      sources: [
        {
          id: "ngvs-2024",
          title: "NGVS SBF distances · Cantiello et al. 2024",
          method: "SBF",
          url: "https://cdsarc.cds.unistra.fr/viz-bin/cat/J/ApJ/966/145",
          publicationUrl: "https://arxiv.org/abs/2403.16235",
          downloadUrl: ngvs.match(/#INFO\trequest=([^\t\n]+)/)?.[1] ?? NGVS_URL,
          bibcode: "2024ApJ...966..145C",
          sha256: hash(ngvs),
          retrievedAt,
          rows: 278,
          zeroPointSystematicMag: 0.09,
          calibration:
            "Published dRef; ACS-based calibration adjusted to the revised LMC distance. Zero-point systematic is separate from quoted errors.",
        },
        {
          id: "acs-2009",
          title: "ACS Virgo/Fornax SBF distances · Blakeslee et al. 2009",
          method: "SBF",
          url: "https://arxiv.org/html/0901.1138v1",
          publicationUrl: "https://doi.org/10.1088/0004-637X/694/1/556",
          downloadUrl: ACS_URL,
          bibcode: "2009ApJ...694..556B",
          sha256: hash(acs),
          retrievedAt,
          rows: 134,
          zeroPointSystematicMag: 0.15,
          calibration:
            "Published Tables 1 and 2 on the original Cepheid zero point. No silent recalibration or averaging with NGVS; random errors include intrinsic SBF scatter.",
        },
      ],
      measurements: [...ngvsRows, ...acsRows].sort((a, b) => a.id.localeCompare(b.id)),
    };
    validateClusterDistances(snapshot);
    await writeFile(OUTPUT, `${JSON.stringify(snapshot, null, 2)}\n`);
  }
  const snapshot = JSON.parse(await readFile(OUTPUT, "utf8"));
  validateClusterDistances(snapshot);
  console.log(
    `Verified ${snapshot.measurements.length} published SBF distances (${snapshot.sources.map((s) => `${s.id}: ${s.rows}`).join(", ")}).`,
  );
}
function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await main();
