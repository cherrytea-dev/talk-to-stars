import type { CatalogObject } from "../../catalog/types";
import { isLocalSolarLevel, type AtlasLevel } from "../../features/atlas/atlasLevels";
import { arrivalDistanceForRadius } from "../camera/flightMath";
import { getSolarFigureBoundingRadius } from "../../features/solar/solarFigureCatalog";
import { getDisplayRadius, type SolarScaleMode } from "../../features/solar/solarScale";

const CAMERA_CLEARANCE_FACTOR = 1.03;

export type SolarSelectionTransitionAction = "preserve" | "select-sun";

interface SolarSelectionTransitionContext {
  atlasLevel: AtlasLevel;
  localStellarSystemId: string;
  selectedSolarId: string | null;
  navigationTargetId: string | null;
}

/**
 * A Solar System destination remains authoritative while its rendering layer is
 * hidden. Ordinary selections still collapse to the Sun when the camera leaves
 * the local solar frame, preserving the existing atlas browsing behaviour.
 */
export function getSolarSelectionTransitionAction({
  atlasLevel,
  localStellarSystemId,
  selectedSolarId,
  navigationTargetId,
}: SolarSelectionTransitionContext): SolarSelectionTransitionAction {
  const solarVisible = isLocalSolarLevel(atlasLevel) && localStellarSystemId === "sun";
  if (solarVisible || !selectedSolarId || selectedSolarId === "sun") return "preserve";
  return navigationTargetId === selectedSolarId ? "preserve" : "select-sun";
}

/**
 * Camera collision uses the canonical mode-specific body radius. Screen-space
 * minimum sizes belong to visual LOD and must never enlarge physical clearance.
 */
export function getSolarCameraClearanceDistance(object: CatalogObject, scaleMode: SolarScaleMode) {
  const radius = getDisplayRadius(object, scaleMode);
  return getSolarFigureBoundingRadius(object, radius) * CAMERA_CLEARANCE_FACTOR;
}

export function getSolarArrivalDistance(object: CatalogObject, scaleMode: SolarScaleMode) {
  const radius = getSolarFigureBoundingRadius(object, getDisplayRadius(object, scaleMode));
  if (object.type === "moon" && scaleMode === "overview") return radius * 5;
  return arrivalDistanceForRadius(radius, scaleMode === "true");
}
