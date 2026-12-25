import { isOrbitalObservatoryId } from "../../features/solar/orbitalObservatoryCatalog";
import type { SolarScaleMode } from "../../features/solar/solarScale";

export const SPACECRAFT_MODEL_LOD_DISTANCE = 520;
export const SPACECRAFT_MODEL_PREFETCH_DISTANCE = SPACECRAFT_MODEL_LOD_DISTANCE * 1.5;
const SPACECRAFT_MODEL_MINIMUM_DIAMETER_PX = 72;
const SPACECRAFT_MARKER_MINIMUM_DIAMETER_PX = 6;
const MODEL_PREFETCH_PX = 8;
const MODEL_ENTER_PX = 16;
const MODEL_EXIT_PX = 10;

interface SpacecraftRenderRadiusState {
  id: string;
  mode: SolarScaleMode;
  baseRadius: number;
  overviewRadius: number;
  distance: number;
  verticalFieldOfViewDegrees: number;
  viewportHeightPixels: number;
}

interface SpacecraftModelLoadState {
  layerVisible: boolean;
  selected: boolean;
  distance: number;
  diameterPixels: number;
}

interface SpacecraftModelVisibilityState extends SpacecraftModelLoadState {
  loaded: boolean;
  wasVisible: boolean;
}

export function getSpacecraftMinimumDiameterPixels(
  id: string,
  distance: number,
  selected: boolean,
) {
  if (isOrbitalObservatoryId(id)) return 0;
  return selected && distance <= SPACECRAFT_MODEL_LOD_DISTANCE
    ? SPACECRAFT_MODEL_MINIMUM_DIAMETER_PX
    : SPACECRAFT_MARKER_MINIMUM_DIAMETER_PX;
}

export function getSpacecraftRenderRadius({
  id,
  mode,
  baseRadius,
  overviewRadius,
  distance,
  verticalFieldOfViewDegrees,
  viewportHeightPixels,
}: SpacecraftRenderRadiusState) {
  if (
    mode !== "true" ||
    !isOrbitalObservatoryId(id) ||
    distance <= 0 ||
    viewportHeightPixels <= 0
  ) {
    return baseRadius;
  }

  const halfFieldOfViewRadians = (verticalFieldOfViewDegrees * Math.PI) / 360;
  const readableRadius =
    (distance * Math.tan(halfFieldOfViewRadians) * SPACECRAFT_MODEL_MINIMUM_DIAMETER_PX) /
    viewportHeightPixels;

  // Keep close scientific views legible, but cap the world-space enlargement so
  // an observatory cannot grow indefinitely when the camera retreats toward L2.
  return Math.max(baseRadius, Math.min(readableRadius, overviewRadius));
}

export function shouldLoadSpacecraftModel({
  layerVisible,
  selected,
  distance,
  diameterPixels,
}: SpacecraftModelLoadState) {
  return (
    layerVisible &&
    Number.isFinite(distance) &&
    (selected ||
      (distance <= SPACECRAFT_MODEL_PREFETCH_DISTANCE && diameterPixels >= MODEL_PREFETCH_PX))
  );
}

export function shouldShowSpacecraftModel({
  layerVisible,
  loaded,
  distance,
  selected,
  diameterPixels,
  wasVisible,
}: SpacecraftModelVisibilityState) {
  return (
    layerVisible &&
    loaded &&
    Number.isFinite(distance) &&
    distance <= SPACECRAFT_MODEL_LOD_DISTANCE &&
    (selected || diameterPixels >= (wasVisible ? MODEL_EXIT_PX : MODEL_ENTER_PX))
  );
}
