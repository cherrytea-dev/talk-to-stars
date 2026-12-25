import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  PLANCK_CMB_L11_BINARY_SCHEMA,
  encodePlanckCmbL11BinaryPack,
} from "./planck-cmb-l11-binary-codec.mjs";

const SOURCE_FILE = "COM_CMB_IQU-smica_2048_R3.00_full.fits";
const SOURCE_URL =
  "https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/maps/component-maps/cmb/COM_CMB_IQU-smica_2048_R3.00_full.fits";
const SOURCE_SHA256 = "60952c645eb33d151905ddf5837477e15ca02a3261feca4ceca3c3feece4f9ac";
const SOURCE_BYTE_SIZE = 2_013_312_960;
const SOURCE_ROW_BYTES = 40;
const FITS_BLOCK_BYTES = 2880;
const UNAVAILABLE_TEMPERATURE = -32_768;
const DEFAULT_RUNTIME_NSIDE = 256;

export async function buildPlanckCmbL11(inputPath, options = {}) {
  const sourceNsideExpected = options.sourceNside ?? 2048;
  const runtimeNside = options.runtimeNside ?? DEFAULT_RUNTIME_NSIDE;
  const expectedSha256 = options.expectedSha256 ?? SOURCE_SHA256;
  const expectedByteSize = options.expectedByteSize ?? SOURCE_BYTE_SIZE;
  const sourceStat = await stat(inputPath);
  if (expectedByteSize !== null && sourceStat.size !== expectedByteSize) {
    throw new Error(
      `Planck SMICA source byte size mismatch: expected ${expectedByteSize}, received ${sourceStat.size}`,
    );
  }
  const sourceSha256 = await sha256File(inputPath);
  if (expectedSha256 !== null && sourceSha256 !== expectedSha256) {
    throw new Error(`Planck SMICA source checksum mismatch: ${sourceSha256}`);
  }

  const handle = await open(inputPath, "r");
  try {
    const primary = await readFitsHeader(handle, 0);
    const map = await readFitsHeader(handle, primary.nextHduOffset);
    validateMapHeader(map.cards, sourceNsideExpected);
    const sourceNside = map.cards.NSIDE;
    if (!Number.isInteger(runtimeNside) || runtimeNside <= 0 || sourceNside % runtimeNside !== 0) {
      throw new Error("Runtime NSIDE must be a positive integer divisor of source NSIDE");
    }
    const childNsideRatio = sourceNside / runtimeNside;
    if (!isPowerOfTwo(childNsideRatio)) {
      throw new Error("Nested HEALPix downsampling requires a power-of-two NSIDE ratio");
    }
    const childrenPerParent = childNsideRatio ** 2;
    const pixelCount = 12 * runtimeNside ** 2;
    if (map.cards.NAXIS2 !== pixelCount * childrenPerParent) {
      throw new Error("Planck SMICA source row count is inconsistent with its NSIDE");
    }

    const observedTemperatureMicrokelvin = new Int16Array(pixelCount);
    const inpaintedTemperatureMicrokelvin = new Int16Array(pixelCount);
    observedTemperatureMicrokelvin.fill(UNAVAILABLE_TEMPERATURE);
    inpaintedTemperatureMicrokelvin.fill(UNAVAILABLE_TEMPERATURE);
    const confidence = new Uint8Array(pixelCount);
    const flags = new Uint8Array(pixelCount);
    const chunkParentCount = 4096;
    for (let parentStart = 0; parentStart < pixelCount; parentStart += chunkParentCount) {
      const parentCount = Math.min(chunkParentCount, pixelCount - parentStart);
      const sourceBytes = parentCount * childrenPerParent * SOURCE_ROW_BYTES;
      const rows = Buffer.allocUnsafe(sourceBytes);
      const sourceOffset = map.dataOffset + parentStart * childrenPerParent * SOURCE_ROW_BYTES;
      const { bytesRead } = await handle.read(rows, 0, sourceBytes, sourceOffset);
      if (bytesRead !== sourceBytes) throw new Error("Planck SMICA source ended inside COMP-MAP");
      const chunk = downsamplePlanckNestedRows(rows, { childrenPerParent });
      observedTemperatureMicrokelvin.set(chunk.observedTemperatureMicrokelvin, parentStart);
      inpaintedTemperatureMicrokelvin.set(chunk.inpaintedTemperatureMicrokelvin, parentStart);
      confidence.set(chunk.confidence, parentStart);
      flags.set(chunk.flags, parentStart);
    }

    const summary = summarizeRuntimePixels({
      observedTemperatureMicrokelvin,
      inpaintedTemperatureMicrokelvin,
      confidence,
      flags,
    });
    const binary = encodePlanckCmbL11BinaryPack({
      sourceNside,
      runtimeNside,
      sourceSha256,
      observedTemperatureMicrokelvin,
      inpaintedTemperatureMicrokelvin,
      confidence,
      flags,
      summary,
    });
    const binarySha256 = sha256(binary);
    const manifest = {
      schemaVersion: 1,
      snapshotId: `planck-pr3-smica-l11@nside-${runtimeNside}+${sourceSha256.slice(0, 12)}`,
      generatedAt: options.generatedAt ?? "2026-11-16",
      publishable: true,
      blockedBy: [],
      source: {
        authority: "Planck Collaboration via NASA/IPAC IRSA",
        release: "PR3 (2018)",
        product: "Planck full-mission SMICA CMB temperature map",
        file: SOURCE_FILE,
        url: SOURCE_URL,
        byteSize: sourceStat.size,
        sha256: sourceSha256,
        bundled: false,
        fields: {
          observedTemperature: "I_STOKES (K_CMB)",
          confidenceMask: "TMASK",
          inpaintedTemperature: "I_STOKES_INP (K_CMB)",
          embeddedIntensityBeam: "INT_BEAM, multipoles 0..4096",
        },
      },
      frame: {
        angular: "Galactic",
        ordering: "NESTED",
        sourceNside,
        runtimeNside,
        sourcePixelCount: map.cards.NAXIS2,
        runtimePixelCount: pixelCount,
      },
      transform: {
        method: "exact NESTED parent aggregation",
        childrenPerRuntimePixel: childrenPerParent,
        observedTemperature: "arithmetic mean of finite I_STOKES children admitted by TMASK >= 0.5",
        confidence: "fraction of source children admitted by TMASK >= 0.5, quantized to uint8",
        inpaintedTemperature: "arithmetic mean of finite I_STOKES_INP children",
        temperatureQuantization: "nearest integer microkelvin in signed int16",
        polarizationIncluded: false,
        beamSamplesIncluded: false,
        beamDisclosure:
          "Runtime angular sampling does not replace the embedded SMICA INT_BEAM provenance recorded by the source manifest.",
      },
      provenance: {
        observedTemperature: "observed-component-separated",
        confidence: "quality-mask",
        inpaintedTemperature: "derived-inpainted",
      },
      binarySchema: PLANCK_CMB_L11_BINARY_SCHEMA,
      summary,
      assets: {
        renderPack: {
          file: "cmb-temperature.bin",
          byteSize: binary.byteLength,
          sha256: binarySha256,
        },
      },
    };
    return { manifest, binary };
  } finally {
    await handle.close();
  }
}

export function downsamplePlanckNestedRows(rows, options) {
  const childrenPerParent = options.childrenPerParent;
  const parentStride = childrenPerParent * SOURCE_ROW_BYTES;
  if (!Number.isInteger(childrenPerParent) || childrenPerParent <= 0) {
    throw new Error("childrenPerParent must be a positive integer");
  }
  if (rows.byteLength % parentStride !== 0) {
    throw new Error("Planck SMICA row chunk does not contain complete NESTED parents");
  }
  const parentCount = rows.byteLength / parentStride;
  const observedTemperatureMicrokelvin = new Int16Array(parentCount);
  const inpaintedTemperatureMicrokelvin = new Int16Array(parentCount);
  observedTemperatureMicrokelvin.fill(UNAVAILABLE_TEMPERATURE);
  inpaintedTemperatureMicrokelvin.fill(UNAVAILABLE_TEMPERATURE);
  const confidence = new Uint8Array(parentCount);
  const flags = new Uint8Array(parentCount);

  for (let parent = 0; parent < parentCount; parent += 1) {
    let observedSum = 0;
    let observedCount = 0;
    let inpaintedSum = 0;
    let inpaintedCount = 0;
    for (let child = 0; child < childrenPerParent; child += 1) {
      const offset = parent * parentStride + child * SOURCE_ROW_BYTES;
      const observedKelvin = rows.readFloatBE(offset);
      const mask = rows.readFloatBE(offset + 12);
      const inpaintedKelvin = rows.readFloatBE(offset + 20);
      if (mask >= 0.5 && isValidTemperature(observedKelvin)) {
        observedSum += observedKelvin;
        observedCount += 1;
      }
      if (isValidTemperature(inpaintedKelvin)) {
        inpaintedSum += inpaintedKelvin;
        inpaintedCount += 1;
      }
    }
    confidence[parent] = Math.round((observedCount / childrenPerParent) * 255);
    if (observedCount > 0) {
      observedTemperatureMicrokelvin[parent] = quantizeMicrokelvin(observedSum / observedCount);
      flags[parent] |= 1;
    }
    if (inpaintedCount > 0) {
      inpaintedTemperatureMicrokelvin[parent] = quantizeMicrokelvin(inpaintedSum / inpaintedCount);
      flags[parent] |= 2;
    }
  }
  return {
    observedTemperatureMicrokelvin,
    inpaintedTemperatureMicrokelvin,
    confidence,
    flags,
  };
}

function summarizeRuntimePixels(pack) {
  let minimumObservedMicrokelvin = Number.POSITIVE_INFINITY;
  let maximumObservedMicrokelvin = Number.NEGATIVE_INFINITY;
  let minimumInpaintedMicrokelvin = Number.POSITIVE_INFINITY;
  let maximumInpaintedMicrokelvin = Number.NEGATIVE_INFINITY;
  let observedPixels = 0;
  let inpaintedPixels = 0;
  let fullConfidencePixels = 0;
  for (let index = 0; index < pack.flags.length; index += 1) {
    if ((pack.flags[index] & 1) !== 0) {
      const value = pack.observedTemperatureMicrokelvin[index];
      minimumObservedMicrokelvin = Math.min(minimumObservedMicrokelvin, value);
      maximumObservedMicrokelvin = Math.max(maximumObservedMicrokelvin, value);
      observedPixels += 1;
    }
    if ((pack.flags[index] & 2) !== 0) {
      const value = pack.inpaintedTemperatureMicrokelvin[index];
      minimumInpaintedMicrokelvin = Math.min(minimumInpaintedMicrokelvin, value);
      maximumInpaintedMicrokelvin = Math.max(maximumInpaintedMicrokelvin, value);
      inpaintedPixels += 1;
    }
    if (pack.confidence[index] === 255) fullConfidencePixels += 1;
  }
  if (observedPixels === 0 || inpaintedPixels === 0) {
    throw new Error("Planck CMB runtime pack has no usable temperature pixels");
  }
  return {
    pixelCount: pack.flags.length,
    observedPixels,
    inpaintedPixels,
    fullConfidencePixels,
    minimumObservedMicrokelvin,
    maximumObservedMicrokelvin,
    minimumInpaintedMicrokelvin,
    maximumInpaintedMicrokelvin,
  };
}

async function readFitsHeader(handle, offset) {
  const cards = {};
  let blockOffset = offset;
  let foundEnd = false;
  while (!foundEnd) {
    const block = Buffer.alloc(FITS_BLOCK_BYTES);
    const { bytesRead } = await handle.read(block, 0, FITS_BLOCK_BYTES, blockOffset);
    if (bytesRead !== FITS_BLOCK_BYTES) throw new Error("FITS source ended inside a header");
    for (let cardOffset = 0; cardOffset < FITS_BLOCK_BYTES; cardOffset += 80) {
      const card = block.toString("ascii", cardOffset, cardOffset + 80);
      const key = card.slice(0, 8).trim();
      if (key === "END") {
        foundEnd = true;
        break;
      }
      if (card[8] === "=") cards[key] = parseFitsValue(card.slice(10));
    }
    blockOffset += FITS_BLOCK_BYTES;
  }
  const dataOffset = blockOffset;
  const dataBytes = calculateFitsDataBytes(cards);
  const paddedDataBytes = Math.ceil(dataBytes / FITS_BLOCK_BYTES) * FITS_BLOCK_BYTES;
  return { cards, dataOffset, nextHduOffset: dataOffset + paddedDataBytes };
}

function calculateFitsDataBytes(cards) {
  if (cards.XTENSION === "BINTABLE") {
    return cards.NAXIS1 * cards.NAXIS2 + (cards.PCOUNT ?? 0);
  }
  if (!cards.NAXIS) return 0;
  let elements = 1;
  for (let axis = 1; axis <= cards.NAXIS; axis += 1) elements *= cards[`NAXIS${axis}`];
  return (Math.abs(cards.BITPIX) / 8) * elements;
}

function parseFitsValue(raw) {
  const value = raw.trimStart();
  if (value.startsWith("'")) return value.slice(1, value.indexOf("'", 1)).trim();
  const token = value.split("/")[0].trim();
  if (token === "T") return true;
  if (token === "F") return false;
  const numeric = Number(token.replace("D", "E"));
  return Number.isFinite(numeric) ? numeric : token;
}

function validateMapHeader(cards, sourceNside) {
  const expected = {
    XTENSION: "BINTABLE",
    NAXIS1: SOURCE_ROW_BYTES,
    "EXT-NAME": "COMP-MAP",
    PIXTYPE: "HEALPIX",
    COORDSYS: "GALACTIC",
    ORDERING: "NESTED",
    NSIDE: sourceNside,
    TTYPE1: "I_STOKES",
    TTYPE4: "TMASK",
    TTYPE6: "I_STOKES_INP",
  };
  for (const [key, value] of Object.entries(expected)) {
    if (cards[key] !== value) {
      throw new Error(`Unexpected Planck SMICA FITS card ${key}: ${cards[key]}`);
    }
  }
}

function isValidTemperature(value) {
  return Number.isFinite(value) && Math.abs(value) < 1;
}

function quantizeMicrokelvin(kelvin) {
  const microkelvin = kelvin * 1_000_000;
  const value = Math.round(microkelvin + Math.sign(microkelvin) * 1e-6);
  if (value <= UNAVAILABLE_TEMPERATURE || value > 32_767) {
    throw new Error(`Planck CMB temperature ${value} µK exceeds the int16 runtime range`);
  }
  return value;
}

function isPowerOfTwo(value) {
  return Number.isInteger(value) && value > 0 && (value & (value - 1)) === 0;
}

function sha256(input) {
  return createHash("sha256").update(input).digest("hex");
}

async function sha256File(inputPath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(inputPath)) hash.update(chunk);
  return hash.digest("hex");
}

async function main() {
  const args = parseArguments(process.argv.slice(2));
  if (!args.input) throw new Error("Usage: build-planck-cmb-l11.mjs --input <source.fits>");
  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const outputDirectory = path.resolve(
    projectRoot,
    args.output ?? "public/assets/observable-universe",
  );
  const build = await buildPlanckCmbL11(path.resolve(args.input), {
    runtimeNside: args.runtimeNside ? Number(args.runtimeNside) : DEFAULT_RUNTIME_NSIDE,
  });
  await mkdir(outputDirectory, { recursive: true });
  await writeFile(path.join(outputDirectory, "cmb-temperature.bin"), build.binary);
  await writeFile(
    path.join(outputDirectory, "cmb-runtime-manifest.json"),
    `${JSON.stringify(build.manifest, null, 2)}\n`,
  );
  process.stdout.write(
    `Wrote ${path.relative(projectRoot, outputDirectory)}/cmb-temperature.bin (${build.binary.byteLength} bytes)\n`,
  );
}

function parseArguments(args) {
  const result = {};
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--input") result.input = args[++index];
    else if (argument === "--output") result.output = args[++index];
    else if (argument === "--runtime-nside") result.runtimeNside = args[++index];
    else throw new Error(`Unknown argument: ${argument}`);
  }
  return result;
}

const entryPath = process.argv[1] ? path.resolve(process.argv[1]) : null;
if (entryPath && fileURLToPath(import.meta.url) === entryPath) await main();
