import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const WIDTH = 3_072;
const HEIGHT = 1_536;
const CUBE_FACE_SIZE = 1_024;
const CUBE_FACE_NAMES = ["px", "nx", "py", "ny", "pz", "nz"];
const GALAXY_COUNT = 240_000;
const DEFAULT_OUTPUT = "public/assets/cosmic-background-lab/derived-deep-galaxy-bake.png";

const outputPath = resolve(process.argv[2] ?? DEFAULT_OUTPUT);
const outputDirectory = dirname(outputPath);
const equirectangularPixels = createBackground(WIDTH, HEIGHT, 0x5e0f4a21);
const cubeFaces = CUBE_FACE_NAMES.map((name, index) => ({
  name,
  pixels: createBackground(CUBE_FACE_SIZE, CUBE_FACE_SIZE, 0x675a9c31 + index * 0x10001),
}));
const random = mulberry32(0x4c345f35);

for (let index = 0; index < GALAXY_COUNT; index += 1) {
  const { longitude, latitude, direction } = sampleDirection(random);

  const roll = random();
  const majorRadius =
    roll < 0.955
      ? 0.46 + random() * 0.78
      : roll < 0.997
        ? 1.15 + random() * 1.45
        : 2.6 + random() * 3.8;
  const axisRatio = 0.2 + random() ** 0.82 * 0.7;
  const angle = random() * Math.PI;
  const brightness = 0.13 + random() ** 2.65 * 0.59;
  const colour = sampleGalaxyColour(random);
  const x = wrap(longitude / (Math.PI * 2), 1) * WIDTH;
  const y = (0.5 - latitude / Math.PI) * HEIGHT;

  drawGalaxy(
    equirectangularPixels,
    WIDTH,
    HEIGHT,
    x,
    y,
    majorRadius,
    axisRatio,
    angle,
    brightness,
    colour,
    true,
  );

  const projected = projectDirectionToCube(direction);
  const cubeRadius = majorRadius * ((Math.PI * CUBE_FACE_SIZE) / WIDTH) * (1 / projected.dominant);
  drawGalaxy(
    cubeFaces[projected.face].pixels,
    CUBE_FACE_SIZE,
    CUBE_FACE_SIZE,
    projected.x,
    projected.y,
    cubeRadius,
    axisRatio,
    angle,
    brightness,
    colour,
    false,
  );
}

mkdirSync(outputDirectory, { recursive: true });
writeFileSync(outputPath, encodePng(WIDTH, HEIGHT, equirectangularPixels));
for (const face of cubeFaces) {
  writeFileSync(
    resolve(outputDirectory, `derived-deep-galaxy-cube-${face.name}.png`),
    encodePng(CUBE_FACE_SIZE, CUBE_FACE_SIZE, face.pixels),
  );
}
console.log(
  `Baked ${GALAXY_COUNT.toLocaleString()} deterministic galaxy marks to one preview and six cube faces in ${outputDirectory}`,
);

function createBackground(width, height, seed) {
  const pixels = new Uint8Array(width * height * 4);
  const random = mulberry32(seed);
  for (let offset = 0; offset < pixels.length; offset += 4) {
    const grain = Math.floor(random() * 3);
    pixels[offset] = 1 + grain;
    pixels[offset + 1] = 3 + grain;
    pixels[offset + 2] = 7 + grain * 2;
    pixels[offset + 3] = 255;
  }
  return pixels;
}

function drawGalaxy(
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
  const extent = Math.max(1, Math.ceil(majorRadius * 2.6));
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
      if (radiusSquared > 7.2) continue;

      const halo = Math.exp(-radiusSquared * 0.92);
      const core = Math.exp(-radiusSquared * 4.2) * 0.16;
      const alpha = Math.min(0.78, brightness * (halo + core));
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

function sampleGalaxyColour(nextRandom) {
  const family = nextRandom();
  const variation = 0.76 + nextRandom() * 0.28;
  const base = family < 0.32 ? [238, 190, 146] : family < 0.76 ? [216, 214, 205] : [169, 188, 225];
  return base.map((channel) => Math.min(255, Math.round(channel * variation)));
}

function sampleDirection(nextRandom) {
  for (;;) {
    const longitude = nextRandom() * Math.PI * 2;
    const latitude = Math.asin(nextRandom() * 2 - 1);
    const cosine = Math.cos(latitude);
    const x = cosine * Math.cos(longitude);
    const y = Math.sin(latitude);
    const z = cosine * Math.sin(longitude);
    const density =
      0.78 +
      Math.sin(3.1 * x + 4.3 * y - 2.7 * z + 0.4) * 0.055 +
      Math.sin(-5.3 * x + 1.7 * y + 3.8 * z + 2.1) * 0.04 +
      Math.cos(6.1 * x - 3.4 * y + 2.2 * z - 0.8) * 0.025;
    if (nextRandom() < density / 0.9) {
      return { longitude, latitude, direction: [x, y, z] };
    }
  }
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
    Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(
      scanlines,
      rowOffset + 1,
    );
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scanlines, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  typeBuffer.copy(chunk, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 8 + data.length);
  return chunk;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}
