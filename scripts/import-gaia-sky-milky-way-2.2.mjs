import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { createGunzip, gzipSync } from "node:zlib";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const inputRoot = process.argv[2] ? path.resolve(process.argv[2]) : null;
const outputRoot = process.argv[3]
  ? path.resolve(process.argv[3])
  : path.join(ROOT, "public/assets/gaia-sky-milky-way-2.2");

const SOURCE_URL =
  "https://gaia.ari.uni-heidelberg.de/gaiasky/repository/basedata/004_20190614_v020200/gaiasky_data.tar.gz";
const SOURCE_RADIUS = 2.75;
const LAYERS = [
  { id: "stars", source: "galaxy_Stars.dat.gz", color: "#b9cbe8" },
  { id: "bulge", source: "galaxy_Bulge.dat.gz", color: "#ffbb78" },
  { id: "gas", source: "galaxy_Gas.dat.gz", color: "#6654b8" },
  { id: "hii", source: "galaxy_HII.dat.gz", color: "#ff6aa8" },
  { id: "dust", source: "galaxy_ArmDust.dat.gz", color: "#130d1d" },
];

if (!inputRoot) {
  throw new Error(
    "Usage: node scripts/import-gaia-sky-milky-way-2.2.mjs <directory containing the extracted galaxy/*.dat.gz files> [output]",
  );
}
if (outputRoot === ROOT || outputRoot === path.parse(outputRoot).root) {
  throw new Error(`Refusing unsafe output path: ${outputRoot}`);
}

await mkdir(outputRoot, { recursive: true });
const layers = [];
for (const definition of LAYERS) {
  const sourcePath = path.join(inputRoot, definition.source);
  const points = await readPoints(sourcePath);
  const maxAbs = points.reduce((maximum, value) => Math.max(maximum, Math.abs(value)), 0);
  const coordinateScale = maxAbs / 32_767;
  const quantized = new Int16Array(points.length);
  for (let index = 0; index < points.length; index += 1) {
    quantized[index] = Math.round(points[index] / coordinateScale);
  }
  const payload = Buffer.from(quantized.buffer);
  const compressed = gzipSync(payload, { level: 9 });
  const outputName = `${definition.id}.positions.i16.gz`;
  await writeFile(path.join(outputRoot, outputName), compressed);
  layers.push({
    id: definition.id,
    url: `/assets/gaia-sky-milky-way-2.2/${outputName}`,
    count: points.length / 3,
    coordinateScale,
    color: definition.color,
    sha256: createHash("sha256").update(compressed).digest("hex"),
  });
}

await writeFile(
  path.join(outputRoot, "manifest.json"),
  `${JSON.stringify(
    {
      schemaVersion: 1,
      title: "Gaia Sky 2.2.0 particle-based Milky Way",
      sourceUrl: SOURCE_URL,
      sourceRadius: SOURCE_RADIUS,
      coordinateFrame: "Gaia Sky galactic X/Y plane with Z thickness",
      encoding: "gzip-compressed little-endian signed Int16 XYZ triples",
      layers,
    },
    null,
    2,
  )}\n`,
);

const sourceArchive = process.argv[4] ? path.resolve(process.argv[4]) : null;
const archiveSha = sourceArchive
  ? createHash("sha256")
      .update(await readFile(sourceArchive))
      .digest("hex")
  : "not recorded; rerun with the source archive as the fourth argument";
await writeFile(
  path.join(outputRoot, "ATTRIBUTION.md"),
  `# Gaia Sky 2.2.0 particle-based Milky Way\n\n` +
    `The five compact position layers in this directory were converted from the ` +
    `official Gaia Sky 2.2.0 base-data pack. They reproduce the older billboard-based ` +
    `Milky Way shown in Gaia Sky's 2019 release material.\n\n` +
    `- Source: ${SOURCE_URL}\n` +
    `- Components: stars, bulge, gas, H II regions and arm dust\n` +
    `- Upstream creator/project: Toni Sagristà and the Gaia Sky development team, ` +
    `Astronomisches Rechen-Institut (ZAH), Heidelberg University\n` +
    `- Additional project credit: Stefan Payne-Wardenaar\n` +
    `- Dataset license: CC BY, according to https://gaiasky.space/licenses/\n` +
    `- Source archive SHA-256: ${archiveSha}\n\n` +
    `The importer retains positions, quantises each axis to signed 16-bit integers, and ` +
    `does not copy Gaia Sky application or shader source. Rendering parameters are an ` +
    `independent Three.js approximation of the historical particle treatment.\n`,
);

console.log(
  `Imported ${layers.reduce((total, layer) => total + layer.count, 0).toLocaleString("en-US")} particles into ${outputRoot}`,
);

async function readPoints(sourcePath) {
  const points = [];
  const input = createReadStream(sourcePath).pipe(createGunzip());
  const lines = createInterface({ input, crlfDelay: Infinity });
  for await (const line of lines) {
    const columns = line.trim().split(/\s+/);
    if (columns.length < 3) continue;
    const x = Number(columns[0]);
    const y = Number(columns[1]);
    const z = Number(columns[2]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
    points.push(x, y, z);
  }
  if (points.length === 0) throw new Error(`No particle positions found in ${sourcePath}`);
  return points;
}
