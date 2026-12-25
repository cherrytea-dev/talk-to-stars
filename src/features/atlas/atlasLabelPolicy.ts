import type { AtlasLevel } from "./atlasLevels";

export type AtlasLabelRole = "region" | "landmark";

export const ATLAS_LABEL_HEIGHT_PX: Readonly<Record<AtlasLabelRole, number>> = Object.freeze({
  region: 26,
  landmark: 22,
});

/** Keeps atlas-scale labels readable at a stable screen height across FOV changes. */
export function getAtlasLabelWorldHeight(
  distance: number,
  verticalFieldOfViewDegrees: number,
  viewportHeightPixels: number,
  role: AtlasLabelRole,
) {
  const safeDistance = Math.max(distance, 1e-12);
  const safeHeight = Math.max(viewportHeightPixels, 1);
  const halfFovRadians = (Math.max(1, verticalFieldOfViewDegrees) * Math.PI) / 360;
  const verticalSpan = 2 * safeDistance * Math.tan(halfFovRadians);
  return (verticalSpan * ATLAS_LABEL_HEIGHT_PX[role]) / safeHeight;
}

export function getLocalGroupLabelOpacity(level: AtlasLevel, localVolumeWeight: number) {
  if (level === "local-volume") return 1;
  if (level !== "local-group") return 0;
  return Math.min(1, Math.max(0, localVolumeWeight) * 1.25);
}

export function getLocalVolumeLabelOpacity(level: AtlasLevel, clusterScaleWeight: number) {
  if (level === "galaxy-cluster") return 1;
  if (level !== "local-volume") return 0;
  return Math.min(1, Math.max(0, clusterScaleWeight) * 1.25);
}

/** Required orientation landmarks bypass optional galaxy-label distance limits. */
export function getRequiredGalaxyLabelRole(
  objectId: string,
  level: AtlasLevel,
): AtlasLabelRole | null {
  return objectId === "milky-way" && level === "local-volume" ? "landmark" : null;
}
