const MAGIC = new Uint8Array([0x41, 0x54, 0x4c, 0x31, 0x31, 0x43, 0x4d, 0x42]);
const HEADER_BYTES = 128;
const SCHEMA_VERSION = 1;
const PIXEL_STRIDE_BYTES = 6;
const LITTLE_ENDIAN = true;

export const PLANCK_CMB_UNAVAILABLE_TEMPERATURE = -32_768;

export interface PlanckCmbBinaryPack {
  header: {
    schemaVersion: 1;
    sourceNside: number;
    runtimeNside: number;
    pixelCount: number;
    ordering: "NESTED";
    frame: "Galactic";
    sourceSha256: string;
    temperatureQuantumMicrokelvin: 1;
    minimumObservedMicrokelvin: number;
    maximumObservedMicrokelvin: number;
    minimumInpaintedMicrokelvin: number;
    maximumInpaintedMicrokelvin: number;
    observedPixels: number;
    inpaintedPixels: number;
    fullConfidencePixels: number;
  };
  observedTemperatureMicrokelvin: Int16Array;
  inpaintedTemperatureMicrokelvin: Int16Array;
  confidence: Uint8Array;
  flags: Uint8Array;
}

export function decodePlanckCmbBinaryPack(input: ArrayBuffer | Uint8Array): PlanckCmbBinaryPack {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength < HEADER_BYTES)
    throw new Error("Planck CMB pack is shorter than its header");
  for (let index = 0; index < MAGIC.length; index += 1) {
    if (bytes[index] !== MAGIC[index]) throw new Error("Invalid Planck CMB binary magic");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint16(8, LITTLE_ENDIAN);
  const headerBytes = view.getUint16(10, LITTLE_ENDIAN);
  const byteOrderFlag = view.getUint32(12, LITTLE_ENDIAN);
  const sourceNside = view.getUint16(16, LITTLE_ENDIAN);
  const runtimeNside = view.getUint16(18, LITTLE_ENDIAN);
  const orderingCode = view.getUint8(20);
  const frameCode = view.getUint8(21);
  const pixelStride = view.getUint16(22, LITTLE_ENDIAN);
  const pixelCount = view.getUint32(24, LITTLE_ENDIAN);
  const pixelOffset = view.getUint32(28, LITTLE_ENDIAN);
  if (version !== SCHEMA_VERSION)
    throw new Error(`Unsupported Planck CMB pack version: ${version}`);
  if (
    headerBytes !== HEADER_BYTES ||
    byteOrderFlag !== 1 ||
    orderingCode !== 1 ||
    frameCode !== 1 ||
    pixelStride !== PIXEL_STRIDE_BYTES
  ) {
    throw new Error("Planck CMB pack header is incompatible with schema v1");
  }
  if (
    pixelCount !== 12 * runtimeNside ** 2 ||
    pixelOffset !== HEADER_BYTES ||
    pixelOffset + pixelCount * pixelStride > bytes.byteLength
  ) {
    throw new Error("Planck CMB pixel section is inconsistent or exceeds pack bounds");
  }

  const observedTemperatureMicrokelvin = new Int16Array(pixelCount);
  const inpaintedTemperatureMicrokelvin = new Int16Array(pixelCount);
  const confidence = new Uint8Array(pixelCount);
  const flags = new Uint8Array(pixelCount);
  for (let index = 0; index < pixelCount; index += 1) {
    const offset = pixelOffset + index * pixelStride;
    observedTemperatureMicrokelvin[index] = view.getInt16(offset, LITTLE_ENDIAN);
    inpaintedTemperatureMicrokelvin[index] = view.getInt16(offset + 2, LITTLE_ENDIAN);
    confidence[index] = view.getUint8(offset + 4);
    flags[index] = view.getUint8(offset + 5);
  }

  return {
    header: {
      schemaVersion: 1,
      sourceNside,
      runtimeNside,
      pixelCount,
      ordering: "NESTED",
      frame: "Galactic",
      sourceSha256: bytesToHex(bytes.subarray(32, 64)),
      temperatureQuantumMicrokelvin: 1,
      minimumObservedMicrokelvin: view.getFloat32(68, LITTLE_ENDIAN),
      maximumObservedMicrokelvin: view.getFloat32(72, LITTLE_ENDIAN),
      minimumInpaintedMicrokelvin: view.getFloat32(76, LITTLE_ENDIAN),
      maximumInpaintedMicrokelvin: view.getFloat32(80, LITTLE_ENDIAN),
      observedPixels: view.getUint32(84, LITTLE_ENDIAN),
      inpaintedPixels: view.getUint32(88, LITTLE_ENDIAN),
      fullConfidencePixels: view.getUint32(92, LITTLE_ENDIAN),
    },
    observedTemperatureMicrokelvin,
    inpaintedTemperatureMicrokelvin,
    confidence,
    flags,
  };
}

export function getPlanckCmbConfidence(pack: PlanckCmbBinaryPack, pixelIndex: number) {
  validatePixelIndex(pack, pixelIndex);
  return pack.confidence[pixelIndex] / 255;
}

export function hasPlanckCmbObservedTemperature(pack: PlanckCmbBinaryPack, pixelIndex: number) {
  validatePixelIndex(pack, pixelIndex);
  return (pack.flags[pixelIndex] & 1) !== 0;
}

export function hasPlanckCmbInpaintedTemperature(pack: PlanckCmbBinaryPack, pixelIndex: number) {
  validatePixelIndex(pack, pixelIndex);
  return (pack.flags[pixelIndex] & 2) !== 0;
}

function validatePixelIndex(pack: PlanckCmbBinaryPack, pixelIndex: number) {
  if (!Number.isInteger(pixelIndex) || pixelIndex < 0 || pixelIndex >= pack.header.pixelCount) {
    throw new RangeError("Planck CMB pixel index is outside the runtime map");
  }
}

function bytesToHex(bytes: Uint8Array) {
  return [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
}
