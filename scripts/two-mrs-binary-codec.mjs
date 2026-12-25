const MAGIC = new Uint8Array([0x41, 0x54, 0x32, 0x4d, 0x52, 0x53, 0x31, 0x00]);
const HEADER_BYTES = 128;
const SCHEMA_VERSION = 1;
const TRACER_STRIDE_BYTES = 40;
const DENSITY_TILE_STRIDE_BYTES = 40;
const LITTLE_ENDIAN = true;
const MISSING_INT32 = -2_147_483_648;
const MISSING_UINT16 = 65_535;

const TRACER_FLAG_HAS_CZ = 1 << 0;
const TRACER_FLAG_HAS_CZ_UNCERTAINTY = 1 << 1;
const TRACER_FLAG_HAS_KS_UNCERTAINTY = 1 << 2;

export const TWO_MRS_BINARY_SCHEMA = Object.freeze({
  magic: "AT2MRS1\\0",
  version: SCHEMA_VERSION,
  byteOrder: "little-endian",
  headerBytes: HEADER_BYTES,
  tracerStrideBytes: TRACER_STRIDE_BYTES,
  densityTileStrideBytes: DENSITY_TILE_STRIDE_BYTES,
  missingInt32: MISSING_INT32,
  missingUint16: MISSING_UINT16,
  radialMeaning: "observed solar-system-barycentric cz; no derived distance",
});

export function encodeTwoMrsBinaryPack(build) {
  const textEncoder = new TextEncoder();
  const encodedIds = build.tracers.map((tracer) => textEncoder.encode(tracer.sourceId));
  const stringTableByteLength = encodedIds.reduce((total, id) => total + id.byteLength, 0);
  const tracerOffset = HEADER_BYTES;
  const densityTileOffset = tracerOffset + build.tracers.length * TRACER_STRIDE_BYTES;
  const stringTableOffset =
    densityTileOffset + build.densityTiles.length * DENSITY_TILE_STRIDE_BYTES;
  const totalByteLength = stringTableOffset + stringTableByteLength;
  const bytes = new Uint8Array(totalByteLength);
  const view = new DataView(bytes.buffer);

  bytes.set(MAGIC, 0);
  view.setUint16(8, SCHEMA_VERSION, LITTLE_ENDIAN);
  view.setUint16(10, HEADER_BYTES, LITTLE_ENDIAN);
  view.setUint32(12, 1, LITTLE_ENDIAN);
  view.setUint32(16, build.tracers.length, LITTLE_ENDIAN);
  view.setUint16(20, TRACER_STRIDE_BYTES, LITTLE_ENDIAN);
  view.setUint16(22, DENSITY_TILE_STRIDE_BYTES, LITTLE_ENDIAN);
  view.setUint32(24, build.densityTiles.length, LITTLE_ENDIAN);
  view.setUint16(28, build.manifest.tiling.nside, LITTLE_ENDIAN);
  view.setUint16(30, build.manifest.tiling.radialBinEdgesKmS.length - 1, LITTLE_ENDIAN);
  view.setUint32(32, tracerOffset, LITTLE_ENDIAN);
  view.setUint32(36, densityTileOffset, LITTLE_ENDIAN);
  view.setUint32(40, stringTableOffset, LITTLE_ENDIAN);
  view.setUint32(44, stringTableByteLength, LITTLE_ENDIAN);

  const sourceSha256 = sourceSha256Hex(build.manifest.source.revision);
  bytes.set(hexToBytes(sourceSha256), 48);
  const presentCz = build.tracers
    .map((tracer) => tracer.radialCoordinate.czKmPerSecond)
    .filter((value) => value !== null);
  view.setInt32(80, presentCz.length > 0 ? Math.min(...presentCz) : MISSING_INT32, LITTLE_ENDIAN);
  view.setInt32(84, presentCz.length > 0 ? Math.max(...presentCz) : MISSING_INT32, LITTLE_ENDIAN);
  view.setUint32(88, build.tracers.length - presentCz.length, LITTLE_ENDIAN);

  let stringOffset = 0;
  for (let index = 0; index < build.tracers.length; index += 1) {
    const tracer = build.tracers[index];
    const encodedId = encodedIds[index];
    if (encodedId.byteLength > MISSING_UINT16) {
      throw new Error(`2MRS source ID is too long for binary schema: ${tracer.sourceId}`);
    }
    const offset = tracerOffset + index * TRACER_STRIDE_BYTES;
    const cz = optionalInt32(tracer.radialCoordinate.czKmPerSecond, `${tracer.id}.cz`);
    const czUncertainty = optionalUint16(
      tracer.radialCoordinate.uncertaintyKmPerSecond,
      `${tracer.id}.e_cz`,
    );
    const ksUncertainty = optionalFloat32(
      tracer.photometry.uncertaintyMagnitude,
      `${tracer.id}.e_Kcmag`,
    );
    if (cz === null && czUncertainty !== null) {
      throw new Error(`2MRS tracer ${tracer.id} has cz uncertainty without cz`);
    }
    let flags = 0;
    if (cz !== null) flags |= TRACER_FLAG_HAS_CZ;
    if (czUncertainty !== null) flags |= TRACER_FLAG_HAS_CZ_UNCERTAINTY;
    if (ksUncertainty !== null) flags |= TRACER_FLAG_HAS_KS_UNCERTAINTY;

    view.setUint32(offset, stringOffset, LITTLE_ENDIAN);
    view.setUint16(offset + 4, encodedId.byteLength, LITTLE_ENDIAN);
    view.setUint16(offset + 6, flags, LITTLE_ENDIAN);
    view.setFloat32(
      offset + 8,
      requiredFloat32(tracer.astrometry.raDegrees, `${tracer.id}.ra`),
      LITTLE_ENDIAN,
    );
    view.setFloat32(
      offset + 12,
      requiredFloat32(tracer.astrometry.decDegrees, `${tracer.id}.dec`),
      LITTLE_ENDIAN,
    );
    view.setFloat32(
      offset + 16,
      requiredFloat32(tracer.astrometry.galacticLongitudeDegrees, `${tracer.id}.galacticLongitude`),
      LITTLE_ENDIAN,
    );
    view.setFloat32(
      offset + 20,
      requiredFloat32(tracer.astrometry.galacticLatitudeDegrees, `${tracer.id}.galacticLatitude`),
      LITTLE_ENDIAN,
    );
    view.setInt32(offset + 24, cz ?? MISSING_INT32, LITTLE_ENDIAN);
    view.setUint16(offset + 28, czUncertainty ?? MISSING_UINT16, LITTLE_ENDIAN);
    view.setUint16(offset + 30, 0, LITTLE_ENDIAN);
    view.setFloat32(
      offset + 32,
      requiredFloat32(
        tracer.photometry.extinctionCorrectedKsIsophotalMagnitude,
        `${tracer.id}.Kcmag`,
      ),
      LITTLE_ENDIAN,
    );
    view.setFloat32(offset + 36, ksUncertainty ?? Number.NaN, LITTLE_ENDIAN);

    bytes.set(encodedId, stringTableOffset + stringOffset);
    stringOffset += encodedId.byteLength;
  }

  for (let index = 0; index < build.densityTiles.length; index += 1) {
    const tile = build.densityTiles[index];
    const offset = densityTileOffset + index * DENSITY_TILE_STRIDE_BYTES;
    view.setUint32(offset, requiredUint32(tile.healpix.pixel, `${tile.id}.pixel`), LITTLE_ENDIAN);
    view.setUint16(offset + 4, radialBinFromId(tile.id), LITTLE_ENDIAN);
    view.setUint16(offset + 6, 0, LITTLE_ENDIAN);
    view.setUint32(offset + 8, requiredUint32(tile.count, `${tile.id}.count`), LITTLE_ENDIAN);
    view.setFloat32(
      offset + 12,
      requiredFloat32(tile.meanCzKmPerSecond, `${tile.id}.meanCz`),
      LITTLE_ENDIAN,
    );
    view.setFloat32(
      offset + 16,
      requiredFloat32(tile.meanExtinctionCorrectedKsMagnitude, `${tile.id}.meanKcmag`),
      LITTLE_ENDIAN,
    );
    view.setFloat32(
      offset + 20,
      requiredFloat32(tile.centroidGalacticDegrees.longitude, `${tile.id}.longitude`),
      LITTLE_ENDIAN,
    );
    view.setFloat32(
      offset + 24,
      requiredFloat32(tile.centroidGalacticDegrees.latitude, `${tile.id}.latitude`),
      LITTLE_ENDIAN,
    );
    view.setInt32(
      offset + 28,
      requiredInt32(tile.radialCoordinate.lowerInclusiveKmPerSecond, `${tile.id}.lower`),
      LITTLE_ENDIAN,
    );
    view.setInt32(
      offset + 32,
      requiredInt32(tile.radialCoordinate.upperExclusiveKmPerSecond, `${tile.id}.upper`),
      LITTLE_ENDIAN,
    );
    view.setUint32(offset + 36, 0, LITTLE_ENDIAN);
  }

  return bytes;
}

export function decodeTwoMrsBinaryPack(input) {
  const bytes = asUint8Array(input);
  if (bytes.byteLength < HEADER_BYTES)
    throw new Error("2MRS binary pack is shorter than its header");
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
  const tracers = [];
  for (let index = 0; index < tracerCount; index += 1) {
    const offset = tracerOffset + index * tracerStride;
    const idOffset = view.getUint32(offset, LITTLE_ENDIAN);
    const idLength = view.getUint16(offset + 4, LITTLE_ENDIAN);
    if (idOffset + idLength > stringTableByteLength) {
      throw new Error(`2MRS tracer ${index} ID exceeds string table`);
    }
    const sourceId = decoder.decode(
      bytes.subarray(stringTableOffset + idOffset, stringTableOffset + idOffset + idLength),
    );
    const flags = view.getUint16(offset + 6, LITTLE_ENDIAN);
    tracers.push({
      id: `2mrs:${sourceId}`,
      sourceId,
      astrometry: {
        raDegrees: view.getFloat32(offset + 8, LITTLE_ENDIAN),
        decDegrees: view.getFloat32(offset + 12, LITTLE_ENDIAN),
        galacticLongitudeDegrees: view.getFloat32(offset + 16, LITTLE_ENDIAN),
        galacticLatitudeDegrees: view.getFloat32(offset + 20, LITTLE_ENDIAN),
      },
      radialCoordinate: {
        kind: "observed-barycentric-cz",
        czKmPerSecond:
          flags & TRACER_FLAG_HAS_CZ ? view.getInt32(offset + 24, LITTLE_ENDIAN) : null,
        uncertaintyKmPerSecond:
          flags & TRACER_FLAG_HAS_CZ_UNCERTAINTY
            ? view.getUint16(offset + 28, LITTLE_ENDIAN)
            : null,
      },
      photometry: {
        extinctionCorrectedKsIsophotalMagnitude: view.getFloat32(offset + 32, LITTLE_ENDIAN),
        uncertaintyMagnitude:
          flags & TRACER_FLAG_HAS_KS_UNCERTAINTY
            ? view.getFloat32(offset + 36, LITTLE_ENDIAN)
            : null,
      },
    });
  }

  const densityTiles = [];
  for (let index = 0; index < densityTileCount; index += 1) {
    const offset = densityTileOffset + index * densityTileStride;
    const pixel = view.getUint32(offset, LITTLE_ENDIAN);
    const radialBin = view.getUint16(offset + 4, LITTLE_ENDIAN);
    densityTiles.push({
      id: `2mrs-hp-ring-n${nside}-p${pixel}-cz${radialBin}`,
      healpix: { order: "RING", nside, pixel },
      radialCoordinate: {
        kind: "observed-barycentric-cz-bin",
        lowerInclusiveKmPerSecond: view.getInt32(offset + 28, LITTLE_ENDIAN),
        upperExclusiveKmPerSecond: view.getInt32(offset + 32, LITTLE_ENDIAN),
      },
      count: view.getUint32(offset + 8, LITTLE_ENDIAN),
      meanCzKmPerSecond: view.getFloat32(offset + 12, LITTLE_ENDIAN),
      meanExtinctionCorrectedKsMagnitude: view.getFloat32(offset + 16, LITTLE_ENDIAN),
      centroidGalacticDegrees: {
        longitude: view.getFloat32(offset + 20, LITTLE_ENDIAN),
        latitude: view.getFloat32(offset + 24, LITTLE_ENDIAN),
      },
    });
  }

  return {
    header: {
      schemaVersion: version,
      byteOrder: "little-endian",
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

function radialBinFromId(id) {
  const match = id.match(/-cz(\d+)$/);
  if (!match) throw new Error(`Density tile has no stable radial bin ID: ${id}`);
  return requiredUint16(Number(match[1]), `${id}.radialBin`);
}

function sourceSha256Hex(revision) {
  const match = String(revision ?? "").match(/^sha256:([a-f0-9]{64})$/);
  if (!match) throw new Error(`Invalid 2MRS source revision: ${revision}`);
  return match[1];
}

function requiredFloat32(value, label) {
  if (!Number.isFinite(value)) throw new Error(`Invalid finite binary value ${label}: ${value}`);
  const rounded = Math.fround(value);
  if (!Number.isFinite(rounded)) throw new Error(`Binary float32 overflow ${label}: ${value}`);
  return rounded;
}

function optionalFloat32(value, label) {
  return value === null || value === undefined ? null : requiredFloat32(value, label);
}

function requiredInt32(value, label) {
  if (!Number.isInteger(value) || value < -2_147_483_647 || value > 2_147_483_647) {
    throw new Error(`Invalid binary int32 ${label}: ${value}`);
  }
  return value;
}

function optionalInt32(value, label) {
  return value === null || value === undefined ? null : requiredInt32(value, label);
}

function requiredUint32(value, label) {
  if (!Number.isInteger(value) || value < 0 || value > 4_294_967_295) {
    throw new Error(`Invalid binary uint32 ${label}: ${value}`);
  }
  return value;
}

function requiredUint16(value, label) {
  if (!Number.isInteger(value) || value < 0 || value >= MISSING_UINT16) {
    throw new Error(`Invalid binary uint16 ${label}: ${value}`);
  }
  return value;
}

function optionalUint16(value, label) {
  return value === null || value === undefined ? null : requiredUint16(value, label);
}

function asUint8Array(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  throw new Error("2MRS binary codec expects Uint8Array or ArrayBuffer");
}

function assertSection(bytes, offset, length, label) {
  if (offset < HEADER_BYTES || length < 0 || offset + length > bytes.byteLength) {
    throw new Error(`2MRS ${label} section exceeds pack bounds`);
  }
}

function nullableHeaderInt32(value) {
  return value === MISSING_INT32 ? null : value;
}

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes) {
  return [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
}
