const MAGIC = new Uint8Array([0x41, 0x54, 0x32, 0x4d, 0x52, 0x53, 0x31, 0x00]);
const HEADER_BYTES = 128;
const SCHEMA_VERSION = 1;
const TRACER_STRIDE_BYTES = 40;
const DENSITY_TILE_STRIDE_BYTES = 40;
const LITTLE_ENDIAN = true;

const TRACER_FLAG_HAS_CZ = 1 << 0;
const TRACER_FLAG_HAS_CZ_UNCERTAINTY = 1 << 1;
const TRACER_FLAG_HAS_KS_UNCERTAINTY = 1 << 2;

export interface TwoMrsBinaryTracer {
  sourceId: string;
  raDegrees: number;
  decDegrees: number;
  galacticLongitudeDegrees: number;
  galacticLatitudeDegrees: number;
  czKmPerSecond: number | null;
  czUncertaintyKmPerSecond: number | null;
  extinctionCorrectedKsMagnitude: number;
  ksUncertaintyMagnitude: number | null;
}

export interface TwoMrsBinaryDensityTile {
  pixel: number;
  radialBin: number;
  count: number;
  meanCzKmPerSecond: number;
  meanExtinctionCorrectedKsMagnitude: number;
  galacticLongitudeDegrees: number;
  galacticLatitudeDegrees: number;
  lowerCzKmPerSecond: number;
  upperCzKmPerSecond: number;
}

export interface TwoMrsBinaryPack {
  header: {
    schemaVersion: 1;
    tracerCount: number;
    densityTileCount: number;
    nside: number;
    radialBinCount: number;
    sourceSha256: string;
    minimumCzKmPerSecond: number | null;
    maximumCzKmPerSecond: number | null;
    tracersWithoutCz: number;
  };
  tracers: TwoMrsBinaryTracer[];
  densityTiles: TwoMrsBinaryDensityTile[];
}

export function decodeTwoMrsBinaryPack(input: ArrayBuffer | Uint8Array): TwoMrsBinaryPack {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength < HEADER_BYTES) {
    throw new Error("2MRS binary pack is shorter than its header");
  }
  for (let index = 0; index < MAGIC.length; index += 1) {
    if (bytes[index] !== MAGIC[index]) throw new Error("Invalid 2MRS binary magic");
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint16(8, LITTLE_ENDIAN);
  const headerBytes = view.getUint16(10, LITTLE_ENDIAN);
  const byteOrderFlag = view.getUint32(12, LITTLE_ENDIAN);
  if (version !== SCHEMA_VERSION) throw new Error(`Unsupported 2MRS binary version: ${version}`);
  if (headerBytes !== HEADER_BYTES) throw new Error(`Unexpected 2MRS header size: ${headerBytes}`);
  if (byteOrderFlag !== 1) throw new Error("2MRS binary pack is not little-endian");

  const tracerCount = view.getUint32(16, LITTLE_ENDIAN);
  const tracerStride = view.getUint16(20, LITTLE_ENDIAN);
  const densityTileStride = view.getUint16(22, LITTLE_ENDIAN);
  const densityTileCount = view.getUint32(24, LITTLE_ENDIAN);
  const nside = view.getUint16(28, LITTLE_ENDIAN);
  const radialBinCount = view.getUint16(30, LITTLE_ENDIAN);
  const tracerOffset = view.getUint32(32, LITTLE_ENDIAN);
  const densityTileOffset = view.getUint32(36, LITTLE_ENDIAN);
  const stringTableOffset = view.getUint32(40, LITTLE_ENDIAN);
  const stringTableByteLength = view.getUint32(44, LITTLE_ENDIAN);

  if (tracerStride !== TRACER_STRIDE_BYTES || densityTileStride !== DENSITY_TILE_STRIDE_BYTES) {
    throw new Error("2MRS binary record stride does not match schema v1");
  }
  assertSection(bytes, tracerOffset, tracerCount * tracerStride, "tracer records");
  assertSection(bytes, densityTileOffset, densityTileCount * densityTileStride, "density tiles");
  assertSection(bytes, stringTableOffset, stringTableByteLength, "ID string table");
  if (densityTileOffset !== tracerOffset + tracerCount * tracerStride) {
    throw new Error("2MRS density tile section is not contiguous");
  }
  if (stringTableOffset !== densityTileOffset + densityTileCount * densityTileStride) {
    throw new Error("2MRS string table section is not contiguous");
  }

  const decoder = new TextDecoder();
  const tracers: TwoMrsBinaryTracer[] = [];
  for (let index = 0; index < tracerCount; index += 1) {
    const offset = tracerOffset + index * tracerStride;
    const idOffset = view.getUint32(offset, LITTLE_ENDIAN);
    const idLength = view.getUint16(offset + 4, LITTLE_ENDIAN);
    if (idOffset + idLength > stringTableByteLength) {
      throw new Error(`2MRS tracer ${index} ID exceeds string table`);
    }
    const flags = view.getUint16(offset + 6, LITTLE_ENDIAN);
    tracers.push({
      sourceId: decoder.decode(
        bytes.subarray(stringTableOffset + idOffset, stringTableOffset + idOffset + idLength),
      ),
      raDegrees: view.getFloat32(offset + 8, LITTLE_ENDIAN),
      decDegrees: view.getFloat32(offset + 12, LITTLE_ENDIAN),
      galacticLongitudeDegrees: view.getFloat32(offset + 16, LITTLE_ENDIAN),
      galacticLatitudeDegrees: view.getFloat32(offset + 20, LITTLE_ENDIAN),
      czKmPerSecond: flags & TRACER_FLAG_HAS_CZ ? view.getInt32(offset + 24, LITTLE_ENDIAN) : null,
      czUncertaintyKmPerSecond:
        flags & TRACER_FLAG_HAS_CZ_UNCERTAINTY ? view.getUint16(offset + 28, LITTLE_ENDIAN) : null,
      extinctionCorrectedKsMagnitude: view.getFloat32(offset + 32, LITTLE_ENDIAN),
      ksUncertaintyMagnitude:
        flags & TRACER_FLAG_HAS_KS_UNCERTAINTY ? view.getFloat32(offset + 36, LITTLE_ENDIAN) : null,
    });
  }

  const densityTiles: TwoMrsBinaryDensityTile[] = [];
  for (let index = 0; index < densityTileCount; index += 1) {
    const offset = densityTileOffset + index * densityTileStride;
    densityTiles.push({
      pixel: view.getUint32(offset, LITTLE_ENDIAN),
      radialBin: view.getUint16(offset + 4, LITTLE_ENDIAN),
      count: view.getUint32(offset + 8, LITTLE_ENDIAN),
      meanCzKmPerSecond: view.getFloat32(offset + 12, LITTLE_ENDIAN),
      meanExtinctionCorrectedKsMagnitude: view.getFloat32(offset + 16, LITTLE_ENDIAN),
      galacticLongitudeDegrees: view.getFloat32(offset + 20, LITTLE_ENDIAN),
      galacticLatitudeDegrees: view.getFloat32(offset + 24, LITTLE_ENDIAN),
      lowerCzKmPerSecond: view.getInt32(offset + 28, LITTLE_ENDIAN),
      upperCzKmPerSecond: view.getInt32(offset + 32, LITTLE_ENDIAN),
    });
  }

  return {
    header: {
      schemaVersion: 1,
      tracerCount,
      densityTileCount,
      nside,
      radialBinCount,
      sourceSha256: bytesToHex(bytes.subarray(48, 80)),
      minimumCzKmPerSecond: nullableHeaderInt32(view.getInt32(80, LITTLE_ENDIAN)),
      maximumCzKmPerSecond: nullableHeaderInt32(view.getInt32(84, LITTLE_ENDIAN)),
      tracersWithoutCz: view.getUint32(88, LITTLE_ENDIAN),
    },
    tracers,
    densityTiles,
  };
}

function assertSection(bytes: Uint8Array, offset: number, length: number, label: string) {
  if (offset < HEADER_BYTES || length < 0 || offset + length > bytes.byteLength) {
    throw new Error(`2MRS ${label} section exceeds pack bounds`);
  }
}

function nullableHeaderInt32(value: number) {
  return value === -2_147_483_648 ? null : value;
}

function bytesToHex(bytes: Uint8Array) {
  return [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
}
