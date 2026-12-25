const MAGIC = new Uint8Array([0x41, 0x54, 0x4c, 0x31, 0x30, 0x45, 0x44, 0x52]);
const HEADER_BYTES = 128;
const SCHEMA_VERSION = 1;
const TRACER_STRIDE_BYTES = 40;
const LITTLE_ENDIAN = true;

const TRACER_CODES = Object.freeze({ QSO: 0, ELG: 1, LRG: 2, BGS: 3 });
const TRACER_NAMES = Object.freeze(["QSO", "ELG", "LRG", "BGS"]);

export const DESI_EDR_L10_BINARY_SCHEMA = Object.freeze({
  magic: "ATL10EDR",
  version: SCHEMA_VERSION,
  byteOrder: "little-endian",
  headerBytes: HEADER_BYTES,
  tracerStrideBytes: TRACER_STRIDE_BYTES,
  targetId: "unsigned-64-bit DESI TARGETID",
  radialMeaning: "observed redshift plus source-provided derived comoving XYZ",
});

export function encodeDesiEdrL10BinaryPack(build) {
  const totalBytes = HEADER_BYTES + build.tracers.length * TRACER_STRIDE_BYTES;
  const bytes = new Uint8Array(totalBytes);
  const view = new DataView(bytes.buffer);
  bytes.set(MAGIC, 0);
  view.setUint16(8, SCHEMA_VERSION, LITTLE_ENDIAN);
  view.setUint16(10, HEADER_BYTES, LITTLE_ENDIAN);
  view.setUint32(12, 1, LITTLE_ENDIAN);
  view.setUint32(16, build.tracers.length, LITTLE_ENDIAN);
  view.setUint32(20, build.manifest.summary.sourceRecords, LITTLE_ENDIAN);
  view.setUint16(24, TRACER_STRIDE_BYTES, LITTLE_ENDIAN);
  view.setUint16(26, build.manifest.sampling.modulo, LITTLE_ENDIAN);
  view.setUint16(28, build.manifest.summary.rosettes, LITTLE_ENDIAN);
  view.setUint32(32, HEADER_BYTES, LITTLE_ENDIAN);
  bytes.set(hexToBytes(build.manifest.source.sha256), 48);
  view.setFloat32(80, build.manifest.summary.minimumRedshift, LITTLE_ENDIAN);
  view.setFloat32(84, build.manifest.summary.maximumRedshift, LITTLE_ENDIAN);

  for (let index = 0; index < build.tracers.length; index += 1) {
    const tracer = build.tracers[index];
    const offset = HEADER_BYTES + index * TRACER_STRIDE_BYTES;
    const tracerCode = TRACER_CODES[tracer.tracer];
    if (tracerCode === undefined) throw new Error(`Unknown DESI tracer: ${tracer.tracer}`);
    const targetId = BigInt(tracer.targetId);
    if (targetId < 0n || targetId > 0xffff_ffff_ffff_ffffn) {
      throw new Error(`DESI TARGETID is outside uint64: ${tracer.targetId}`);
    }
    view.setBigUint64(offset, targetId, LITTLE_ENDIAN);
    view.setFloat32(offset + 8, requiredFinite(tracer.raDegrees, "RA"), LITTLE_ENDIAN);
    view.setFloat32(offset + 12, requiredFinite(tracer.decDegrees, "DEC"), LITTLE_ENDIAN);
    view.setFloat32(offset + 16, requiredFinite(tracer.redshift, "redshift"), LITTLE_ENDIAN);
    view.setFloat32(offset + 20, requiredFinite(tracer.xGlyr, "X"), LITTLE_ENDIAN);
    view.setFloat32(offset + 24, requiredFinite(tracer.yGlyr, "Y"), LITTLE_ENDIAN);
    view.setFloat32(offset + 28, requiredFinite(tracer.zGlyr, "Z"), LITTLE_ENDIAN);
    view.setUint8(offset + 32, tracerCode);
    view.setUint8(offset + 33, tracer.rosette);
    view.setUint16(offset + 34, 0, LITTLE_ENDIAN);
    view.setFloat32(
      offset + 36,
      requiredFinite(tracer.lookbackTimeGyr, "lookback time"),
      LITTLE_ENDIAN,
    );
  }
  return bytes;
}

export function decodeDesiEdrL10BinaryPack(input) {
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
  const stride = view.getUint16(24, LITTLE_ENDIAN);
  const sampleModulo = view.getUint16(26, LITTLE_ENDIAN);
  const rosetteCount = view.getUint16(28, LITTLE_ENDIAN);
  const tracerOffset = view.getUint32(32, LITTLE_ENDIAN);
  if (version !== SCHEMA_VERSION || headerBytes !== HEADER_BYTES || byteOrderFlag !== 1) {
    throw new Error("DESI EDR pack header is incompatible with schema v1");
  }
  if (stride !== TRACER_STRIDE_BYTES || tracerOffset + tracerCount * stride > bytes.byteLength) {
    throw new Error("DESI EDR tracer section is invalid");
  }
  const tracers = [];
  for (let index = 0; index < tracerCount; index += 1) {
    const offset = tracerOffset + index * stride;
    const tracerCode = view.getUint8(offset + 32);
    const tracer = TRACER_NAMES[tracerCode];
    if (!tracer) throw new Error(`Unknown DESI tracer code: ${tracerCode}`);
    tracers.push({
      targetId: view.getBigUint64(offset, LITTLE_ENDIAN).toString(),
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
      schemaVersion: version,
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

function requiredFinite(value, label) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) throw new Error(`DESI ${label} must be finite`);
  return numeric;
}

function hexToBytes(value) {
  if (!/^[0-9a-f]{64}$/i.test(value)) throw new Error("DESI source checksum must be SHA-256 hex");
  return Uint8Array.from(value.match(/../g), (byte) => Number.parseInt(byte, 16));
}

function bytesToHex(bytes) {
  return [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
}
