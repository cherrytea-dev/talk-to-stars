const MAGIC = Buffer.from("ATL10WEB", "ascii");
const HEADER_BYTES = 128;
const POINT_STRIDE_BYTES = 24;
const EDGE_STRIDE_BYTES = 24;
const SCHEMA_VERSION = 2;

export const L10_EVOLVING_WEB_BINARY_SCHEMA = Object.freeze({
  magic: "ATL10WEB",
  schemaVersion: SCHEMA_VERSION,
  headerBytes: HEADER_BYTES,
  pointStrideBytes: POINT_STRIDE_BYTES,
  edgeStrideBytes: EDGE_STRIDE_BYTES,
  byteOrder: "little-endian",
});

export function encodeL10EvolvingWebPack(pack) {
  const pointOffset = HEADER_BYTES;
  const edgeOffset = pointOffset + pack.points.length * POINT_STRIDE_BYTES;
  const buffer = Buffer.alloc(edgeOffset + pack.edges.length * EDGE_STRIDE_BYTES);
  MAGIC.copy(buffer, 0);
  buffer.writeUInt16LE(SCHEMA_VERSION, 8);
  buffer.writeUInt16LE(HEADER_BYTES, 10);
  buffer.writeUInt32LE(1, 12);
  buffer.writeUInt32LE(pack.points.length, 16);
  buffer.writeUInt32LE(pack.edges.length, 20);
  buffer.writeUInt32LE(pack.seed >>> 0, 24);
  buffer.writeUInt16LE(POINT_STRIDE_BYTES, 28);
  buffer.writeUInt16LE(EDGE_STRIDE_BYTES, 30);
  buffer.writeUInt32LE(pointOffset, 32);
  buffer.writeUInt32LE(edgeOffset, 36);
  buffer.writeFloatLE(pack.maximumRedshift, 40);
  buffer.writeDoubleLE(pack.radiusParsecs, 48);
  buffer.writeUInt32LE(pack.roleCounts.diffuse, 56);
  buffer.writeUInt32LE(pack.roleCounts.filament, 60);
  buffer.writeUInt32LE(pack.roleCounts.node, 64);
  buffer.writeUInt32LE(pack.roleCounts.constrained, 68);

  pack.points.forEach((point, index) => {
    const offset = pointOffset + index * POINT_STRIDE_BYTES;
    buffer.writeFloatLE(point.x, offset);
    buffer.writeFloatLE(point.y, offset + 4);
    buffer.writeFloatLE(point.z, offset + 8);
    buffer.writeFloatLE(point.density, offset + 12);
    buffer.writeFloatLE(point.redshift, offset + 16);
    buffer.writeUInt8(point.role, offset + 20);
  });
  pack.edges.forEach((edge, index) => {
    const offset = edgeOffset + index * EDGE_STRIDE_BYTES;
    for (let component = 0; component < 6; component += 1) {
      buffer.writeFloatLE(edge[component], offset + component * 4);
    }
  });
  return buffer;
}

export function decodeL10EvolvingWebPack(input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (buffer.length < HEADER_BYTES || !buffer.subarray(0, 8).equals(MAGIC)) {
    throw new Error("Invalid L10 evolving-web binary magic");
  }
  const version = buffer.readUInt16LE(8);
  const headerBytes = buffer.readUInt16LE(10);
  const pointCount = buffer.readUInt32LE(16);
  const edgeCount = buffer.readUInt32LE(20);
  const pointStride = buffer.readUInt16LE(28);
  const edgeStride = buffer.readUInt16LE(30);
  const pointOffset = buffer.readUInt32LE(32);
  const edgeOffset = buffer.readUInt32LE(36);
  if (
    version !== SCHEMA_VERSION ||
    headerBytes !== HEADER_BYTES ||
    pointStride !== POINT_STRIDE_BYTES ||
    edgeStride !== EDGE_STRIDE_BYTES
  ) {
    throw new Error("Unsupported L10 evolving-web binary schema");
  }
  if (
    pointOffset + pointCount * pointStride > buffer.length ||
    edgeOffset + edgeCount * edgeStride > buffer.length
  ) {
    throw new Error("L10 evolving-web binary section exceeds pack bounds");
  }
  const points = [];
  for (let index = 0; index < pointCount; index += 1) {
    const offset = pointOffset + index * pointStride;
    points.push({
      x: buffer.readFloatLE(offset),
      y: buffer.readFloatLE(offset + 4),
      z: buffer.readFloatLE(offset + 8),
      density: buffer.readFloatLE(offset + 12),
      redshift: buffer.readFloatLE(offset + 16),
      role: buffer.readUInt8(offset + 20),
    });
  }
  const edges = [];
  for (let index = 0; index < edgeCount; index += 1) {
    const offset = edgeOffset + index * edgeStride;
    edges.push(
      Array.from({ length: 6 }, (_, component) => buffer.readFloatLE(offset + component * 4)),
    );
  }
  return {
    header: {
      schemaVersion: version,
      pointCount,
      edgeCount,
      seed: buffer.readUInt32LE(24),
      maximumRedshift: buffer.readFloatLE(40),
      radiusParsecs: buffer.readDoubleLE(48),
      roleCounts: {
        diffuse: buffer.readUInt32LE(56),
        filament: buffer.readUInt32LE(60),
        node: buffer.readUInt32LE(64),
        constrained: buffer.readUInt32LE(68),
      },
    },
    points,
    edges,
  };
}
