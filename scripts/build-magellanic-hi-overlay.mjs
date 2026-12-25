import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW_ROOT = path.join(ROOT, ".data-cache/hi4pi-magellanic");
const OUTPUT_PATH = path.join(
  ROOT,
  "src/features/extragalactic/data/magellanicHi4pi.snapshot.json",
);
const REFRESH = process.argv.includes("--refresh");
const REBUILD = REFRESH || process.argv.includes("--rebuild");
const STRIDE_PIXELS = 8;
const MINIMUM_LOG_NHI = 18.7;

const SOURCES = {
  columnDensity: {
    file: "hi4pi-hvc-nhi-mag-car.fits.gz",
    url: "https://lambda.gsfc.nasa.gov/data/foregrounds/HI4PI/hvc/hi4pi-hvc-nhi-mag-car.fits.gz",
  },
  gsrVelocity: {
    file: "hi4pi-hvc-vgsr-mag-car.fits.gz",
    url: "https://lambda.gsfc.nasa.gov/data/foregrounds/HI4PI/hvc/hi4pi-hvc-vgsr-mag-car.fits.gz",
  },
};

if (!REBUILD) {
  await verifySnapshot();
  process.exit(0);
}

await mkdir(RAW_ROOT, { recursive: true });
if (REFRESH) await refreshRawSources();

const rawColumnDensity = await readFile(path.join(RAW_ROOT, SOURCES.columnDensity.file));
const rawVelocity = await readFile(path.join(RAW_ROOT, SOURCES.gsrVelocity.file));
const columnDensity = readPrimaryFitsImage(rawColumnDensity);
const velocity = readPrimaryFitsImage(rawVelocity);
assertMatchingGrid(columnDensity, velocity);

const records = [];
for (let row = Math.floor(STRIDE_PIXELS / 2); row < columnDensity.height; row += STRIDE_PIXELS) {
  const bMsDegrees = fitsCoordinate(columnDensity.header, 2, row);
  for (
    let column = Math.floor(STRIDE_PIXELS / 2);
    column < columnDensity.width;
    column += STRIDE_PIXELS
  ) {
    const lMsDegrees = wrapMagellanicLongitude(fitsCoordinate(columnDensity.header, 1, column));
    const component = classifyComponent(lMsDegrees, bMsDegrees);
    if (!component) continue;
    const pixel = row * columnDensity.width + column;
    const logColumnDensity = columnDensity.data.readFloatBE(pixel * 4);
    const velocityGsrKmS = velocity.data.readFloatBE(pixel * 4);
    if (
      !Number.isFinite(logColumnDensity) ||
      logColumnDensity < MINIMUM_LOG_NHI ||
      !Number.isFinite(velocityGsrKmS)
    ) {
      continue;
    }
    records.push({
      id: `hi4pi-${component}-${row}-${column}`,
      component,
      lMsDegrees: round(lMsDegrees, 4),
      bMsDegrees: round(bMsDegrees, 4),
      logColumnDensityCm2: round(logColumnDensity, 4),
      velocityGsrKmS: round(velocityGsrKmS, 2),
    });
  }
}

records.sort(
  (left, right) =>
    left.component.localeCompare(right.component) ||
    right.lMsDegrees - left.lMsDegrees ||
    left.bMsDegrees - right.bMsDegrees,
);

const snapshot = {
  schemaVersion: 1,
  snapshotId: "hi4pi-magellanic-hvc@2018-06-08+schema.1",
  generatedAt: "2018-06-08",
  source: {
    survey: "HI4PI high-velocity H I",
    product: "Westmeier (2018) Magellanic plate carrée column-density and GSR-velocity maps",
    landingPage: "https://lambda.gsfc.nasa.gov/product/foreground/fg_hi4pi_hvhi_info.html",
    publicationDoi: "10.1093/mnras/stx2757",
    angularResolutionArcMinutes: 16.2,
    sensitivity5SigmaColumnDensityCm2: 2.3e18,
    columnDensitySha256: sha256(rawColumnDensity),
    gsrVelocitySha256: sha256(rawVelocity),
  },
  sampling: {
    coordinateFrame: "Magellanic Stream Nidever et al. (2008)",
    stridePixels: STRIDE_PIXELS,
    angularStepDegrees: Math.abs(columnDensity.header.CDELT1) * STRIDE_PIXELS,
    minimumLogColumnDensityCm2: MINIMUM_LOG_NHI,
    components: {
      stream: "-180° ≤ L_MS < -20°, |B_MS| ≤ 20°",
      bridge: "≤5° from the LMC–SMC great-circle chord, excluding 7° Cloud envelopes",
      "smc-envelope": "≤7° from the SMC in Magellanic coordinates",
      "lmc-envelope": "≤7° from the LMC in Magellanic coordinates",
    },
    caveat:
      "Component names are deterministic angular regions of interest in the HI4PI high-velocity map, not cloud-membership classifications. GSR velocity is a spectral coordinate and is never converted into distance.",
  },
  summary: {
    records: records.length,
    components: countBy(records, (record) => record.component),
    minimumVelocityGsrKmS: Math.min(...records.map((record) => record.velocityGsrKmS)),
    maximumVelocityGsrKmS: Math.max(...records.map((record) => record.velocityGsrKmS)),
    minimumLogColumnDensityCm2: Math.min(
      ...records.map((record) => record.logColumnDensityCm2),
    ),
    maximumLogColumnDensityCm2: Math.max(
      ...records.map((record) => record.logColumnDensityCm2),
    ),
  },
  records,
};

await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
await writeFile(OUTPUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(
  `Built ${path.relative(ROOT, OUTPUT_PATH)}: ${records.length} PPV samples ` +
    `(${Object.entries(snapshot.summary.components)
      .map(([component, count]) => `${component} ${count}`)
      .join(", ")}).`,
);

async function refreshRawSources() {
  for (const source of Object.values(SOURCES)) {
    const response = await fetch(source.url, {
      headers: { "user-agent": "talk-to-stars-exg-gas-001/1.0" },
    });
    if (!response.ok) throw new Error(`${source.url} returned HTTP ${response.status}`);
    const body = Buffer.from(await response.arrayBuffer());
    await writeFile(path.join(RAW_ROOT, source.file), body);
    console.log(`Fetched ${source.file}`);
  }
}

async function verifySnapshot() {
  const snapshot = JSON.parse(await readFile(OUTPUT_PATH, "utf8"));
  if (snapshot.schemaVersion !== 1) throw new Error("Unsupported Magellanic H I schema");
  if (snapshot.records.length !== snapshot.summary.records) {
    throw new Error("Magellanic H I record count does not match the summary");
  }
  if (new Set(snapshot.records.map((record) => record.id)).size !== snapshot.records.length) {
    throw new Error("Magellanic H I snapshot contains duplicate samples");
  }
  for (const record of snapshot.records) {
    if (!Number.isFinite(record.velocityGsrKmS)) throw new Error(`Missing velocity for ${record.id}`);
    if (record.logColumnDensityCm2 < snapshot.sampling.minimumLogColumnDensityCm2) {
      throw new Error(`Below-threshold H I sample ${record.id}`);
    }
  }
  console.log(`Verified Magellanic H I snapshot: ${snapshot.records.length} PPV samples.`);
}

function readPrimaryFitsImage(gzipBuffer) {
  const buffer = gunzipSync(gzipBuffer);
  const header = {};
  let endOffset = 0;
  for (let offset = 0; offset < buffer.length; offset += 80) {
    const card = buffer.toString("ascii", offset, offset + 80);
    const key = card.slice(0, 8).trim();
    if (key === "END") {
      endOffset = offset + 80;
      break;
    }
    if (card[8] !== "=") continue;
    const raw = card.slice(10).split("/")[0].trim();
    const unquoted = raw.startsWith("'") ? raw.slice(1, raw.lastIndexOf("'")).trim() : raw;
    const numeric = Number(unquoted);
    header[key] = Number.isFinite(numeric) && unquoted !== "" ? numeric : unquoted;
  }
  if (!endOffset || header.BITPIX !== -32 || header.NAXIS !== 2) {
    throw new Error("Expected a two-dimensional 32-bit floating-point FITS image");
  }
  const width = header.NAXIS1;
  const height = header.NAXIS2;
  const dataOffset = Math.ceil(endOffset / 2_880) * 2_880;
  return {
    header,
    width,
    height,
    data: buffer.subarray(dataOffset, dataOffset + width * height * 4),
  };
}

function assertMatchingGrid(left, right) {
  for (const key of ["NAXIS1", "NAXIS2", "CRPIX1", "CRPIX2", "CRVAL1", "CRVAL2", "CDELT1", "CDELT2"]) {
    if (left.header[key] !== right.header[key]) throw new Error(`FITS grids differ at ${key}`);
  }
}

function fitsCoordinate(header, axis, zeroBasedPixel) {
  return (
    header[`CRVAL${axis}`] +
    (zeroBasedPixel + 1 - header[`CRPIX${axis}`]) * header[`CDELT${axis}`]
  );
}

function classifyComponent(lMsDegrees, bMsDegrees) {
  const smc = { l: -15.53, b: -11.58 };
  const lmc = { l: -0.14, b: 2.43 };
  if (angularDistanceDegrees(lMsDegrees, bMsDegrees, smc.l, smc.b) <= 7) {
    return "smc-envelope";
  }
  if (angularDistanceDegrees(lMsDegrees, bMsDegrees, lmc.l, lmc.b) <= 7) {
    return "lmc-envelope";
  }
  if (distanceToSegment(lMsDegrees, bMsDegrees, lmc.l, lmc.b, smc.l, smc.b) <= 5) {
    return "bridge";
  }
  if (lMsDegrees >= -180 && lMsDegrees < -20 && Math.abs(bMsDegrees) <= 20) {
    return "stream";
  }
  return null;
}

function angularDistanceDegrees(l1, b1, l2, b2) {
  const toRadians = Math.PI / 180;
  const deltaL = (l1 - l2) * toRadians;
  const b1Radians = b1 * toRadians;
  const b2Radians = b2 * toRadians;
  const cosine =
    Math.sin(b1Radians) * Math.sin(b2Radians) +
    Math.cos(b1Radians) * Math.cos(b2Radians) * Math.cos(deltaL);
  return (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI;
}

function distanceToSegment(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSquared));
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}

function wrapMagellanicLongitude(value) {
  let wrapped = value;
  while (wrapped > 90) wrapped -= 360;
  while (wrapped <= -270) wrapped += 360;
  return wrapped;
}

function countBy(records, getKey) {
  return Object.fromEntries(
    [...records.reduce((counts, record) => {
      const key = getKey(record);
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return counts;
    }, new Map())].sort(([left], [right]) => left.localeCompare(right)),
  );
}

function round(value, digits) {
  return Number(value.toFixed(digits));
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}
