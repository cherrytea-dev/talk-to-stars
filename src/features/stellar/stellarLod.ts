export interface StellarLod {
  projectedDiameterPixels: number;
  pointOpacity: number;
  photosphereOpacity: number;
  resolved: boolean;
}

const DISK_FADE_START_PX = 1.5;
const DISK_FADE_END_PX = 8;
const SYSTEM_GLOW_FADE_IN_START_PX = 160;
const SYSTEM_GLOW_FULL_PX = 28;
export const STELLAR_POINT_NEAR_PLANE_GUARD = 2;

export function projectedStellarDiameterPixels(
  radius: number,
  distance: number,
  verticalFieldOfViewDegrees: number,
  viewportHeightPixels: number,
) {
  const safeDistance = Math.max(distance, 1e-12);
  const safeHeight = Math.max(viewportHeightPixels, 1);
  const verticalSpan = 2 * safeDistance * Math.tan((verticalFieldOfViewDegrees * Math.PI) / 360);
  return (2 * Math.max(radius, 0) * safeHeight) / Math.max(verticalSpan, 1e-12);
}

export function worldSizeForScreenPixels(
  distance: number,
  verticalFieldOfViewDegrees: number,
  viewportHeightPixels: number,
  screenPixels: number,
) {
  const safeDistance = Math.max(distance, 1e-12);
  const safeHeight = Math.max(viewportHeightPixels, 1);
  const verticalSpan = 2 * safeDistance * Math.tan((verticalFieldOfViewDegrees * Math.PI) / 360);
  return (verticalSpan * Math.max(screenPixels, 0)) / safeHeight;
}

/**
 * Billboard planes at or behind the camera plane can be clipped into giant
 * triangles. Give the near plane a small safety margin before drawing them.
 */
export function isStellarPointInFront(cameraDepth: number, nearPlane: number) {
  return (
    Number.isFinite(cameraDepth) &&
    cameraDepth > Math.max(nearPlane, 0) * STELLAR_POINT_NEAR_PLANE_GUARD
  );
}

export function getStellarLod(projectedDiameterPixels: number): StellarLod {
  const t = clamp01(
    (projectedDiameterPixels - DISK_FADE_START_PX) / (DISK_FADE_END_PX - DISK_FADE_START_PX),
  );
  const photosphereOpacity = t * t * (3 - 2 * t);
  return {
    projectedDiameterPixels,
    pointOpacity: 1 - photosphereOpacity,
    photosphereOpacity,
    resolved: photosphereOpacity > 0.01,
  };
}

/**
 * A distant-system glow turns on while leaving a resolved star, but the atlas
 * level decides whether it is actually rendered. This keeps it an L2 cue
 * rather than a replacement for L3/L4 catalogue points.
 */
export function getStellarSystemGlowOpacity(projectedDiameterPixels: number) {
  const t = clamp01(
    (SYSTEM_GLOW_FADE_IN_START_PX - projectedDiameterPixels) /
      (SYSTEM_GLOW_FADE_IN_START_PX - SYSTEM_GLOW_FULL_PX),
  );
  return t * t * (3 - 2 * t);
}

/**
 * Cross-fades a resolved stellar disk back into its point representation as
 * the camera leaves the stellar-neighbourhood scale. This keeps L4 sources as
 * points even when a large visual radius would otherwise resolve them.
 */
export function applyStellarDetailWeight(lod: StellarLod, detailWeight: number): StellarLod {
  const weight = clamp01(detailWeight);
  const photosphereOpacity = lod.photosphereOpacity * weight;
  return {
    ...lod,
    pointOpacity: 1 - photosphereOpacity,
    photosphereOpacity,
    resolved: photosphereOpacity > 0.01,
  };
}

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}
