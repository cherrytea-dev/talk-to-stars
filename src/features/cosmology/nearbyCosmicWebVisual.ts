import { isInsideTwoMrsSkyFootprint } from "./nearbyCosmicWebContract";
import type {
  TwoMrsBinaryDensityTile,
  TwoMrsBinaryPack,
  TwoMrsBinaryTracer,
} from "./twoMrsBinaryPack";

export type CosmicWebRadialScale = "linear" | "logarithmic";
export type CosmicWebLayerMode =
  "auto" | "tracers" | "density" | "volume" | "branches" | "tracers-branches" | "both";

export const COSMIC_WEB_MAX_CZ_KM_PER_SECOND = 51_864;
export const COSMIC_WEB_INNER_RADIUS = 2.2;
export const COSMIC_WEB_OUTER_RADIUS = 50;
export const COSMIC_WEB_LOD_NEAR_DISTANCE = 42;
export const COSMIC_WEB_LOD_FAR_DISTANCE = 72;

export interface CosmicWebPosition {
  x: number;
  y: number;
  z: number;
}

export interface CosmicWebDensityNode extends CosmicWebPosition {
  count: number;
  strength: number;
  tileIndex: number;
}

export interface CosmicWebDensityBranch {
  from: CosmicWebDensityNode;
  to: CosmicWebDensityNode;
  length: number;
  strength: number;
}

export interface CosmicWebDensityStructure {
  nodes: CosmicWebDensityNode[];
  branches: CosmicWebDensityBranch[];
}

export interface CosmicWebDensityStructureOptions {
  minimumTileCount: number;
  maximumLinkDistance: number;
  maximumBranches?: number;
}

export function getCosmicWebLodWeights(cameraDistance: number) {
  const progress = Math.min(
    1,
    Math.max(
      0,
      (cameraDistance - COSMIC_WEB_LOD_NEAR_DISTANCE) /
        (COSMIC_WEB_LOD_FAR_DISTANCE - COSMIC_WEB_LOD_NEAR_DISTANCE),
    ),
  );
  const volume = progress * progress * (3 - 2 * progress);
  return { tracers: 1 - volume, volume };
}

export function getCosmicWebMarkerSizes(scale: number) {
  const normalizedScale = Math.min(4, Math.max(0.5, scale));
  return {
    normalizedScale,
    tracerWorldSize: 0.12 * normalizedScale,
    densityWorldSize: 0.42 * normalizedScale,
  };
}

export function getCosmicWebBranchRadius(strength: number, scale: number) {
  const normalizedStrength = Math.min(1, Math.max(0, strength));
  const normalizedScale = Math.min(15, Math.max(0.25, scale));
  return (0.035 + normalizedStrength * 0.075) * normalizedScale;
}

export function buildCosmicWebDensityStructure(
  tiles: readonly TwoMrsBinaryDensityTile[],
  scale: CosmicWebRadialScale,
  options: CosmicWebDensityStructureOptions,
): CosmicWebDensityStructure {
  const minimumTileCount = Math.max(1, Math.floor(options.minimumTileCount));
  const maximumLinkDistance = Math.max(0.25, options.maximumLinkDistance);
  const maximumBranches = Math.max(0, Math.floor(options.maximumBranches ?? 5_000));
  const maximumTileCount = Math.max(1, ...tiles.map((tile) => tile.count));
  const nodes = tiles
    .map((tile, tileIndex) => {
      if (tile.count < minimumTileCount) return null;
      const position = getGalacticRedshiftPosition(
        tile.galacticLongitudeDegrees,
        tile.galacticLatitudeDegrees,
        tile.meanCzKmPerSecond,
        scale,
      );
      if (!position) return null;
      return {
        ...position,
        count: tile.count,
        strength: Math.log1p(tile.count) / Math.log1p(maximumTileCount),
        tileIndex,
      } satisfies CosmicWebDensityNode;
    })
    .filter((node): node is CosmicWebDensityNode => node !== null)
    .sort(
      (left, right) =>
        right.count - left.count ||
        tiles[left.tileIndex].radialBin - tiles[right.tileIndex].radialBin ||
        tiles[left.tileIndex].pixel - tiles[right.tileIndex].pixel,
    );

  const cellSize = maximumLinkDistance;
  const buckets = new Map<string, CosmicWebDensityNode[]>();
  const branches: CosmicWebDensityBranch[] = [];
  const maximumLinkDistanceSquared = maximumLinkDistance * maximumLinkDistance;

  for (const node of nodes) {
    const cellX = Math.floor(node.x / cellSize);
    const cellY = Math.floor(node.y / cellSize);
    const cellZ = Math.floor(node.z / cellSize);
    let nearest: CosmicWebDensityNode | null = null;
    let nearestDistanceSquared = maximumLinkDistanceSquared;

    for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
      for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
        for (let offsetZ = -1; offsetZ <= 1; offsetZ += 1) {
          const candidates = buckets.get(
            `${cellX + offsetX}:${cellY + offsetY}:${cellZ + offsetZ}`,
          );
          if (!candidates) continue;
          for (const candidate of candidates) {
            const dx = node.x - candidate.x;
            const dy = node.y - candidate.y;
            const dz = node.z - candidate.z;
            const distanceSquared = dx * dx + dy * dy + dz * dz;
            if (distanceSquared < 1e-8) continue;
            if (distanceSquared > nearestDistanceSquared) continue;
            nearest = candidate;
            nearestDistanceSquared = distanceSquared;
          }
        }
      }
    }

    if (nearest && branches.length < maximumBranches) {
      branches.push({
        from: node,
        to: nearest,
        length: Math.sqrt(nearestDistanceSquared),
        strength: Math.sqrt(node.strength * nearest.strength),
      });
    }
    const key = `${cellX}:${cellY}:${cellZ}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(node);
    else buckets.set(key, [node]);
  }

  return { nodes, branches };
}

export function getCosmicWebDensityKernelRadius(
  tile: Pick<
    TwoMrsBinaryDensityTile,
    "meanCzKmPerSecond" | "lowerCzKmPerSecond" | "upperCzKmPerSecond"
  >,
  nside: number,
  scale: CosmicWebRadialScale,
) {
  const centreRadius = mapCzToRedshiftRadius(tile.meanCzKmPerSecond, scale) ?? 0;
  const lowerRadius = mapCzToRedshiftRadius(tile.lowerCzKmPerSecond, scale) ?? centreRadius;
  const upperRadius = mapCzToRedshiftRadius(tile.upperCzKmPerSecond, scale) ?? centreRadius;
  const angularCellRadians =
    nside > 0 ? Math.sqrt((4 * Math.PI) / (12 * nside * nside)) : (15 * Math.PI) / 180;
  const transverseSpan = centreRadius * angularCellRadians;
  const radialSpan = Math.abs(upperRadius - lowerRadius);
  return Math.min(4.5, Math.max(0.5, Math.max(transverseSpan, radialSpan) * 0.72));
}

export function mapCzToRedshiftRadius(
  czKmPerSecond: number | null,
  scale: CosmicWebRadialScale,
  maximumCzKmPerSecond = COSMIC_WEB_MAX_CZ_KM_PER_SECOND,
) {
  if (czKmPerSecond === null || !Number.isFinite(czKmPerSecond)) return null;
  const clamped = Math.min(maximumCzKmPerSecond, Math.max(0, czKmPerSecond));
  const fraction =
    scale === "linear"
      ? clamped / maximumCzKmPerSecond
      : Math.log1p(clamped / 1_500) / Math.log1p(maximumCzKmPerSecond / 1_500);
  return COSMIC_WEB_INNER_RADIUS + fraction * (COSMIC_WEB_OUTER_RADIUS - COSMIC_WEB_INNER_RADIUS);
}

export function getGalacticRedshiftPosition(
  galacticLongitudeDegrees: number,
  galacticLatitudeDegrees: number,
  czKmPerSecond: number | null,
  scale: CosmicWebRadialScale,
): CosmicWebPosition | null {
  const radius = mapCzToRedshiftRadius(czKmPerSecond, scale);
  if (radius === null) return null;
  const longitude = (galacticLongitudeDegrees * Math.PI) / 180;
  const latitude = (galacticLatitudeDegrees * Math.PI) / 180;
  const cosLatitude = Math.cos(latitude);
  return {
    x: radius * cosLatitude * Math.cos(longitude),
    y: radius * Math.sin(latitude),
    z: radius * cosLatitude * Math.sin(longitude),
  };
}

export function createSyntheticNearbyCosmicWebPack(): TwoMrsBinaryPack {
  const random = createRandom(0x2_4d_52_53);
  const tracers: TwoMrsBinaryTracer[] = [];
  const filamentSeeds = [
    [12, -22, 0.8],
    [67, 18, 1.04],
    [128, -38, 0.92],
    [192, 31, 1.12],
    [254, -8, 0.98],
    [318, 42, 0.86],
  ] as const;

  for (let index = 0; index < 4_800; index += 1) {
    const seed = filamentSeeds[index % filamentSeeds.length];
    const along = random();
    let longitude = normalizeDegrees(seed[0] + (along - 0.5) * 112 + gaussian(random) * 4.8);
    let latitude = Math.max(
      -82,
      Math.min(82, seed[1] + Math.sin(along * Math.PI * 2 + seed[2]) * 18 + gaussian(random) * 3.4),
    );
    if (!isInsideTwoMrsSkyFootprint(longitude, latitude)) {
      latitude = Math.sign(latitude || (random() > 0.5 ? 1 : -1)) * (9 + random() * 7);
      longitude = normalizeDegrees(longitude);
    }
    const cz = Math.round(350 + along * 49_000 * seed[2] + gaussian(random) * 560);
    tracers.push({
      sourceId: `synthetic-${String(index + 1).padStart(5, "0")}`,
      raDegrees: longitude,
      decDegrees: latitude,
      galacticLongitudeDegrees: longitude,
      galacticLatitudeDegrees: latitude,
      czKmPerSecond: Math.max(-240, Math.min(COSMIC_WEB_MAX_CZ_KM_PER_SECOND, cz)),
      czUncertaintyKmPerSecond: null,
      extinctionCorrectedKsMagnitude: 7.8 + random() * 3.9,
      ksUncertaintyMagnitude: null,
    });
  }

  const densityTiles = aggregateSyntheticDensity(tracers);
  return {
    header: {
      schemaVersion: 1,
      tracerCount: tracers.length,
      densityTileCount: densityTiles.length,
      nside: 0,
      radialBinCount: 10,
      sourceSha256: "synthetic-preview",
      minimumCzKmPerSecond: Math.min(...tracers.map((tracer) => tracer.czKmPerSecond ?? 0)),
      maximumCzKmPerSecond: Math.max(...tracers.map((tracer) => tracer.czKmPerSecond ?? 0)),
      tracersWithoutCz: 0,
    },
    tracers,
    densityTiles,
  };
}

function aggregateSyntheticDensity(tracers: TwoMrsBinaryTracer[]) {
  const buckets = new Map<
    string,
    { count: number; longitude: number; latitude: number; cz: number; magnitude: number }
  >();
  for (const tracer of tracers) {
    if (tracer.czKmPerSecond === null) continue;
    const longitudeBin = Math.min(
      23,
      Math.floor(normalizeDegrees(tracer.galacticLongitudeDegrees) / 15),
    );
    const latitudeBin = Math.min(11, Math.floor((tracer.galacticLatitudeDegrees + 90) / 15));
    const radialBin = Math.min(9, Math.max(0, Math.floor(tracer.czKmPerSecond / 5_200)));
    const key = `${longitudeBin}:${latitudeBin}:${radialBin}`;
    const bucket = buckets.get(key) ?? {
      count: 0,
      longitude: 0,
      latitude: 0,
      cz: 0,
      magnitude: 0,
    };
    bucket.count += 1;
    bucket.longitude += tracer.galacticLongitudeDegrees;
    bucket.latitude += tracer.galacticLatitudeDegrees;
    bucket.cz += tracer.czKmPerSecond;
    bucket.magnitude += tracer.extinctionCorrectedKsMagnitude;
    buckets.set(key, bucket);
  }

  let pixel = 0;
  return [...buckets.entries()].map<TwoMrsBinaryDensityTile>(([key, bucket]) => {
    const radialBin = Number(key.split(":")[2]);
    const count = bucket.count;
    return {
      pixel: pixel++,
      radialBin,
      count,
      meanCzKmPerSecond: bucket.cz / count,
      meanExtinctionCorrectedKsMagnitude: bucket.magnitude / count,
      galacticLongitudeDegrees: bucket.longitude / count,
      galacticLatitudeDegrees: bucket.latitude / count,
      lowerCzKmPerSecond: radialBin * 5_200,
      upperCzKmPerSecond: (radialBin + 1) * 5_200,
    };
  });
}

function createRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function gaussian(random: () => number) {
  return (
    Math.sqrt(-2 * Math.log(Math.max(Number.EPSILON, random()))) * Math.cos(2 * Math.PI * random())
  );
}

function normalizeDegrees(degrees: number) {
  return ((degrees % 360) + 360) % 360;
}
