const MAGIC = Buffer.from("ATL11CMB", "ascii");
const HEADER_BYTES = 128;
const PIXEL_STRIDE_BYTES = 6;
const SCHEMA_VERSION = 1;

export const PLANCK_CMB_L11_BINARY_SCHEMA = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  magic: "ATL11CMB",
  byteOrder: "little-endian",
  headerBytes: HEADER_BYTES,
  pixelStrideBytes: PIXEL_STRIDE_BYTES,
  ordering: "NESTED",
  frame: "Galactic",
  record: {
    observedTemperatureMicrokelvin: "int16; -32768 means unavailable",
    inpaintedTemperatureMicrokelvin: "int16; -32768 means unavailable",
    confidence: "uint8; 0..255 maps to admitted-child fraction 0..1",
    flags: "uint8; bit 0 observed, bit 1 inpainted",
  },
});

export function encodePlanckCmbL11BinaryPack(pack) {
  validatePack(pack);
  const pixelCount = pack.observedTemperatureMicrokelvin.length;
  const output = Buffer.alloc(HEADER_BYTES + pixelCount * PIXEL_STRIDE_BYTES);
  MAGIC.copy(output, 0);
  output.writeUInt16LE(SCHEMA_VERSION, 8);
  output.writeUInt16LE(HEADER_BYTES, 10);
  output.writeUInt32LE(1, 12);
  output.writeUInt16LE(pack.sourceNside, 16);
  output.writeUInt16LE(pack.runtimeNside, 18);
  output.writeUInt8(1, 20);
  output.writeUInt8(1, 21);
  output.writeUInt16LE(PIXEL_STRIDE_BYTES, 22);
  output.writeUInt32LE(pixelCount, 24);
  output.writeUInt32LE(HEADER_BYTES, 28);
  Buffer.from(pack.sourceSha256, "hex").copy(output, 32);
  output.writeFloatLE(1, 64);
  output.writeFloatLE(pack.summary.minimumObservedMicrokelvin, 68);
  output.writeFloatLE(pack.summary.maximumObservedMicrokelvin, 72);
  output.writeFloatLE(pack.summary.minimumInpaintedMicrokelvin, 76);
  output.writeFloatLE(pack.summary.maximumInpaintedMicrokelvin, 80);
  output.writeUInt32LE(pack.summary.observedPixels, 84);
  output.writeUInt32LE(pack.summary.inpaintedPixels, 88);
  output.writeUInt32LE(pack.summary.fullConfidencePixels, 92);

  for (let index = 0; index < pixelCount; index += 1) {
    const offset = HEADER_BYTES + index * PIXEL_STRIDE_BYTES;
    output.writeInt16LE(pack.observedTemperatureMicrokelvin[index], offset);
    output.writeInt16LE(pack.inpaintedTemperatureMicrokelvin[index], offset + 2);
    output.writeUInt8(pack.confidence[index], offset + 4);
    output.writeUInt8(pack.flags[index], offset + 5);
  }
  return output;
}

function validatePack(pack) {
  if (!Number.isInteger(pack.sourceNside) || !Number.isInteger(pack.runtimeNside)) {
    throw new Error("Planck CMB NSIDE values must be integers");
  }
  if (pack.sourceNside < pack.runtimeNside || pack.sourceNside % pack.runtimeNside !== 0) {
    throw new Error("Planck CMB runtime NSIDE must evenly divide source NSIDE");
  }
  if (!/^[a-f0-9]{64}$/.test(pack.sourceSha256)) {
    throw new Error("Planck CMB source SHA-256 must contain 64 lowercase hex characters");
  }
  const pixelCount = 12 * pack.runtimeNside ** 2;
  for (const field of [
    "observedTemperatureMicrokelvin",
    "inpaintedTemperatureMicrokelvin",
    "confidence",
    "flags",
  ]) {
    if (pack[field].length !== pixelCount) {
      throw new Error(`Planck CMB ${field} length does not match runtime NSIDE`);
    }
  }
}
