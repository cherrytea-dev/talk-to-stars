import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { importGillessen2017 } from "./lib/gillessen2017-gc.mjs";

const base = new URL("../src/features/galactic-centre/data/", import.meta.url);
const source = readFileSync(new URL("sources/gravity2022-table1.html", base), "utf8");
const sha256 = createHash("sha256").update(source).digest("hex");
if (sha256 !== "f5c47b4e7275424f719ef209e83f1c5d8356dfed80c6578cae084c1db2e656cf") {
  throw new Error("GRAVITY Table 1 changed; review the source and importer together");
}
const rows = new Map(
  [...source.matchAll(/<tr id="([^"]+)"[^>]*>([\s\S]*?)<\/tr>/g)].map(([, id, row]) => [
    id,
    [...row.matchAll(/<(?:td|th)\b[^>]*>([\s\S]*?)<\/(?:td|th)>/g)].map(([, cell]) =>
      cell
        .replace(/<annotation\b[^>]*>[\s\S]*?<\/annotation>/g, "")
        .replace(/<[^>]+>/g, "")
        .trim(),
    ),
  ]),
);
function measurement(rowNumber, column, unit, scale = 1) {
  const rowId = `A2.T1.2.${rowNumber}`;
  const cells = rows.get(rowId);
  const value = Number(cells?.[column]);
  const uncertainty = Number(cells?.[column + 1]);
  if (
    !cells?.[column] ||
    !cells?.[column + 1] ||
    !Number.isFinite(value) ||
    !Number.isFinite(uncertainty) ||
    uncertainty < 0
  )
    throw new Error(`Invalid source cells ${rowId}:${column}`);
  return { value: value * scale, uncertainty: uncertainty * scale, unit, sourceRow: rowId };
}
const sourceId = "gravity-2022-four-star-fit";
const stars = [
  ["S2", 12, 1, 2010.35],
  ["S38", 12, 4, 2000],
  ["S29", 19, 1, 1977],
  ["S55", 19, 4, 2012],
].map(([name, row, column, osculatingEpoch]) => {
  if (!rows.get(`A2.T1.2.${row - 1}`)?.includes(name))
    throw new Error(`Missing star header ${name}`);
  const objectId = `gc-${name.toLowerCase()}`;
  return {
    objectId,
    name,
    aliases: [],
    photometry: null,
    radiusSolar: null,
    temperatureKelvin: null,
    selectedSolutionId: `${sourceId}-${name.toLowerCase()}`,
    solutions: [
      {
        id: `${sourceId}-${name.toLowerCase()}`,
        sourceId,
        potentialId: sourceId,
        frame: "sky-north-east-toward-observer",
        nodeConvention: "north-through-east-receding-node",
        timeConvention: "julian-year-J2000",
        timeScale: "unspecified-in-source",
        fittedModel: "relativistic-osculating",
        displayModel: "keplerian-approximation",
        osculatingEpochJulianYear: osculatingEpoch,
        semimajorAxisArcsec: measurement(row, column, "arcsec"),
        eccentricity: measurement(row + 1, column, "dimensionless"),
        inclinationDegrees: measurement(row + 2, column, "deg"),
        ascendingNodeDegrees: measurement(row + 3, column, "deg"),
        argumentPericentreDegrees: measurement(row + 4, column, "deg"),
        pericentreJulianYear: measurement(row + 5, column, "yr"),
      },
    ],
  };
});
const snapshot = {
  schemaVersion: 1,
  sources: [
    {
      id: sourceId,
      label: "GRAVITY Collaboration 2022 · Table 1, four-star fit",
      url: "https://arxiv.org/html/2112.07478v1#A2.T1",
      doi: "10.1051/0004-6361/202142465",
      table: "1",
      sourceSha256: sha256,
      fullResponseSha256: "55120ae99ffbee91c8f0a82102d3c53473be8a930850e31d1af77d84f05e2680",
      excerpt: "sources/gravity2022-table1.html",
      retrievedOn: "2026-11-26",
    },
  ],
  potentials: [
    {
      sourceId,
      id: sourceId,
      centralObjectId: "sagittarius-a-star",
      massSolar: measurement(2, 1, "solar-mass", 1e6),
      distanceParsecs: measurement(3, 1, "pc"),
      assumption:
        "Point-mass Kepler approximation; star masses neglected; period derived from the same fit's mass and angular size. No GR, light-time, lensing or extended mass propagation.",
      periodConvention:
        "P_days = 2*pi*sqrt((a_arcsec*R0_pc*149597870700)^3/(1.3271244e20*M_solar))/86400",
    },
  ],
  stars,
};
const supplement = importGillessen2017(base);
snapshot.sources.push(supplement.source);
snapshot.potentials.push(supplement.potential);
const overlapping = [];
for (const record of supplement.stars) {
  const existing = snapshot.stars.find((star) => star.objectId === record.objectId);
  if (existing) {
    overlapping.push(record.objectId);
    existing.solutions.push(...record.solutions);
    existing.aliases = [...new Set([...existing.aliases, ...record.aliases])];
    existing.publishedPhotometry = record.publishedPhotometry;
    existing.spectralPopulation = record.spectralPopulation;
  } else snapshot.stars.push(record);
}
const audit = {
  sourceRows: supplement.stars.length,
  cataloguedObjects: snapshot.stars.length,
  addedObjects: supplement.stars.length - overlapping.length,
  preservedPrioritySolutions: overlapping,
  orbitSolutions: snapshot.stars.reduce((n, star) => n + star.solutions.length, 0),
  unsupportedBoundMotion: snapshot.stars
    .filter((star) => {
      const solution = star.solutions.find((s) => s.id === star.selectedSolutionId);
      return solution.eccentricity.value >= 1 || solution.semimajorAxisArcsec.value <= 0;
    })
    .map((star) => star.objectId),
};
const outputs = [
  [new URL("galacticCentreCatalog.snapshot.json", base), snapshot],
  [new URL("../reports/galactic-centre-import-audit.json", import.meta.url), audit],
];
for (const [output, value] of outputs) {
  const serialized = `${JSON.stringify(value, null, 2)}\n`;
  if (process.argv.includes("--check")) {
    if (readFileSync(output, "utf8") !== serialized)
      throw new Error("Galactic-centre snapshot is stale");
    console.log(`Source checksums and generated file verified: ${fileURLToPath(output)}`);
  } else {
    writeFileSync(output, serialized);
    console.log(`Wrote ${fileURLToPath(output)} (${snapshot.stars.length} stars).`);
  }
}
