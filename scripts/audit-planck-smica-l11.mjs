import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PLANCK_PR3_SMICA_SOURCE = Object.freeze({
  authority: "Planck Collaboration via NASA/IPAC IRSA",
  release: "PR3 (2018)",
  product: "Planck full-mission SMICA CMB temperature and polarization map",
  sourceFile: "COM_CMB_IQU-smica_2048_R3.00_full.fits",
  sourceUrl:
    "https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/maps/component-maps/cmb/COM_CMB_IQU-smica_2048_R3.00_full.fits",
  previewUrl:
    "https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/previews/COM_CMB_IQU-smica_2048_R3.00_full/index.html",
  documentationUrl: "https://irsa.ipac.caltech.edu/data/Planck/release_3/docs/README.html",
  termsUrl: "https://irsa.ipac.caltech.edu/data_use_terms.html",
  mapPaperDoi: "10.1051/0004-6361/201833881",
  cosmologyPaperDoi: "10.1051/0004-6361/201833910",
  sourceByteSize: 2_013_312_960,
  sourceMd5: "ee2fc49a2eb70c2eca0d582e4aae5d05",
  sourceMd5Provenance: "Zenodo record 14173099 mirror metadata",
  // Filled from a complete byte-for-byte stream of the official IRSA file.
  sourceSha256: "60952c645eb33d151905ddf5837477e15ca02a3261feca4ceca3c3feece4f9ac",
  retrieval: {
    checkedAt: "2026-11-16T14:11:28Z",
    lastModified: "2018-06-04T09:47:13Z",
    etag: '"7800b7c0-56dcdd16f2a40"',
    method: "complete HTTP byte-range stream from the official IRSA source",
  },
});

const REQUIRED_MAP_CARDS = Object.freeze({
  "EXT-NAME": "COMP-MAP",
  "AST-COMP": "CMB",
  PIXTYPE: "HEALPIX",
  COORDSYS: "GALACTIC",
  ORDERING: "NESTED",
  NSIDE: 2048,
  METHOD: "SMICA",
  NAXIS2: 50_331_648,
  TTYPE1: "I_STOKES",
  TUNIT1: "K_CMB",
  TTYPE4: "TMASK",
  TTYPE6: "I_STOKES_INP",
  TTYPE9: "TMASKINP",
});

const REQUIRED_BEAM_CARDS = Object.freeze({
  METHOD: "SMICA",
  LMIN: 0,
  TTYPE1: "INT_BEAM",
  LMAX_I: 4096,
});

export function auditPlanckSmicaHeader(headerText, options = {}) {
  const sections = parseFitsHeaderSections(headerText);
  const map = sections.find((section) => section["EXT-NAME"] === "COMP-MAP");
  const beam = sections.find((section) => section.TTYPE1 === "INT_BEAM");
  if (!map) throw new Error("Planck SMICA COMP-MAP header was not found");
  if (!beam) throw new Error("Planck SMICA effective beam header was not found");
  assertCards(map, REQUIRED_MAP_CARDS, "map");
  assertCards(beam, REQUIRED_BEAM_CARDS, "beam");

  const sourceSha256 = options.sourceSha256 ?? PLANCK_PR3_SMICA_SOURCE.sourceSha256;
  const sourceByteSize = options.sourceByteSize ?? PLANCK_PR3_SMICA_SOURCE.sourceByteSize;
  if (!/^[a-f0-9]{64}$/.test(sourceSha256)) {
    throw new Error("Planck SMICA source SHA-256 must contain 64 lowercase hex characters");
  }
  if (!Number.isSafeInteger(sourceByteSize) || sourceByteSize <= 0) {
    throw new Error("Planck SMICA source byte size must be a positive safe integer");
  }

  return {
    schemaVersion: 1,
    snapshotId: `planck-pr3-smica-l11@r3.00+${sourceSha256.slice(0, 12)}`,
    auditedAt: options.auditedAt ?? "2026-11-16",
    publishable: true,
    blockedBy: [],
    source: {
      ...PLANCK_PR3_SMICA_SOURCE,
      sourceByteSize,
      sourceSha256,
      access: "public",
      usageTerms: "IRSA public data; no usage restrictions",
      acknowledgementRequiredByProject: true,
    },
    product: {
      component: "CMB",
      componentSeparationMethod: "SMICA",
      missionCoverage: "full mission",
      healpix: {
        frame: "Galactic",
        ordering: "NESTED",
        nside: map.NSIDE,
        pixelCount: map.NAXIS2,
      },
      temperature: {
        observedComponentSeparatedField: map.TTYPE1,
        observedUnit: map.TUNIT1,
        confidenceMaskField: map.TTYPE4,
        inpaintedField: map.TTYPE6,
        inpaintingMaskField: map.TTYPE9,
      },
      effectiveIntensityBeam: {
        field: beam.TTYPE1,
        minimumMultipole: beam.LMIN,
        maximumMultipole: beam.LMAX_I,
        disclosure:
          "Use the embedded SMICA intensity beam transfer function; do not replace it with an undocumented nominal FWHM.",
      },
    },
    admission: {
      scientificPilotField: "I_STOKES",
      scientificPilotMask: "TMASK",
      continuousDisplayCandidate: "I_STOKES_INP",
      continuousDisplayProvenance: "derived-inpainted",
      polarizationAdmitted: false,
      rawSourceBundled: false,
      runtimeAssetBuilt: options.runtimeAssetBuilt ?? false,
      note:
        options.runtimeAssetBuilt === true
          ? "The source gate and separately checksummed downsampled runtime asset are complete."
          : "The source gate is complete; a separately checksummed, downsampled runtime asset remains future work.",
    },
  };
}

export function parseFitsHeaderSections(headerText) {
  const sections = [];
  let current = {};
  for (const rawLine of String(headerText).split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (line.trim() === "END") {
      if (Object.keys(current).length > 0) sections.push(current);
      current = {};
      continue;
    }
    const match = line.match(/^([A-Z0-9_-]{1,8})\s*=\s*(.*)$/);
    if (!match) continue;
    current[match[1]] = parseFitsValue(match[2]);
  }
  if (Object.keys(current).length > 0) sections.push(current);
  return sections;
}

function parseFitsValue(raw) {
  const value = raw.trimStart();
  if (value.startsWith("'")) {
    const closingQuote = value.indexOf("'", 1);
    if (closingQuote < 0) throw new Error(`Unterminated FITS string card: ${raw}`);
    return value.slice(1, closingQuote).trim();
  }
  const token = value.split("/")[0].trim();
  if (token === "T") return true;
  if (token === "F") return false;
  const numeric = Number(token.replace("D", "E"));
  return Number.isFinite(numeric) ? numeric : token;
}

function assertCards(actual, expected, label) {
  for (const [card, value] of Object.entries(expected)) {
    if (actual[card] !== value) {
      throw new Error(
        `Unexpected Planck SMICA ${label} card ${card}: expected ${value}, received ${actual[card]}`,
      );
    }
  }
}

async function main() {
  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const headerPath = path.join(projectRoot, "scripts/data/planck-pr3-smica-r3.00-header.txt");
  const outputPath = path.join(
    projectRoot,
    "public/assets/observable-universe/source-manifest.json",
  );
  const runtimeAssetPath = path.join(
    projectRoot,
    "public/assets/observable-universe/cmb-temperature.bin",
  );
  const header = await readFile(headerPath, "utf8");
  const runtimeAssetBuilt = await access(runtimeAssetPath).then(
    () => true,
    () => false,
  );
  const manifest = auditPlanckSmicaHeader(header, { runtimeAssetBuilt });
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(manifest, null, 2)}\n`);
  process.stdout.write(`Wrote ${path.relative(projectRoot, outputPath)}\n`);
}

const entryPath = process.argv[1] ? path.resolve(process.argv[1]) : null;
if (entryPath && fileURLToPath(import.meta.url) === entryPath) {
  await main();
}
