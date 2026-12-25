import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const sourceId = "gillessen-2017-table3";
const tableUrl =
  "https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=J/ApJ/837/30/table3&-out.all&-out.max=unlimited";
const paperUrl = "https://arxiv.org/pdf/1611.09144v1";
const pdfHash = "3f738f8dfd4ee704a3fda0b8ed82923b32296ce30363e33f47c01574c3173e0f";

function pinned(base, path, expected) {
  const text = readFileSync(new URL(path, base), "utf8");
  const sha256 = createHash("sha256").update(text).digest("hex");
  if (sha256 !== expected) throw new Error(`${path} changed; review source and parser together`);
  return { text, sha256 };
}

export function importGillessen2017(base) {
  const table = pinned(
    base,
    "sources/gillessen2017-table3.tsv",
    "3930bc13595106d58fe0c980cec26278d2eeff03ef7d4dbc04cd40a6cab1f61e",
  );
  const potential = pinned(
    base,
    "sources/gillessen2017-s2-calibration.json",
    "66486e491094f70b6fa6f03d544cf7226efbced932ef8ee254b511e5b6647353",
  );
  const lines = table.text.split(/\r?\n/);
  const header = lines.findIndex((line) => line.startsWith("recno\tStar\t"));
  if (header < 0) throw new Error("Missing CDS column names");
  const columns = lines[header].split("\t");
  const units = lines[header + 1].split("\t").map((v) => v.trim());
  for (const [field, unit] of [
    ["a", "arcsec"],
    ["i", "deg"],
    ["Omega", "deg"],
    ["w", "deg"],
    ["Tp", "yr"],
    ["Per", "yr"],
    ["Kmag", "mag"],
  ]) {
    if (units[columns.indexOf(field)] !== unit) throw new Error(`Unexpected CDS unit for ${field}`);
  }
  const rows = lines
    .slice(header + 3)
    .filter((line) => /^\s*\d+\t/.test(line))
    .map((line) => {
      const values = line.split("\t").map((value) => value.trim());
      return Object.fromEntries(columns.map((field, index) => [field, values[index]]));
    });
  if (rows.length !== 40 || new Set(rows.map((r) => r.Star)).size !== 40)
    throw new Error("Expected 40 distinct published stellar identities");
  const measurement = (row, field, unit) => {
    if (!row[field] || !row[`e_${field}`]) throw new Error(`Missing ${row.Star}:${field}`);
    const value = Number(row[field]);
    const uncertainty = Number(row[`e_${field}`]);
    if (!Number.isFinite(value) || !Number.isFinite(uncertainty) || uncertainty < 0)
      throw new Error(`Invalid ${row.Star}:${field}`);
    return { value, uncertainty, unit, sourceRow: `table3:${row.Star}` };
  };
  const { distanceKpc, massMillionSolar } = JSON.parse(potential.text);
  return {
    source: {
      id: sourceId,
      label: "Gillessen et al. 2017 · Table 3 (CDS)",
      url: tableUrl,
      doi: "10.3847/1538-4357/aa5c41",
      datasetDoi: "10.26093/cds/vizier.18370030",
      table: "3; potential: Table 1 row 3",
      sourceSha256: table.sha256,
      fullResponseSha256: table.sha256,
      excerpt: "sources/gillessen2017-table3.tsv",
      retrievedOn: "2026-11-26",
      additionalExcerpts: [
        {
          path: "sources/gillessen2017-s2-calibration.json",
          sha256: potential.sha256,
          sourceUrl: paperUrl,
          fullResponseSha256: pdfHash,
        },
      ],
    },
    potential: {
      id: sourceId,
      sourceId,
      centralObjectId: "sagittarius-a-star",
      massSolar: {
        value: massMillionSolar.value * 1e6,
        uncertainty: massMillionSolar.uncertainty * 1e6,
        unit: "solar-mass",
        sourceRow: "Table1:3",
      },
      distanceParsecs: {
        value: distanceKpc.value * 1000,
        uncertainty: distanceKpc.uncertainty * 1000,
        unit: "pc",
        sourceRow: "Table1:3",
      },
      assumption:
        "Published combined-S2 point-mass Keplerian potential. Angular sizes use this fit's R0. Published Table 3 periods are retained independently; rounded elements/calibration are not forced into a new orbital fit. No GR, lensing, light-time or extended-mass propagation.",
      periodConvention:
        "Published Table 3 period in Julian years, multiplied by 365.25 days/year; not re-derived from rounded a, M and R0.",
    },
    stars: rows.map((row) => {
      if (!/^[SR]\d+$/.test(row.Star)) throw new Error(`Unexpected stellar name ${row.Star}`);
      if (!["", "e", "l"].includes(row.SpT)) throw new Error(`Unsupported population ${row.SpT}`);
      const kMagnitude = Number(row.Kmag);
      if (!row.Kmag || !Number.isFinite(kMagnitude))
        throw new Error(`Missing K photometry: ${row.Star}`);
      return {
        objectId: `gc-${row.Star.toLowerCase()}`,
        name: row.Star,
        // CDS supplies SIMBAD aliases; its added RA/Dec columns are deliberately NOT imported.
        aliases: row.SimbadName ? [row.SimbadName] : [],
        photometry: null,
        radiusSolar: null,
        temperatureKelvin: null,
        publishedPhotometry: [
          {
            band: "K",
            apparentMagnitude: kMagnitude,
            sourceId,
            sourceRow: `table3:${row.Star}`,
            sourceUrl: tableUrl,
          },
        ],
        spectralPopulation: row.SpT
          ? {
              value: row.SpT === "e" ? "early-type" : "late-type",
              sourceId,
              sourceRow: `table3:${row.Star}`,
            }
          : null,
        selectedSolutionId: `${sourceId}-${row.Star.toLowerCase()}`,
        solutions: [
          {
            id: `${sourceId}-${row.Star.toLowerCase()}`,
            sourceId,
            potentialId: sourceId,
            frame: "sky-north-east-toward-observer",
            nodeConvention: "north-through-east-receding-node",
            timeConvention: "julian-year-J2000",
            timeScale: "unspecified-in-source",
            fittedModel: "keplerian",
            displayModel: "keplerian-approximation",
            osculatingEpochJulianYear: null,
            semimajorAxisArcsec: measurement(row, "a", "arcsec"),
            eccentricity: measurement(row, "e", "dimensionless"),
            inclinationDegrees: measurement(row, "i", "deg"),
            ascendingNodeDegrees: measurement(row, "Omega", "deg"),
            argumentPericentreDegrees: measurement(row, "w", "deg"),
            pericentreJulianYear: measurement(row, "Tp", "yr"),
            publishedPeriodYears: row.Per ? measurement(row, "Per", "yr") : null,
          },
        ],
      };
    }),
  };
}
