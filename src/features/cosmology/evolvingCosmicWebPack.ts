const MAGIC = new Uint8Array([0x41, 0x54, 0x4c, 0x31, 0x30, 0x57, 0x45, 0x42]);
const HEADER_BYTES = 128;
const POINT_STRIDE_BYTES = 24;
const EDGE_STRIDE_BYTES = 24;
const LITTLE_ENDIAN = true;

export type EvolvingWebPointRole = "diffuse" | "filament" | "node" | "constrained";

export interface EvolvingWebPoint {
  x: number;
  y: number;
  z: number;
  density: number;
  redshift: number;
  role: EvolvingWebPointRole;
}

export interface EvolvingCosmicWebPack {
  header: {
    schemaVersion: 2;
    pointCount: number;
    edgeCount: number;
    seed: number;
    maximumRedshift: number;
    radiusParsecs: number;
    roleCounts: Record<EvolvingWebPointRole, number>;
  };
  points: EvolvingWebPoint[];
  edges: Float32Array;
}

const ROLES: readonly EvolvingWebPointRole[] = ["diffuse", "filament", "node", "constrained"];

export function decodeEvolvingCosmicWebPack(
  input: ArrayBuffer | Uint8Array,
): EvolvingCosmicWebPack {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength < HEADER_BYTES)
    throw new Error("Evolving-web pack is shorter than its header");
  for (let index = 0; index < MAGIC.length; index += 1) {
    if (bytes[index] !== MAGIC[index]) throw new Error("Invalid evolving-web binary magic");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const schemaVersion = view.getUint16(8, LITTLE_ENDIAN);
  const headerBytes = view.getUint16(10, LITTLE_ENDIAN);
  const pointCount = view.getUint32(16, LITTLE_ENDIAN);
  const edgeCount = view.getUint32(20, LITTLE_ENDIAN);
  const pointStride = view.getUint16(28, LITTLE_ENDIAN);
  const edgeStride = view.getUint16(30, LITTLE_ENDIAN);
  const pointOffset = view.getUint32(32, LITTLE_ENDIAN);
  const edgeOffset = view.getUint32(36, LITTLE_ENDIAN);
  if (
    schemaVersion !== 2 ||
    headerBytes !== HEADER_BYTES ||
    pointStride !== POINT_STRIDE_BYTES ||
    edgeStride !== EDGE_STRIDE_BYTES
  ) {
    throw new Error("Unsupported evolving-web binary schema");
  }
  if (
    pointOffset + pointCount * pointStride > bytes.byteLength ||
    edgeOffset + edgeCount * edgeStride > bytes.byteLength
  ) {
    throw new Error("Evolving-web binary section exceeds pack bounds");
  }

  const points: EvolvingWebPoint[] = [];
  for (let index = 0; index < pointCount; index += 1) {
    const offset = pointOffset + index * pointStride;
    const role = ROLES[view.getUint8(offset + 20)];
    if (!role) throw new Error("Evolving-web point has an unknown role");
    points.push({
      x: view.getFloat32(offset, LITTLE_ENDIAN),
      y: view.getFloat32(offset + 4, LITTLE_ENDIAN),
      z: view.getFloat32(offset + 8, LITTLE_ENDIAN),
      density: view.getFloat32(offset + 12, LITTLE_ENDIAN),
      redshift: view.getFloat32(offset + 16, LITTLE_ENDIAN),
      role,
    });
  }
  const edges = new Float32Array(edgeCount * 6);
  for (let index = 0; index < edges.length; index += 1) {
    edges[index] = view.getFloat32(edgeOffset + index * 4, LITTLE_ENDIAN);
  }
  return {
    header: {
      schemaVersion: 2,
      pointCount,
      edgeCount,
      seed: view.getUint32(24, LITTLE_ENDIAN),
      maximumRedshift: view.getFloat32(40, LITTLE_ENDIAN),
      radiusParsecs: view.getFloat64(48, LITTLE_ENDIAN),
      roleCounts: {
        diffuse: view.getUint32(56, LITTLE_ENDIAN),
        filament: view.getUint32(60, LITTLE_ENDIAN),
        node: view.getUint32(64, LITTLE_ENDIAN),
        constrained: view.getUint32(68, LITTLE_ENDIAN),
      },
    },
    points,
    edges,
  };
}

export function evolvingWebRedshiftAtRadius(normalizedRadius: number, maximumRedshift = 3.5) {
  const radius = Math.min(1, Math.max(0, normalizedRadius));
  if (radius === 0 || maximumRedshift === 0) return 0;
  if (radius === 1) return maximumRedshift;
  const maximumDistance = dimensionlessComovingDistance(maximumRedshift);
  const targetDistance = radius * maximumDistance;
  let lower = 0;
  let upper = maximumRedshift;
  for (let iteration = 0; iteration < 28; iteration += 1) {
    const middle = (lower + upper) / 2;
    if (dimensionlessComovingDistance(middle) < targetDistance) lower = middle;
    else upper = middle;
  }
  return (lower + upper) / 2;
}

function dimensionlessComovingDistance(redshift: number) {
  const intervals = 128;
  const step = redshift / intervals;
  const inverseExpansion = (value: number) =>
    1 / Math.sqrt(0.315 * (1 + value) ** 3 + 0.685);
  let weightedSum = inverseExpansion(0) + inverseExpansion(redshift);
  for (let index = 1; index < intervals; index += 1) {
    weightedSum += (index % 2 === 0 ? 2 : 4) * inverseExpansion(index * step);
  }
  return (weightedSum * step) / 3;
}
