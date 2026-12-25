import { access, mkdir, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const inputRoot = process.argv[2] ? path.resolve(process.argv[2]) : null;
const outputRoot = process.argv[3]
  ? path.resolve(process.argv[3])
  : path.join(ROOT, ".data-cache/space-atlas-gaia-dr3-small");
const publicLink = path.join(ROOT, "public/catalog/gaia-dr3-pack");
const PARSEC_DISPLAY_UNITS = 30_856_775.814_913_67;
const OBLIQUITY = (23.4392911 * Math.PI) / 180;
const OVERVIEW_COUNT = 10_000;
const LOD_GRADE_FRACTIONS = [0.005, 0.01, 0.02, 0.04, 0.08, 0.16, 0.28, 0.44, 0.68, 1];

if (!inputRoot) {
  throw new Error(
    "Usage: node scripts/import-gaia-sky-lod.mjs <extracted Gaia Sky catalogue directory> [output]",
  );
}

const metadataPath = path.join(inputRoot, "metadata.bin");
const particlesRoot = path.join(inputRoot, "particles");
await access(metadataPath);
await access(particlesRoot);
if (outputRoot === ROOT || outputRoot === path.parse(outputRoot).root) {
  throw new Error(`Refusing unsafe output path: ${outputRoot}`);
}

const particleNames = new Set(await readdir(particlesRoot));
const metadata = parseMetadata(await readFile(metadataPath));
const rootMetadata = metadata.find((node) => node.depth === 0);
if (!rootMetadata) throw new Error("Gaia Sky metadata does not contain a root node");
const rootParticleName = particleName(rootMetadata.pageId);
const rootRecords = parseParticleFile(await readFile(path.join(particlesRoot, rootParticleName)));
const overview = createSpatialPhotometricOrder(rootRecords).slice(0, OVERVIEW_COUNT);
const metadataById = new Map(metadata.map((node) => [node.pageId, node]));

await rm(outputRoot, { recursive: true, force: true });
await mkdir(outputRoot, { recursive: true });
await symlink(path.relative(outputRoot, particlesRoot), path.join(outputRoot, "particles"));

const root = buildManifestNode(rootMetadata, metadataById, particleNames);
await writeJson(path.join(outputRoot, "overview.json"), overview);
await writeJson(path.join(outputRoot, "manifest.json"), {
  schemaVersion: 3,
  catalogue: "Gaia DR3 Small via Gaia Sky",
  releaseEpoch: 2016,
  generatedAt: new Date().toISOString(),
  sourceUrl: "https://gaiasky.space/resources/datasets/",
  tapMirror: "https://gaia.ari.uni-heidelberg.de/tap",
  query: "Gaia Sky gaia-dr3-small v2 upstream selection",
  selection:
    "8,199,560 Gaia DR3 sources selected by upstream bright/faint relative-parallax-error thresholds; see Gaia Sky dataset.json",
  coordinateFrame:
    "ECLIPJ2000 right-handed renderer axes (+Y north, +Z opposite ecliptic Y), converted from Gaia Sky internal ICRS",
  distanceMethod: "upstream Gaia DR3 parallax-distance selection",
  distanceUnit: "1 display unit = 1 million km",
  columns: [
    "sourceId",
    "x",
    "y",
    "z",
    "raDeg",
    "decDeg",
    "parallaxMas",
    "parallaxErrorMas",
    "pmRaMasYr",
    "pmDecMasYr",
    "radialVelocityKmS",
    "photGMeanMag",
    "bpRp",
    "teffGspphotK",
    "galacticLongitudeDeg",
    "galacticLatitudeDeg",
    "ruwe",
  ],
  sourceCount: rootMetadata.nObjects,
  overviewCount: overview.length,
  lodGradeCount: LOD_GRADE_FRACTIONS.length,
  tileCount: metadata.filter((node) => particleNames.has(particleName(node.pageId))).length,
  overviewUrl: "/catalog/gaia-dr3-pack/overview.json",
  root,
});
await writeFile(
  path.join(outputRoot, "PROVENANCE.md"),
  `# Gaia DR3 Small LOD pack\n\n` +
    `Imported without rewriting particle payloads from Gaia Sky gaia-dr3-small v2.\n\n` +
    `- Upstream objects: ${rootMetadata.nObjects}\n` +
    `- Upstream epoch: J2016.0\n` +
    `- Upstream format: Gaia Sky binary octree v2\n` +
    `- Attribution: ESA/Gaia/DPAC and the Gaia Sky project\n` +
    `- Runtime resolved-source budget: 10,000\n` +
    `- Important: this magnitude- and uncertainty-selected heliocentric catalogue is not a complete external model of the Milky Way.\n`,
);

await rm(publicLink, { recursive: true, force: true });
await symlink(path.relative(path.dirname(publicLink), outputRoot), publicLink);
console.log(
  `Imported ${rootMetadata.nObjects.toLocaleString("en-US")} sources across ${metadata.length} nodes; ` +
    `overview=${overview.length.toLocaleString("en-US")}; public link=${publicLink}`,
);

function parseMetadata(buffer) {
  let offset = 0;
  const token = buffer.readInt32BE(offset);
  offset += 4;
  const version = token < 0 ? buffer.readInt32BE(offset) : 0;
  if (token < 0) offset += 4;
  const count = token < 0 ? buffer.readInt32BE(offset) : token;
  if (token < 0) offset += 4;
  const nodes = [];
  for (let index = 0; index < count; index += 1) {
    const pageId =
      version === 0 ? buffer.readInt32BE(offset) : Number(buffer.readBigInt64BE(offset));
    offset += version === 0 ? 4 : 8;
    const centre = [
      buffer.readFloatBE(offset),
      buffer.readFloatBE(offset + 4),
      buffer.readFloatBE(offset + 8),
    ];
    const size = [
      buffer.readFloatBE(offset + 12),
      buffer.readFloatBE(offset + 16),
      buffer.readFloatBE(offset + 20),
    ];
    offset += 24;
    const children = [];
    for (let child = 0; child < 8; child += 1) {
      children.push(
        version === 0 ? buffer.readInt32BE(offset) : Number(buffer.readBigInt64BE(offset)),
      );
      offset += version === 0 ? 4 : 8;
    }
    const depth = buffer.readInt32BE(offset);
    const nObjects = buffer.readInt32BE(offset + 4);
    const ownObjects = buffer.readInt32BE(offset + 8);
    const childrenCount = buffer.readInt32BE(offset + 12);
    offset += 16;
    nodes.push({ pageId, centre, size, children, depth, nObjects, ownObjects, childrenCount });
  }
  if (offset !== buffer.length)
    throw new Error(`metadata.bin has ${buffer.length - offset} unread bytes`);
  return nodes;
}

function buildManifestNode(metadataNode, metadataById, particleNames) {
  const children = metadataNode.children
    .filter((id) => id >= 0 && metadataById.has(id))
    .map((id) => buildManifestNode(metadataById.get(id), metadataById, particleNames));
  const name = particleName(metadataNode.pageId);
  return {
    id: String(metadataNode.pageId),
    bounds: rendererBounds(metadataNode.centre, metadataNode.size),
    count: metadataNode.ownObjects,
    brightestG: 30,
    lodGradeCounts: nestedLodGradeCounts(metadataNode.ownObjects),
    ...(particleNames.has(name) ? { url: `/catalog/gaia-dr3-pack/particles/${name}` } : {}),
    ...(children.length > 0 ? { children } : {}),
  };
}

function rendererBounds(centre, size) {
  const half = size.map((value) => value / 2);
  const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const point = gaiaSkyToRenderer(
          centre[0] + sx * half[0],
          centre[1] + sy * half[1],
          centre[2] + sz * half[2],
        );
        for (let axis = 0; axis < 3; axis += 1) {
          bounds[axis] = Math.min(bounds[axis], point[axis]);
          bounds[axis + 3] = Math.max(bounds[axis + 3], point[axis]);
        }
      }
    }
  }
  return bounds;
}

function parseParticleFile(buffer) {
  let offset = 0;
  const token = buffer.readInt32BE(offset);
  offset += 4;
  const version = token < 0 ? buffer.readInt32BE(offset) : 1;
  if (token < 0) offset += 4;
  if (version !== 2 && version !== 3) throw new Error(`Unsupported particle version ${version}`);
  const count = buffer.readInt32BE(offset);
  offset += 4;
  const records = [];
  for (let index = 0; index < count; index += 1) {
    const gaiaX = buffer.readDoubleBE(offset);
    const gaiaY = buffer.readDoubleBE(offset + 8);
    const gaiaZ = buffer.readDoubleBE(offset + 16);
    offset += 24;
    offset += 12;
    const pmRa = nullable(buffer.readFloatBE(offset));
    const pmDec = nullable(buffer.readFloatBE(offset + 4));
    const radialVelocity = nullable(buffer.readFloatBE(offset + 8));
    const magnitude = buffer.readFloatBE(offset + 12);
    const bpRp = nullable(buffer.readFloatBE(offset + 20));
    const effectiveTemperature = version === 3 ? nullable(buffer.readFloatBE(offset + 28)) : null;
    offset += version === 2 ? 28 : 32;
    if (version === 2) offset += 4;
    const sourceId = buffer.readBigInt64BE(offset).toString();
    offset += 8;
    const nameLength = buffer.readInt32BE(offset);
    offset += 4 + nameLength * 2;
    const [x, y, z] = gaiaSkyToRenderer(gaiaX, gaiaY, gaiaZ);
    const equatorial = [gaiaZ, gaiaX, gaiaY];
    const distance = Math.hypot(...equatorial);
    const unit = equatorial.map((value) => value / Math.max(distance, 1e-30));
    const [galacticLongitude, galacticLatitude] = equatorialToGalactic(...unit);
    records.push([
      sourceId,
      x,
      y,
      z,
      positiveDegrees(Math.atan2(equatorial[1], equatorial[0])),
      (Math.asin(clamp(unit[2])) * 180) / Math.PI,
      1_000 / (distance / PARSEC_DISPLAY_UNITS),
      effectiveTemperature,
      pmRa,
      pmDec,
      radialVelocity,
      magnitude,
      bpRp,
      null,
      galacticLongitude,
      galacticLatitude,
      null,
    ]);
  }
  if (offset !== buffer.length && buffer.subarray(offset).some((value) => value !== 0)) {
    throw new Error(`Particle file has ${buffer.length - offset} unread bytes`);
  }
  return records;
}

function gaiaSkyToRenderer(gaiaX, gaiaY, gaiaZ) {
  const equatorialX = gaiaZ;
  const equatorialY = gaiaX;
  const equatorialZ = gaiaY;
  const eclipticY = Math.cos(OBLIQUITY) * equatorialY + Math.sin(OBLIQUITY) * equatorialZ;
  const eclipticZ = -Math.sin(OBLIQUITY) * equatorialY + Math.cos(OBLIQUITY) * equatorialZ;
  return [equatorialX, eclipticZ, -eclipticY];
}

function equatorialToGalactic(x, y, z) {
  const galacticX = -0.0548755604 * x - 0.8734370902 * y - 0.4838350155 * z;
  const galacticY = 0.4941094279 * x - 0.44482963 * y + 0.7469822445 * z;
  const galacticZ = -0.867666149 * x - 0.1980763734 * y + 0.4559837762 * z;
  return [
    positiveDegrees(Math.atan2(galacticY, galacticX)),
    (Math.asin(clamp(galacticZ)) * 180) / Math.PI,
  ];
}

function createSpatialPhotometricOrder(records) {
  if (records.length <= 1) return [...records];
  const bounds = boundsFor(records);
  const cellsPerAxis = Math.min(32, Math.max(2, Math.ceil(Math.cbrt(records.length / 4))));
  const cells = new Map();
  for (const record of records) {
    const key = [0, 1, 2]
      .map((axis) => {
        const span = Math.max(bounds[axis + 3] - bounds[axis], 1e-12);
        return Math.min(
          cellsPerAxis - 1,
          Math.max(0, Math.floor(((record[axis + 1] - bounds[axis]) / span) * cellsPerAxis)),
        );
      })
      .join(":");
    const cell = cells.get(key);
    if (cell) cell.push(record);
    else cells.set(key, [record]);
  }
  const ranked = [];
  for (const cell of cells.values()) {
    cell.sort(comparePhotometry);
    cell.forEach((record, localRank) => {
      ranked.push({ record, score: numeric(record[11]) + Math.log2(localRank + 1) * 0.9 });
    });
  }
  ranked.sort((a, b) => a.score - b.score || comparePhotometry(a.record, b.record));
  return ranked.map(({ record }) => record);
}

function boundsFor(records) {
  const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const record of records) {
    for (let axis = 0; axis < 3; axis += 1) {
      bounds[axis] = Math.min(bounds[axis], record[axis + 1]);
      bounds[axis + 3] = Math.max(bounds[axis + 3], record[axis + 1]);
    }
  }
  return bounds;
}

function nestedLodGradeCounts(total) {
  let previous = 0;
  return LOD_GRADE_FRACTIONS.map((fraction, index) => {
    const requested =
      index === LOD_GRADE_FRACTIONS.length - 1 ? total : Math.ceil(total * fraction);
    previous = Math.min(total, Math.max(previous, requested));
    return previous;
  });
}

function comparePhotometry(left, right) {
  return numeric(left[11]) - numeric(right[11]) || String(left[0]).localeCompare(String(right[0]));
}

function numeric(value) {
  return Number.isFinite(value) ? value : 30;
}

function nullable(value) {
  return Number.isFinite(value) ? value : null;
}

function clamp(value) {
  return Math.min(1, Math.max(-1, value));
}

function positiveDegrees(radians) {
  return ((radians * 180) / Math.PI + 360) % 360;
}

function particleName(pageId) {
  return `particles_${String(pageId).padStart(6, "0")}.bin`;
}

async function writeJson(file, value) {
  await writeFile(file, `${JSON.stringify(value)}\n`);
}
