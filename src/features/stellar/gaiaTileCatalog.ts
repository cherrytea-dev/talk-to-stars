import { STELLAR_MAX_VISIBLE_SOURCES } from "./stellarPointBudget";

export type GaiaTileRecord = readonly [
  sourceId: string,
  x: number,
  y: number,
  z: number,
  raDeg: number,
  decDeg: number,
  parallaxMas: number,
  parallaxErrorMas: number | null,
  pmRaMasYr: number | null,
  pmDecMasYr: number | null,
  radialVelocityKmS: number | null,
  photGMeanMag: number,
  bpRp: number | null,
  teffGspphotK: number | null,
  galacticLongitudeDeg: number,
  galacticLatitudeDeg: number,
  ruwe: number | null,
];

export interface GaiaTileNode {
  id: string;
  bounds: [number, number, number, number, number, number];
  count: number;
  brightestG: number;
  /** Cumulative source counts for ten nested photometric/spatial LOD grades. */
  lodGradeCounts?: number[];
  url?: string;
  children?: GaiaTileNode[];
}

export interface GaiaTileManifest {
  schemaVersion: number;
  catalogue: string;
  releaseEpoch: number;
  generatedAt: string;
  sourceUrl: string;
  tapMirror: string;
  query: string;
  selection: string;
  coordinateFrame: string;
  distanceMethod: string;
  distanceUnit: string;
  columns: string[];
  sourceCount: number;
  overviewCount: number;
  lodGradeCount?: number;
  tileCount: number;
  overviewUrl: string;
  root: GaiaTileNode;
}

export interface GaiaTileView {
  position: readonly [number, number, number];
  forward: readonly [number, number, number];
  verticalFovDegrees: number;
  aspect: number;
}

export interface PhotometricSelection {
  records: GaiaTileRecord[];
  unresolvedFluxFraction: number;
  gradeCounts: number[];
}

export const GAIA_MAX_VISIBLE_SOURCES = STELLAR_MAX_VISIBLE_SOURCES;
export const GAIA_LOD_GRADE_COUNT = 10;
export const GAIA_MAX_RUNTIME_TILE_RECORDS = 1_024;

const PARSEC_DISPLAY_UNITS = 30_856_775.814_913_67;
const OBLIQUITY_RADIANS = (23.4392911 * Math.PI) / 180;

const LOD_GRADE_FRACTIONS = [0.005, 0.01, 0.02, 0.04, 0.08, 0.16, 0.28, 0.44, 0.68, 1];

export function mergeGaiaResidentRecords(
  overview: ReadonlyMap<string, GaiaTileRecord>,
  residentTiles: Iterable<readonly GaiaTileRecord[]>,
) {
  const records = new Map(overview);
  for (const tileRecords of residentTiles) {
    for (const record of tileRecords) records.set(record[0], record);
  }
  return [...records.values()];
}

export function selectPhotometricRecords(
  records: readonly GaiaTileRecord[],
  limit: number,
  excludedSourceIds: ReadonlySet<string> = new Set(),
): PhotometricSelection {
  const candidates = records.filter((record) => !excludedSourceIds.has(record[0]));
  const ordered = createSpatialPhotometricOrder(candidates);
  const safeLimit = Math.min(GAIA_MAX_VISIBLE_SOURCES, Math.max(0, Math.floor(limit)));
  const selected = ordered.slice(0, safeLimit);
  const totalFlux = candidates.reduce((sum, record) => sum + magnitudeToFlux(record[11]), 0);
  const resolvedFlux = selected.reduce((sum, record) => sum + magnitudeToFlux(record[11]), 0);
  return {
    records: selected,
    gradeCounts: getNestedLodGradeCounts(candidates.length),
    unresolvedFluxFraction:
      totalFlux > 0 ? Math.min(1, Math.max(0, 1 - resolvedFlux / totalFlux)) : 0,
  };
}

/** The two cross-fading layers share one source allowance, including their union. */
export function selectGaiaPointLayers(
  detail: readonly GaiaTileRecord[],
  overview: readonly GaiaTileRecord[],
  limit: number,
  excludedSourceIds: ReadonlySet<string>,
) {
  const merged = new Map(overview.map((record) => [record[0], record]));
  for (const record of detail) merged.set(record[0], record);
  const selection = selectPhotometricRecords([...merged.values()], limit, excludedSourceIds);
  const allowed = new Set(selection.records.map((record) => record[0]));
  const layerSelection = (input: readonly GaiaTileRecord[]): PhotometricSelection => {
    const candidates = [...new Map(input.map((record) => [record[0], record])).values()].filter(
      (record) => !excludedSourceIds.has(record[0]),
    );
    const records = candidates.filter((record) => allowed.has(record[0]));
    const totalFlux = candidates.reduce((sum, record) => sum + magnitudeToFlux(record[11]), 0);
    const selectedFlux = records.reduce((sum, record) => sum + magnitudeToFlux(record[11]), 0);
    return {
      records,
      gradeCounts: getNestedLodGradeCounts(candidates.length),
      unresolvedFluxFraction: totalFlux > 0 ? Math.max(0, 1 - selectedFlux / totalFlux) : 0,
    };
  };
  return { detail: layerSelection(detail), overview: layerSelection(overview) };
}

/**
 * Produces one stable prefix order shared by every LOD grade. Bright sources
 * remain favoured, while the local-rank penalty prevents one dense cell from
 * consuming the entire point budget. No grade can remove a source selected by
 * a coarser grade.
 */
export function createSpatialPhotometricOrder(records: readonly GaiaTileRecord[]) {
  if (records.length <= 1) return [...records];
  const bounds = boundsForRecords(records);
  const cellsPerAxis = Math.min(24, Math.max(2, Math.ceil(Math.cbrt(records.length / 4))));
  const cells = new Map<string, GaiaTileRecord[]>();
  for (const record of records) {
    const key = spatialCellKey(record, bounds, cellsPerAxis);
    const cell = cells.get(key);
    if (cell) cell.push(record);
    else cells.set(key, [record]);
  }

  const ranked: Array<{ record: GaiaTileRecord; score: number }> = [];
  for (const cell of cells.values()) {
    cell.sort(comparePhotometry);
    cell.forEach((record, localRank) => {
      const coveragePenalty = Math.log2(localRank + 1) * 0.9;
      ranked.push({ record, score: safeMagnitude(record[11]) + coveragePenalty });
    });
  }
  ranked.sort(
    (left, right) => left.score - right.score || comparePhotometry(left.record, right.record),
  );
  return ranked.map(({ record }) => record);
}

export function getNestedLodGradeCounts(total: number, gradeCount = GAIA_LOD_GRADE_COUNT) {
  const safeTotal = Math.max(0, Math.floor(total));
  if (gradeCount <= 0) return [];
  const fractions =
    gradeCount === LOD_GRADE_FRACTIONS.length
      ? LOD_GRADE_FRACTIONS
      : Array.from({ length: gradeCount }, (_, index) => ((index + 1) / gradeCount) ** 2);
  let previous = 0;
  return fractions.map((fraction, index) => {
    const requested =
      index === fractions.length - 1
        ? safeTotal
        : Math.ceil(safeTotal * fraction - Number.EPSILON * safeTotal * 4);
    const count = Math.min(safeTotal, Math.max(previous, requested));
    previous = count;
    return count;
  });
}

/**
 * Reads Gaia Sky's documented binary-star format v2. The upstream octree is
 * big-endian and stores Cartesian ICRS positions in Gaia Sky's internal axis
 * order. We rotate those positions into the ECLIPJ2000 renderer frame used by Talk to Stars
 * while retaining the catalogue source id and astrometric observables.
 */
export function parseGaiaSkyBinaryTile(buffer: ArrayBuffer): GaiaTileRecord[] {
  const view = new DataView(buffer);
  let offset = 0;
  const token = view.getInt32(offset, false);
  offset += 4;
  const version = token < 0 ? view.getInt32(offset, false) : 1;
  if (token < 0) offset += 4;
  if (version !== 2 && version !== 3) {
    throw new Error(`Unsupported Gaia Sky binary version ${version}`);
  }
  const count = view.getInt32(offset, false);
  offset += 4;
  const records: GaiaTileRecord[] = [];
  for (let index = 0; index < count; index += 1) {
    const gaiaX = view.getFloat64(offset, false);
    const gaiaY = view.getFloat64(offset + 8, false);
    const gaiaZ = view.getFloat64(offset + 16, false);
    offset += 24;
    // Cartesian velocity is already encoded in the file but the current
    // catalogue contract keeps Gaia's angular proper motions instead.
    offset += 12;
    const pmRa = finiteOrNull(view.getFloat32(offset, false));
    const pmDec = finiteOrNull(view.getFloat32(offset + 4, false));
    const radialVelocity = finiteOrNull(view.getFloat32(offset + 8, false));
    const apparentMagnitude = view.getFloat32(offset + 12, false);
    const bpRp = finiteOrNull(view.getFloat32(offset + 20, false));
    const effectiveTemperature =
      version === 3 ? finiteOrNull(view.getFloat32(offset + 28, false)) : null;
    offset += version === 2 ? 28 : 32;
    if (version === 2) offset += 4;
    const sourceId = view.getBigInt64(offset, false).toString();
    offset += 8;
    const nameLength = view.getInt32(offset, false);
    offset += 4 + nameLength * 2;

    const equatorialX = gaiaZ;
    const equatorialY = gaiaX;
    const equatorialZ = gaiaY;
    const distance = Math.hypot(equatorialX, equatorialY, equatorialZ);
    const raRadians = Math.atan2(equatorialY, equatorialX);
    const decRadians = Math.asin(clampUnit(equatorialZ / Math.max(distance, 1e-30)));
    const eclipticX = equatorialX;
    const eclipticY =
      Math.cos(OBLIQUITY_RADIANS) * equatorialY + Math.sin(OBLIQUITY_RADIANS) * equatorialZ;
    const eclipticZ =
      -Math.sin(OBLIQUITY_RADIANS) * equatorialY + Math.cos(OBLIQUITY_RADIANS) * equatorialZ;
    const [galacticLongitude, galacticLatitude] = equatorialToGalactic(
      equatorialX / Math.max(distance, 1e-30),
      equatorialY / Math.max(distance, 1e-30),
      equatorialZ / Math.max(distance, 1e-30),
    );
    records.push([
      sourceId,
      eclipticX,
      eclipticZ,
      -eclipticY || 0,
      radiansToDegreesPositive(raRadians),
      (decRadians * 180) / Math.PI,
      distance > 0 ? 1_000 / (distance / PARSEC_DISPLAY_UNITS) : 0,
      null,
      pmRa,
      pmDec,
      radialVelocity,
      apparentMagnitude,
      bpRp,
      effectiveTemperature,
      galacticLongitude,
      galacticLatitude,
      null,
    ]);
  }
  if (offset !== view.byteLength && !hasOnlyZeroPadding(view, offset)) {
    throw new Error(`Gaia Sky tile has ${view.byteLength - offset} unread bytes`);
  }
  return records;
}

export function selectGaiaTiles(manifest: GaiaTileManifest, view: GaiaTileView, limit = 8) {
  const nodes = flattenGaiaNodes(manifest.root);
  const halfFov = (Math.max(view.verticalFovDegrees, 1) * Math.PI) / 360;
  const horizontalHalfFov = Math.atan(Math.tan(halfFov) * Math.max(view.aspect, 1));
  const viewAngle = Math.max(halfFov, horizontalHalfFov);

  return nodes
    .map((node) => ({ node, priority: tilePriority(node, view, viewAngle) }))
    .filter((candidate) => Number.isFinite(candidate.priority))
    .sort((left, right) => left.priority - right.priority)
    .slice(0, Math.max(0, limit))
    .map(({ node }) => node);
}

export function getGaiaRuntimeTileRecordLimit(node: GaiaTileNode) {
  if (node.count <= 0) return 0;
  const spatialGrade = node.lodGradeCounts?.[2] ?? node.count;
  return Math.min(node.count, GAIA_MAX_RUNTIME_TILE_RECORDS, Math.max(64, spatialGrade));
}

export function flattenGaiaNodes(node: GaiaTileNode): GaiaTileNode[] {
  return [...(node.url ? [node] : []), ...(node.children?.flatMap(flattenGaiaNodes) ?? [])];
}

export function flattenGaiaLeaves(node: GaiaTileNode): GaiaTileNode[] {
  if (node.url) return [node];
  return node.children?.flatMap(flattenGaiaLeaves) ?? [];
}

export class GaiaTileStream {
  private readonly worker: Worker;
  private readonly overviewRecords = new Map<string, GaiaTileRecord>();
  private readonly tileCache = new Map<string, GaiaTileRecord[]>();
  private readonly pendingTiles = new Map<string, number>();
  private activeTileIds = new Set<string>();
  private manifest: GaiaTileManifest | null = null;
  private generation = 0;
  private lastPublishedSignature = "";
  private detailEnabled = false;
  private mirrorLegacyJsonZ = false;

  constructor(private readonly onUpdate: (records: readonly GaiaTileRecord[]) => void) {
    this.worker = new Worker(new URL("./gaiaTileWorker.ts", import.meta.url), { type: "module" });
    this.worker.addEventListener("message", this.handleWorkerMessage);
  }

  async initialize() {
    const fullPackResponse = await fetch("/catalog/gaia-dr3-pack/manifest.json", {
      headers: { Accept: "application/json" },
    });
    // Static SPA hosts can serve their HTML entry point for a missing optional pack.
    const manifestResponse =
      fullPackResponse.ok && !fullPackResponse.headers.get("content-type")?.includes("text/html")
        ? fullPackResponse
        : await fetch("/catalog/gaia-dr3/manifest.json");
    if (!manifestResponse.ok) throw new Error(`Gaia manifest: ${manifestResponse.status}`);
    const sourceManifest = (await manifestResponse.json()) as GaiaTileManifest;
    this.mirrorLegacyJsonZ = !sourceManifest.coordinateFrame.includes("right-handed");
    this.manifest = this.mirrorLegacyJsonZ
      ? { ...sourceManifest, root: mirrorGaiaNodeZ(sourceManifest.root) }
      : sourceManifest;

    const overviewResponse = await fetch(this.manifest.overviewUrl);
    if (!overviewResponse.ok) throw new Error(`Gaia overview: ${overviewResponse.status}`);
    for (const record of (await overviewResponse.json()) as GaiaTileRecord[]) {
      this.overviewRecords.set(
        record[0],
        this.mirrorLegacyJsonZ ? mirrorGaiaRecordZ(record) : record,
      );
    }
    this.publishResidentRecords();
    return this.manifest;
  }

  updateView(view: GaiaTileView, detailEnabled = true) {
    if (!this.manifest) return;
    if (!detailEnabled) {
      this.suspendDetail();
      return;
    }
    this.detailEnabled = true;
    const selected = selectGaiaTiles(this.manifest, view, 12);
    this.activeTileIds = new Set(selected.map((node) => node.id));
    for (const id of this.pendingTiles.keys()) {
      if (!this.activeTileIds.has(id)) this.pendingTiles.delete(id);
    }
    this.generation += 1;
    for (const node of selected) {
      const cached = this.tileCache.get(node.id);
      if (!cached) continue;
      this.tileCache.delete(node.id);
      this.tileCache.set(node.id, cached);
    }
    const candidates = selected
      .filter((node) => node.url && !this.tileCache.has(node.id) && !this.pendingTiles.has(node.id))
      .slice(0, 2);
    for (const node of candidates) this.pendingTiles.set(node.id, this.generation);
    this.worker.postMessage({
      type: "update",
      generation: this.generation,
      activeIds: [...this.activeTileIds],
      tiles: candidates.map((node) => ({
        id: node.id,
        url: node.url,
        maxRecords: getGaiaRuntimeTileRecordLimit(node),
        mirrorLegacyJsonZ: this.mirrorLegacyJsonZ,
      })),
    });
    this.publishResidentRecords();
  }

  getManifest() {
    return this.manifest;
  }

  suspendDetail() {
    if (!this.detailEnabled) return;
    this.detailEnabled = false;
    this.activeTileIds.clear();
    this.pendingTiles.clear();
    this.generation += 1;
    this.worker.postMessage({
      type: "update",
      generation: this.generation,
      activeIds: [],
      tiles: [],
    });
    this.publishResidentRecords();
  }

  getOverviewRecords() {
    return [...this.overviewRecords.values()];
  }

  dispose() {
    this.worker.removeEventListener("message", this.handleWorkerMessage);
    this.worker.terminate();
  }

  private readonly handleWorkerMessage = (
    event: MessageEvent<{
      type: "loaded" | "error";
      id: string;
      generation: number;
      records?: GaiaTileRecord[];
    }>,
  ) => {
    if (this.pendingTiles.get(event.data.id) === event.data.generation) {
      this.pendingTiles.delete(event.data.id);
    }
    if (event.data.type === "error" || !event.data.records) return;
    this.tileCache.delete(event.data.id);
    this.tileCache.set(event.data.id, event.data.records);
    while (this.tileCache.size > 24) {
      const oldest = this.tileCache.keys().next().value as string | undefined;
      if (!oldest) break;
      this.tileCache.delete(oldest);
    }
    if (this.activeTileIds.has(event.data.id)) this.publishResidentRecords();
  };

  private publishResidentRecords() {
    // A tile is a transport/cache unit, not a visible graphics unit. Keep
    // records from all resident tiles in the photometric pool so crossing a
    // view-cone boundary cannot make a rectangular block of stars disappear.
    // The global magnitude budget downstream decides which individual stars
    // remain resolved; LRU eviction only removes detail after the cache fills.
    const activeCachedIds = this.detailEnabled
      ? [...this.activeTileIds].filter((id) => this.tileCache.has(id)).sort()
      : [];
    const signature = [this.detailEnabled ? "detail" : "overview", ...activeCachedIds].join("|");
    if (signature === this.lastPublishedSignature) return;
    this.lastPublishedSignature = signature;
    this.onUpdate(
      mergeGaiaResidentRecords(
        this.overviewRecords,
        activeCachedIds.map((id) => this.tileCache.get(id) ?? []),
      ),
    );
  }
}

export function mirrorGaiaRecordZ(record: GaiaTileRecord): GaiaTileRecord {
  return record.map((value, index) =>
    index === 3 ? -(value as number) : value,
  ) as unknown as GaiaTileRecord;
}

export function mirrorGaiaNodeZ(node: GaiaTileNode): GaiaTileNode {
  return {
    ...node,
    bounds: [
      node.bounds[0],
      node.bounds[1],
      -node.bounds[5],
      node.bounds[3],
      node.bounds[4],
      -node.bounds[2],
    ],
    children: node.children?.map(mirrorGaiaNodeZ),
  };
}

function tilePriority(node: GaiaTileNode, view: GaiaTileView, viewAngle: number) {
  const centre: [number, number, number] = [
    (node.bounds[0] + node.bounds[3]) * 0.5,
    (node.bounds[1] + node.bounds[4]) * 0.5,
    (node.bounds[2] + node.bounds[5]) * 0.5,
  ];
  const half: [number, number, number] = [
    (node.bounds[3] - node.bounds[0]) * 0.5,
    (node.bounds[4] - node.bounds[1]) * 0.5,
    (node.bounds[5] - node.bounds[2]) * 0.5,
  ];
  const radius = Math.hypot(...half);
  const direction: [number, number, number] = [
    centre[0] - view.position[0],
    centre[1] - view.position[1],
    centre[2] - view.position[2],
  ];
  const distance = Math.hypot(...direction);
  if (pointInsideBounds(view.position, node.bounds)) {
    // Gaia Sky internal nodes own records too. Prefer the smallest containing
    // nodes first; the old near-identical -1e30 scores accidentally selected
    // the root and its huge ancestors in manifest order.
    return -1_000_000 + Math.log10(Math.max(radius, 1e-30)) + node.brightestG * 0.001;
  }

  const cosine =
    (direction[0] * view.forward[0] +
      direction[1] * view.forward[1] +
      direction[2] * view.forward[2]) /
    Math.max(distance, 1e-12);
  const angularRadius = Math.asin(Math.min(1, radius / distance));
  if (cosine < Math.cos(viewAngle + angularRadius)) return Infinity;
  return distance / Math.max(radius, 1) + node.brightestG * 0.01;
}

function pointInsideBounds(
  point: readonly [number, number, number],
  bounds: readonly [number, number, number, number, number, number],
) {
  return (
    point[0] >= bounds[0] &&
    point[0] <= bounds[3] &&
    point[1] >= bounds[1] &&
    point[1] <= bounds[4] &&
    point[2] >= bounds[2] &&
    point[2] <= bounds[5]
  );
}

function magnitudeToFlux(magnitude: number) {
  return 10 ** (-0.4 * (Number.isFinite(magnitude) ? magnitude : 30));
}

function comparePhotometry(left: GaiaTileRecord, right: GaiaTileRecord) {
  return safeMagnitude(left[11]) - safeMagnitude(right[11]) || left[0].localeCompare(right[0]);
}

function safeMagnitude(value: number) {
  return Number.isFinite(value) ? value : 30;
}

function finiteOrNull(value: number) {
  return Number.isFinite(value) ? value : null;
}

function hasOnlyZeroPadding(view: DataView, offset: number) {
  for (let index = offset; index < view.byteLength; index += 1) {
    if (view.getUint8(index) !== 0) return false;
  }
  return true;
}

function clampUnit(value: number) {
  return Math.min(1, Math.max(-1, value));
}

function radiansToDegreesPositive(value: number) {
  return ((value * 180) / Math.PI + 360) % 360;
}

function equatorialToGalactic(x: number, y: number, z: number): [number, number] {
  const galacticX = -0.0548755604 * x - 0.8734370902 * y - 0.4838350155 * z;
  const galacticY = 0.4941094279 * x - 0.44482963 * y + 0.7469822445 * z;
  const galacticZ = -0.867666149 * x - 0.1980763734 * y + 0.4559837762 * z;
  return [
    radiansToDegreesPositive(Math.atan2(galacticY, galacticX)),
    (Math.asin(clampUnit(galacticZ)) * 180) / Math.PI,
  ];
}

function boundsForRecords(records: readonly GaiaTileRecord[]) {
  const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const record of records) {
    bounds[0] = Math.min(bounds[0], record[1]);
    bounds[1] = Math.min(bounds[1], record[2]);
    bounds[2] = Math.min(bounds[2], record[3]);
    bounds[3] = Math.max(bounds[3], record[1]);
    bounds[4] = Math.max(bounds[4], record[2]);
    bounds[5] = Math.max(bounds[5], record[3]);
  }
  return bounds;
}

function spatialCellKey(record: GaiaTileRecord, bounds: readonly number[], cellsPerAxis: number) {
  const coordinates = [record[1], record[2], record[3]];
  const indices = coordinates.map((coordinate, axis) => {
    const span = Math.max(bounds[axis + 3] - bounds[axis], 1e-12);
    const normalized = (coordinate - bounds[axis]) / span;
    return Math.min(cellsPerAxis - 1, Math.max(0, Math.floor(normalized * cellsPerAxis)));
  });
  return indices.join(":");
}
