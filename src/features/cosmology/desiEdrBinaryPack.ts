const MAGIC = new Uint8Array([0x41, 0x54, 0x4c, 0x31, 0x30, 0x45, 0x44, 0x52]);
const HEADER_BYTES = 128;
const SCHEMA_VERSION = 1;
const TRACER_STRIDE_BYTES = 40;
const LITTLE_ENDIAN = true;

export type DesiEdrTracerKind = "QSO" | "ELG" | "LRG" | "BGS";

export interface DesiEdrBinaryTracer {
  targetId: string;
  raDegrees: number;
  decDegrees: number;
  redshift: number;
  xGlyr: number;
  yGlyr: number;
  zGlyr: number;
  tracer: DesiEdrTracerKind;
  rosette: number;
  lookbackTimeGyr: number;
}

export interface DesiEdrBinaryPack {
  header: {
    schemaVersion: 1;
    tracerCount: number;
    sourceRecordCount: number;
    sampleModulo: number;
    rosetteCount: number;
    sourceSha256: string;
    minimumRedshift: number;
    maximumRedshift: number;
  };
  tracers: DesiEdrBinaryTracer[];
}

const TRACER_KINDS: readonly DesiEdrTracerKind[] = ["QSO", "ELG", "LRG", "BGS"];

export function decodeDesiEdrBinaryPack(input: ArrayBuffer | Uint8Array): DesiEdrBinaryPack {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength < HEADER_BYTES) throw new Error("DESI EDR pack is shorter than its header");
  for (let index = 0; index < MAGIC.length; index += 1) {
    if (bytes[index] !== MAGIC[index]) throw new Error("Invalid DESI EDR binary magic");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint16(8, LITTLE_ENDIAN);
  const headerBytes = view.getUint16(10, LITTLE_ENDIAN);
  const byteOrderFlag = view.getUint32(12, LITTLE_ENDIAN);
  const tracerCount = view.getUint32(16, LITTLE_ENDIAN);
  const sourceRecordCount = view.getUint32(20, LITTLE_ENDIAN);
  const tracerStride = view.getUint16(24, LITTLE_ENDIAN);
  const sampleModulo = view.getUint16(26, LITTLE_ENDIAN);
  const rosetteCount = view.getUint16(28, LITTLE_ENDIAN);
  const tracerOffset = view.getUint32(32, LITTLE_ENDIAN);
  if (version !== SCHEMA_VERSION) throw new Error(`Unsupported DESI EDR pack version: ${version}`);
  if (headerBytes !== HEADER_BYTES || byteOrderFlag !== 1) {
    throw new Error("DESI EDR pack header is incompatible with schema v1");
  }
  if (tracerStride !== TRACER_STRIDE_BYTES) {
    throw new Error(`Unexpected DESI EDR tracer stride: ${tracerStride}`);
  }
  if (
    tracerOffset !== HEADER_BYTES ||
    tracerOffset + tracerCount * tracerStride > bytes.byteLength
  ) {
    throw new Error("DESI EDR tracer section exceeds pack bounds");
  }

  const tracers: DesiEdrBinaryTracer[] = [];
  for (let index = 0; index < tracerCount; index += 1) {
    const offset = tracerOffset + index * tracerStride;
    const targetId = view.getBigUint64(offset, LITTLE_ENDIAN).toString();
    const tracerCode = view.getUint8(offset + 32);
    const tracer = TRACER_KINDS[tracerCode];
    if (!tracer) throw new Error(`Unknown DESI EDR tracer code: ${tracerCode}`);
    tracers.push({
      targetId,
      raDegrees: view.getFloat32(offset + 8, LITTLE_ENDIAN),
      decDegrees: view.getFloat32(offset + 12, LITTLE_ENDIAN),
      redshift: view.getFloat32(offset + 16, LITTLE_ENDIAN),
      xGlyr: view.getFloat32(offset + 20, LITTLE_ENDIAN),
      yGlyr: view.getFloat32(offset + 24, LITTLE_ENDIAN),
      zGlyr: view.getFloat32(offset + 28, LITTLE_ENDIAN),
      tracer,
      rosette: view.getUint8(offset + 33),
      lookbackTimeGyr: view.getFloat32(offset + 36, LITTLE_ENDIAN),
    });
  }

  return {
    header: {
      schemaVersion: 1,
      tracerCount,
      sourceRecordCount,
      sampleModulo,
      rosetteCount,
      sourceSha256: bytesToHex(bytes.subarray(48, 80)),
      minimumRedshift: view.getFloat32(80, LITTLE_ENDIAN),
      maximumRedshift: view.getFloat32(84, LITTLE_ENDIAN),
    },
    tracers,
  };
}

function bytesToHex(bytes: Uint8Array) {
  return [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
}
