import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, resolve } from "node:path";

const WIDTH = 3_072;
const HEIGHT = 1_536;
const CUBE_FACE_SIZE = 1_024;
const CUBE_FACE_NAMES = ["px", "nx", "py", "ny", "pz", "nz"];
const GALACTIC_LONGITUDE_BIN_COUNT = 72;
const CONTROL_BAND_MINIMUM_DEGREES = 10;
const CONTROL_BAND_MAXIMUM_DEGREES = 20;
const MODELLED_BAND_MAXIMUM_DEGREES = 10;
const DEFAULT_OBSERVED_OUTPUT = "public/assets/cosmic-background-lab/2mass-xsc-observed.png";
const DEFAULT_MODELLED_OUTPUT = "public/assets/cosmic-background-lab/2mass-xsc-modelled.png";
const EQUATORIAL_TO_GALACTIC = [
  [-0.054_875_560_4, -0.873_437_090_2, -0.483_835_015_5],
  [0.494_109_427_9, -0.444_829_63, 0.746_982_244_5],
  [-0.867_666_149, -0.198_076_373_4, 0.455_983_776_2],
];

const inputArgument = process.argv[2];
if (!inputArgument) {
  throw new Error(
    "Usage: node scripts/bake-2mass-xsc-background.mjs <2mass-xsc.csv> [observed.png] [modelled.png]",
  );
}
const inputPath = resolve(inputArgument);
const observedOutputPath = resolve(process.argv[3] ?? DEFAULT_OBSERVED_OUTPUT);
const modelledOutputPath = resolve(process.argv[4] ?? DEFAULT_MODELLED_OUTPUT);
const observedBake = createBake();
const modelledBake = createBake();
const controlBins = Array.from({ length: GALACTIC_LONGITUDE_BIN_COUNT }, () => []);
const controlSources = [];
const rows = readFileSync(inputPath, "utf8").trim().split("\n");
const columns = rows.shift()?.trim().split(",") ?? [];
const column = Object.fromEntries(columns.map((name, index) => [name, index]));
let observedSourceCount = 0;

for (const row of rows) {
  const fields = row.split(",");
  const ra = numberAt(fields, column.ra);
  const dec = numberAt(fields, column.dec);
  const galacticLatitudeDegrees = numberAt(fields, column.glat);
  const jMagnitude = numberAt(fields, column.j_m_ext);
  const hMagnitude = numberAt(fields, column.h_m_ext);
  const kMagnitude = numberAt(fields, column.k_m_ext);
  const radiusArcseconds = numberAt(fields, column.sup_r_3sig);
  const axisRatio = numberAt(fields, column.sup_ba);
  const positionAngleDegrees = numberAt(fields, column.sup_phi);
  if (
    ![ra, dec, galacticLatitudeDegrees, jMagnitude, hMagnitude, kMagnitude].every(Number.isFinite)
  ) {
    continue;
  }

  const direction = equatorialDirection(ra, dec);
  const galacticCoordinates = equatorialToGalactic(direction);
  const derivedGalacticLatitudeDegrees = (galacticCoordinates.latitude * 180) / Math.PI;
  if (Math.abs(derivedGalacticLatitudeDegrees - galacticLatitudeDegrees) > 0.01) {
    throw new Error(
      `ICRS/Galactic transform mismatch at RA ${ra}, Dec ${dec}: catalogue b=${galacticLatitudeDegrees}, derived b=${derivedGalacticLatitudeDegrees}`,
    );
  }
  // XSC angular sizes are mostly sub-pixel at this whole-sky resolution. The
  // fixed 24x display magnification makes catalogue entries legible while
  // retaining their measured relative size, axis ratio and orientation.
  const majorRadius = clamp(
    (finiteOr(radiusArcseconds, 7.5) / 3_600) * (WIDTH / 360) * 24,
    0.46,
    3.4,
  );
  const shape = clamp(finiteOr(axisRatio, 0.72), 0.16, 1);
  const angle = ((90 - finiteOr(positionAngleDegrees, 0)) * Math.PI) / 180;
  const brightness = 0.16 + 0.66 * clamp((12.5 - kMagnitude) / 5.5, 0, 1) ** 0.72;
  const colour = falseColour(jMagnitude, hMagnitude, kMagnitude);
  const source = { direction, majorRadius, shape, angle, brightness, colour };

  drawCatalogueSource(observedBake, source);
  drawCatalogueSource(modelledBake, source);
  observedSourceCount += 1;

  const absoluteGalacticLatitude = Math.abs(galacticLatitudeDegrees);
  if (
    absoluteGalacticLatitude > CONTROL_BAND_MINIMUM_DEGREES &&
    absoluteGalacticLatitude < CONTROL_BAND_MAXIMUM_DEGREES
  ) {
    const bin = Math.min(
      GALACTIC_LONGITUDE_BIN_COUNT - 1,
      Math.floor((galacticCoordinates.longitude / (Math.PI * 2)) * GALACTIC_LONGITUDE_BIN_COUNT),
    );
    controlBins[bin].push(source);
    controlSources.push(source);
  }
}

if (controlSources.length === 0) {
  throw new Error("The input catalogue contains no sources in the 10° < |b| < 20° control band");
}

const random = mulberry32(0x2a55_c011);
const controlArea =
  Math.sin((CONTROL_BAND_MAXIMUM_DEGREES * Math.PI) / 180) -
  Math.sin((CONTROL_BAND_MINIMUM_DEGREES * Math.PI) / 180);
const modelledArea = Math.sin((MODELLED_BAND_MAXIMUM_DEGREES * Math.PI) / 180);
const modelToControlAreaRatio = modelledArea / controlArea;
let modelledSourceCount = 0;

for (let bin = 0; bin < GALACTIC_LONGITUDE_BIN_COUNT; bin += 1) {
  const smoothedControlCount =
    (controlBins[wrap(bin - 2, GALACTIC_LONGITUDE_BIN_COUNT)].length +
      controlBins[wrap(bin - 1, GALACTIC_LONGITUDE_BIN_COUNT)].length * 2 +
      controlBins[bin].length * 4 +
      controlBins[wrap(bin + 1, GALACTIC_LONGITUDE_BIN_COUNT)].length * 2 +
      controlBins[wrap(bin + 2, GALACTIC_LONGITUDE_BIN_COUNT)].length) /
    10;
  const targetCount = Math.round(smoothedControlCount * modelToControlAreaRatio);
  const templates = controlBins[bin].length > 0 ? controlBins[bin] : controlSources;

  for (let index = 0; index < targetCount; index += 1) {
    const template = templates[Math.floor(random() * templates.length)];
    const longitude = ((bin + random()) / GALACTIC_LONGITUDE_BIN_COUNT) * Math.PI * 2;
    const latitude = Math.asin(
      (random() * 2 - 1) * Math.sin((MODELLED_BAND_MAXIMUM_DEGREES * Math.PI) / 180),
    );
    drawCatalogueSource(modelledBake, {
      ...template,
      direction: galacticToEquatorial(longitude, latitude),
      angle: random() * Math.PI,
    });
    modelledSourceCount += 1;
  }
}

writeBake(observedBake, observedOutputPath, "2mass-xsc-observed-cube");
writeBake(modelledBake, modelledOutputPath, "2mass-xsc-modelled-cube");
console.log(
  `Baked ${observedSourceCount.toLocaleString()} observed 2MASS XSC sources plus ${modelledSourceCount.toLocaleString()} modelled Zone-of-Avoidance sources`,
);

function numberAt(fields, index) {
  return index == null ? Number.NaN : Number(fields[index]);
}

function finiteOr(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function createBake() {
  return {
    equirectangularPixels: createBackground(WIDTH, HEIGHT),
    cubeFaces: CUBE_FACE_NAMES.map((name) => ({
      name,
      pixels: createBackground(CUBE_FACE_SIZE, CUBE_FACE_SIZE),
    })),
  };
}

function drawCatalogueSource(bake, source) {
  const { direction, majorRadius, shape, angle, brightness, colour } = source;
  const longitude = Math.atan2(direction[2], direction[0]);
  const latitude = Math.asin(direction[1]);
  const x = wrap(0.5 - longitude / (Math.PI * 2), 1) * WIDTH;
  const y = (0.5 - latitude / Math.PI) * HEIGHT;

  drawSource(
    bake.equirectangularPixels,
    WIDTH,
    HEIGHT,
    x,
    y,
    majorRadius,
    shape,
    angle,
    brightness,
    colour,
    true,
  );

  const projected = projectDirectionToCube(direction);
  const cubeRadius = majorRadius * ((Math.PI * CUBE_FACE_SIZE) / WIDTH) * (1 / projected.dominant);
  drawSource(
    bake.cubeFaces[projected.face].pixels,
    CUBE_FACE_SIZE,
    CUBE_FACE_SIZE,
    projected.x,
    projected.y,
    cubeRadius,
    shape,
    angle,
    brightness,
    colour,
    false,
  );
}

function writeBake(bake, outputPath, cubeStem) {
  const outputDirectory = dirname(outputPath);
  mkdirSync(outputDirectory, { recursive: true });
  writeFileSync(outputPath, encodePng(WIDTH, HEIGHT, bake.equirectangularPixels));
  for (const face of bake.cubeFaces) {
    writeFileSync(
      resolve(outputDirectory, `${cubeStem}-${face.name}.png`),
      encodePng(CUBE_FACE_SIZE, CUBE_FACE_SIZE, face.pixels),
    );
  }
}

function equatorialDirection(raDegrees, decDegrees) {
  const ra = (raDegrees * Math.PI) / 180;
  const dec = (decDegrees * Math.PI) / 180;
  const cosine = Math.cos(dec);
  return [cosine * Math.cos(ra), Math.sin(dec), cosine * Math.sin(ra)];
}

function equatorialToGalactic([x, y, z]) {
  // Renderer directions use X, declination-up Z, right-ascension Y. The
  // published ICRS rotation matrix expects the conventional X, Y, Z order.
  const standardX = x;
  const standardY = z;
  const standardZ = y;
  const galacticX =
    EQUATORIAL_TO_GALACTIC[0][0] * standardX +
    EQUATORIAL_TO_GALACTIC[0][1] * standardY +
    EQUATORIAL_TO_GALACTIC[0][2] * standardZ;
  const galacticY =
    EQUATORIAL_TO_GALACTIC[1][0] * standardX +
    EQUATORIAL_TO_GALACTIC[1][1] * standardY +
    EQUATORIAL_TO_GALACTIC[1][2] * standardZ;
  const galacticZ =
    EQUATORIAL_TO_GALACTIC[2][0] * standardX +
    EQUATORIAL_TO_GALACTIC[2][1] * standardY +
    EQUATORIAL_TO_GALACTIC[2][2] * standardZ;
  return {
    longitude: wrap(Math.atan2(galacticY, galacticX), Math.PI * 2),
    latitude: Math.asin(clamp(galacticZ, -1, 1)),
  };
}

function galacticToEquatorial(longitude, latitude) {
  const cosine = Math.cos(latitude);
  const galacticX = cosine * Math.cos(longitude);
  const galacticY = cosine * Math.sin(longitude);
  const galacticZ = Math.sin(latitude);
  const standardEquatorial = [
    EQUATORIAL_TO_GALACTIC[0][0] * galacticX +
      EQUATORIAL_TO_GALACTIC[1][0] * galacticY +
      EQUATORIAL_TO_GALACTIC[2][0] * galacticZ,
    EQUATORIAL_TO_GALACTIC[0][1] * galacticX +
      EQUATORIAL_TO_GALACTIC[1][1] * galacticY +
      EQUATORIAL_TO_GALACTIC[2][1] * galacticZ,
    EQUATORIAL_TO_GALACTIC[0][2] * galacticX +
      EQUATORIAL_TO_GALACTIC[1][2] * galacticY +
      EQUATORIAL_TO_GALACTIC[2][2] * galacticZ,
  ];
  return [standardEquatorial[0], standardEquatorial[2], standardEquatorial[1]];
}

function falseColour(jMagnitude, hMagnitude, kMagnitude) {
  const nearInfraredRedness = clamp((jMagnitude - kMagnitude - 0.55) / 1.1, 0, 1);
  const warmDust = clamp((hMagnitude - kMagnitude - 0.12) / 0.65, 0, 1);
  return [
    Math.round(205 + nearInfraredRedness * 43),
    Math.round(211 - warmDust * 34),
    Math.round(221 - nearInfraredRedness * 72),
  ];
}

function createBackground(width, height) {
  const pixels = new Uint8Array(width * height * 4);
  for (let offset = 0; offset < pixels.length; offset += 4) {
    pixels[offset] = 1;
    pixels[offset + 1] = 3;
    pixels[offset + 2] = 7;
    pixels[offset + 3] = 255;
  }
  return pixels;
}

function drawSource(
  pixels,
  width,
  height,
  x,
  y,
  majorRadius,
  axisRatio,
  angle,
  brightness,
  colour,
  wrapX,
) {
  const extent = Math.max(1, Math.ceil(majorRadius * 2.5));
  const minorRadius = Math.max(0.42, majorRadius * axisRatio);
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);

  for (let offsetY = -extent; offsetY <= extent; offsetY += 1) {
    const pixelY = Math.round(y + offsetY);
    if (pixelY < 0 || pixelY >= height) continue;
    for (let offsetX = -extent; offsetX <= extent; offsetX += 1) {
      const along = offsetX * cosine + offsetY * sine;
      const across = -offsetX * sine + offsetY * cosine;
      const radiusSquared =
        (along * along) / (majorRadius * majorRadius) +
        (across * across) / (minorRadius * minorRadius);
      if (radiusSquared > 6.5) continue;

      const profile = Math.exp(-radiusSquared * 0.96) + Math.exp(-radiusSquared * 4.4) * 0.13;
      const alpha = Math.min(0.84, brightness * profile);
      const unwrappedX = Math.round(x + offsetX);
      if (!wrapX && (unwrappedX < 0 || unwrappedX >= width)) continue;
      const pixelX = wrapX ? wrap(unwrappedX, width) : unwrappedX;
      blend(pixels, width, pixelX, pixelY, colour, alpha);
    }
  }
}

function blend(pixels, width, x, y, colour, alpha) {
  const offset = (y * width + x) * 4;
  const inverse = 1 - alpha;
  pixels[offset] = Math.round(pixels[offset] * inverse + colour[0] * alpha);
  pixels[offset + 1] = Math.round(pixels[offset + 1] * inverse + colour[1] * alpha);
  pixels[offset + 2] = Math.round(pixels[offset + 2] * inverse + colour[2] * alpha);
}

function projectDirectionToCube([x, y, z]) {
  const absoluteX = Math.abs(x);
  const absoluteY = Math.abs(y);
  const absoluteZ = Math.abs(z);
  let face;
  let u;
  let v;
  let dominant;

  if (absoluteX >= absoluteY && absoluteX >= absoluteZ) {
    dominant = absoluteX;
    face = x >= 0 ? 0 : 1;
    u = x >= 0 ? -z / dominant : z / dominant;
    v = y / dominant;
  } else if (absoluteY >= absoluteZ) {
    dominant = absoluteY;
    face = y >= 0 ? 2 : 3;
    u = x / dominant;
    v = y >= 0 ? -z / dominant : z / dominant;
  } else {
    dominant = absoluteZ;
    face = z >= 0 ? 4 : 5;
    u = z >= 0 ? x / dominant : -x / dominant;
    v = y / dominant;
  }

  return {
    face,
    x: (u + 1) * 0.5 * (CUBE_FACE_SIZE - 1),
    y: (1 - v) * 0.5 * (CUBE_FACE_SIZE - 1),
    dominant,
  };
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function wrap(value, modulus) {
  return ((value % modulus) + modulus) % modulus;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function encodePng(width, height, rgba) {
  const scanlines = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * (width * 4 + 1);
    scanlines[rowOffset] = 0;
    scanlines.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), rowOffset + 1);
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    signature,
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scanlines, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const chunk = Buffer.alloc(data.length + 12);
  chunk.writeUInt32BE(data.length, 0);
  typeBuffer.copy(chunk, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), data.length + 8);
  return chunk;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}
