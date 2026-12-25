import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";

const sourcePath = new URL("./data/crab-sitelle/3dmap_XYZflux.fits", import.meta.url);
const output = new URL("../public/assets/supernova-remnants/", import.meta.url);
const bytes = readFileSync(sourcePath);
const sourceSha256 = createHash("sha256").update(bytes).digest("hex");
if (sourceSha256 !== "da365348b258952cd9ea00292f5915c45785e1cb939ff580ad0b43ccf38d0f4e")
  throw new Error("Unreviewed SITELLE source");
const cards = new Map();
let end = 0;
for (let offset = 0; offset < bytes.length; offset += 80) {
  const card = bytes.toString("ascii", offset, offset + 80);
  if (card.startsWith("END ")) {
    end = Math.ceil((offset + 80) / 2880) * 2880;
    break;
  }
  if (card[8] === "=")
    cards.set(card.slice(0, 8).trim(), Number(card.slice(10).split("/")[0].trim()));
}
if (
  !end ||
  cards.get("BITPIX") !== -32 ||
  cards.get("NAXIS1") !== 4 ||
  cards.get("NAXIS2") !== 416573
)
  throw new Error("Unexpected SITELLE FITS layout");
const cellParsecs = 0.01;
const retained = new Map();
const fluxes = [];
for (let index = 0; index < cards.get("NAXIS2"); index++) {
  const values = Array.from({ length: 4 }, (_, channel) =>
    bytes.readFloatBE(end + (index * 4 + channel) * 4),
  );
  if (!values.every(Number.isFinite) || values[3] <= 0)
    throw new Error(`Invalid source row ${index}`);
  fluxes.push(values[3]);
  const key = values
    .slice(0, 3)
    .map((value) => Math.floor(value / cellParsecs))
    .join(",");
  const previous = retained.get(key);
  if (!previous || previous.values[3] < values[3]) retained.set(key, { index, values });
}
const rows = [...retained.values()].sort((a, b) => a.index - b.index);
const pack = Buffer.alloc(16 + rows.length * 20);
pack.write("CRAB3D01", 0, "ascii");
pack.writeUInt32LE(rows.length, 8);
pack.writeUInt32LE(20, 12);
rows.forEach(({ index, values }, row) => {
  values.forEach((value, channel) => pack.writeFloatLE(value, 16 + row * 20 + channel * 4));
  pack.writeUInt32LE(index, 16 + row * 20 + 16);
});
writeFileSync(new URL("crab-sitelle.bin", output), pack);
copyFileSync(
  new URL("./data/crab-sitelle/LICENSE", import.meta.url),
  new URL("SITELLE-LICENSE.txt", output),
);
fluxes.sort((a, b) => a - b);
const manifest = {
  source: "Martin, Milisavljevic & Drissen (2021), MNRAS 502, 1864",
  paperUrl: "https://doi.org/10.1093/mnras/staa4046",
  repository: "https://github.com/thomasorb/M1_paper",
  revision: "af491d4a13d408464ffb3ea75e6a424f6ef5d140",
  sourceFile: "3dmap_XYZflux.fits",
  sourceSha256,
  sourceRows: cards.get("NAXIS2"),
  runtimeRows: rows.length,
  cellParsecs,
  reduction:
    "Brightest original source row in each 0.01 pc voxel; no interpolated positions. Original row index retained.",
  sourceColumns: [
    "image-right / west",
    "image-up / north",
    "receding line of sight",
    "H-alpha flux",
  ],
  sourceCentreRaDegrees: 83.63781644,
  sourceCentreDecDegrees: 22.01879988,
  frameBasis:
    "Author notebook sky plane; small detector rotation from the companion deep-frame WCS. Coordinates retain the source reconstruction scale.",
  detectorRotationRadians: Math.atan2(-1.3277184056293e-6, 8.8975882406699e-5),
  observationEpoch: "2016-11-22/25/26",
  assumptions:
    "Line-of-sight depth is inferred from Doppler velocity under uniform expansion, not a directly photographed depth. Source astrometric registration and expansion differ from the 1999-2000 Hubble image; no image warping or invented rear-side knots.",
  displayColours:
    "Hubble colours projected onto the gas samples, with a warm line-emission floor; not spectroscopic abundance colours. Flux clipped at source 10th/90th percentiles for display.",
  fluxLow: fluxes[Math.floor(fluxes.length * 0.1)],
  fluxHigh: fluxes[Math.floor(fluxes.length * 0.9)],
  license: "GPL-3.0",
  licenseFile: "SITELLE-LICENSE.txt",
  correspondingSource: "scripts/data/crab-sitelle/3dmap_XYZflux.fits",
  runtimeFile: "crab-sitelle.bin",
  bytes: pack.length,
  sha256: createHash("sha256").update(pack).digest("hex"),
};
writeFileSync(
  new URL("crab-sitelle-manifest.json", output),
  JSON.stringify(manifest, null, 2) + "\n",
);
console.log(
  `${manifest.sourceRows} source rows -> ${rows.length} original gas samples; ${pack.length} bytes`,
);

const metadataDirectory = new URL("../src/features/cosmos/data/", import.meta.url);
mkdirSync(metadataDirectory, { recursive: true });
writeFileSync(
  new URL("crabSitelle.snapshot.json", metadataDirectory),
  JSON.stringify(manifest, null, 2) + "\n",
);
