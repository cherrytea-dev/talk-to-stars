import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const base = new URL("../src/features/stellar/data/", import.meta.url);
const archive = readFileSync(new URL("sources/kirkpatrick2024-20pc.csv.gz", base));
const sha256 = createHash("sha256").update(archive).digest("hex");
const expectedSha256 = "64bc92ab44451822eea9c0703bfe334358ad10e581b239011832f49760eb574d";
if (sha256 !== expectedSha256) throw new Error("Pinned 20-pc source changed; review the importer");

// Keep quoted commas, newlines and escaped quotes in the original scientific notes.
function parseCsv(input) {
  const rows = [];
  let row = [],
    value = "",
    quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (c === '"') {
      if (quoted && input[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(value);
      value = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && input[i + 1] === "\n") i++;
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
    } else value += c;
  }
  if (quoted) throw new Error("Unclosed CSV quote");
  if (value || row.length) {
    row.push(value);
    rows.push(row);
  }
  const headers = rows.shift();
  return rows
    .filter((r) => r.some(Boolean))
    .map((r, i) => {
      if (r.length !== headers.length) throw new Error(`Invalid source row ${i + 2}`);
      return { sourceRow: i + 2, ...Object.fromEntries(headers.map((h, j) => [h, r[j].trim()])) };
    });
}
const number = (v) => (v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const rows = parseCsv(gunzipSync(archive).toString("utf8"));
const multiple = JSON.parse(
  readFileSync(new URL("multipleStarCatalog.snapshot.json", base), "utf8"),
);
const identities = new Map(multiple.sourceIdentities.map((r) => [r.sourceId, r]));
const ambiguous = new Set(multiple.ambiguousSourceIdentities.map((r) => r.sourceId));

const featured = {
  "WISE J104915.57-531906.1 AB": {
    name: "Luhman 16 AB",
    aliases: ["Luhman 16", "Луман 16"],
    bodyKind: "brown-dwarf",
  },
  "WISE J085510.83-071442.5": {
    name: "WISE 0855-0714",
    aliases: ["WISE 0855"],
    bodyKind: "brown-dwarf",
  },
  "Wolf 28": {
    name: "Van Maanen's Star",
    aliases: ["van Maanen 2", "Звезда ван Маанена"],
    existingObjectId: "gaia-van-maanens-star",
  },
  "----omicron02 Eri B": { name: "40 Eridani B", aliases: ["40 Eri B", "omicron02 Eri B"] },
  "--EGGR 180": { name: "Stein 2051 B", aliases: ["Stein 2051B", "EGGR 180"] },
  "LAWD 37": { name: "LAWD 37", aliases: ["Gliese 440", "GJ 440"] },
  "--alpha CMa B": { name: "Sirius B", aliases: ["Сириус B"] },
};
const candidates = rows.flatMap((r) => {
  const special = featured[r.DefaultName];
  const spectralType = r.SpecTypeNIR || r.SpecTypeOpt || null;
  const bodyKind =
    special?.bodyKind ??
    (/^[LTY]/.test(spectralType ?? "")
      ? "brown-dwarf"
      : /^D[A-Z0-9]/.test(spectralType ?? "")
        ? "white-dwarf"
        : null);
  if (
    !bodyKind ||
    (r["#CompsOnThisRow"] !== "1" && r.DefaultName !== "WISE J104915.57-531906.1 AB")
  )
    return [];
  const ra = number(r["RA (deg)"]),
    dec = number(r["Dec (deg)"]);
  const parallax = number(r["Parallax (mas)"]),
    error = number(r["Parallax_unc (mas)"]);
  if (
    ra === null ||
    ra < 0 ||
    ra >= 360 ||
    dec === null ||
    Math.abs(dec) > 90 ||
    parallax === null ||
    parallax <= 0 ||
    error === null ||
    error <= 0 ||
    parallax / error < 5
  )
    return [];
  const gaiaSourceId = /^Gaia EDR3 (\d+)$/.exec(r.Gaia)?.[1] ?? null;
  // Ambiguous system membership must never create a second guessed physical object.
  if (gaiaSourceId && ambiguous.has(gaiaSourceId)) return [];
  const identity = gaiaSourceId ? identities.get(gaiaSourceId) : undefined;
  if (identity && identity.kind !== "body") return [];
  const existing = identity ? multiple.systems.find((s) => s.id === identity.systemId) : undefined;
  const existingComponent = existing?.components.find(
    (c) => `msc-component-${c.label}` === identity.nodeId,
  );
  const objectId =
    existingComponent?.objectId ??
    special?.existingObjectId ??
    (gaiaSourceId ? `gaia-catalog-${gaiaSourceId}` : `nearby-dwarf:${r.SystemCode}`);
  const name = special?.name ?? r.DefaultName.replace(/^-+/, "");
  const aliases = [
    ...new Set([
      r.DefaultName.replace(/^-+/, ""),
      ...(special?.aliases ?? []),
      ...["CommonName", "WD", "LAWD", "EGGR", "2MASS", "WISE", "Gaia", "HIP", "GJ"].flatMap((k) =>
        r[k].split("|").filter(Boolean),
      ),
    ]),
  ];
  const bp = number(r["G_BP (mag)"]),
    rp = number(r["G_RP (mag)"]);
  const infrared = [
    ["2MASS J", "J2MASS (mag)"],
    ["WISE W1", "W1 (mag)"],
    ["WISE W2", "W2 (mag)"],
  ].flatMap(([band, key]) =>
    number(r[key]) === null ? [] : [{ band, apparentMagnitude: number(r[key]) }],
  );
  return [
    {
      sourceRow: r.sourceRow,
      sourceName: r.DefaultName,
      sourceSystemCode: r.SystemCode,
      id: objectId,
      systemId: existing?.id ?? `nearby-dwarf-system:${r.SystemCode}`,
      existingSystem: Boolean(existing),
      existingObject: Boolean(special?.existingObjectId),
      name,
      aliases,
      bodyKind,
      componentCount: Number(r["#CompsOnThisRow"]),
      gaiaSourceId,
      spectralType,
      spectralTypeOptical: r.SpecTypeOpt || null,
      spectralTypeInfrared: r.SpecTypeNIR || null,
      classificationBasis: spectralType
        ? bodyKind === "brown-dwarf"
          ? "Published spectral classification; L/T/Y is an operational substellar selection, not a measured mass boundary."
          : "Published D-class white-dwarf spectral classification."
        : "Explicit WISE 0855 selection: adopted 250 K and extrapolated ~Y4 in the source notes; no measured spectral type asserted.",
      spectralReferences: [r.SpTOpt_ref, r.SpTNIR_ref].filter(Boolean),
      raDegrees: ra,
      decDegrees: dec,
      positionEpochYear: number(r.Epoch),
      parallaxMas: parallax,
      parallaxErrorMas: error,
      astrometryReference: r.PlxPMRef,
      apparentMagnitudeG: number(r["G (mag)"]),
      bpRp: bp !== null && rp !== null ? bp - rp : null,
      adoptedTemperatureKelvin: number(r["Teff (K)"]),
      temperatureUncertaintyKelvin: number(r["Teff_unc (K)"]),
      infraredPhotometry: infrared,
      notes: r.GeneralNotes,
    },
  ];
});
const records = ["brown-dwarf", "white-dwarf"].flatMap((kind) =>
  candidates
    .filter((r) => r.bodyKind === kind)
    .sort(
      (a, b) =>
        b.parallaxMas - a.parallaxMas || a.sourceSystemCode.localeCompare(b.sourceSystemCode),
    )
    .slice(0, kind === "brown-dwarf" ? 20 : 10),
);
if (records.length !== 30 || new Set(records.map((r) => r.id)).size !== records.length)
  throw new Error("Pilot selection changed or contains duplicate identities");
const snapshot = {
  schemaVersion: 1,
  source: {
    label: "20-pc census · Kirkpatrick et al. (2024)",
    url: "https://exoplanetarchive.ipac.caltech.edu/docs/20pcCensus.html",
    tableUrl:
      "https://exoplanetarchive.ipac.caltech.edu/data/Contributed/20pcCensus/Kirkpatrick2024_20pcCensus_Table4_Parameters.csv",
    citation: "Kirkpatrick et al. 2024, ApJS 271, 55; 2024ApJS..271...55K",
    retrievedOn: "2026-11-27",
    archiveSha256: sha256,
    selection:
      "Nearest 20 operational L/T/Y substellar records (including explicitly reviewed WISE 0855 and unresolved Luhman 16 AB) and 10 D-class white dwarfs with published coordinates and positive parallax S/N >= 5. Ambiguous Gaia assignments excluded. Partial pilot, not a complete or spectroscopically uniform census.",
  },
  records,
};
const output = new URL("nearbyDwarfCatalog.snapshot.json", base);
const serialized = JSON.stringify(snapshot, null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (readFileSync(output, "utf8") !== serialized)
    throw new Error("Nearby dwarf snapshot is stale");
} else writeFileSync(output, serialized);
console.log(
  `Nearby dwarf pilot: ${records.length} records, ${records.filter((r) => r.existingSystem).length} existing system links; SHA256 ${sha256}`,
);
