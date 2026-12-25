export interface LocalGroupGalaxyLodInput {
  physicalDiameter: number;
  distance: number;
  verticalFieldOfViewDegrees: number;
  viewportHeightPixels: number;
  visualMode: boolean;
  selected: boolean;
  representation: "published-half-light-model" | "catalogue-marker";
}

export interface LocalGroupGalaxyLod {
  displayedDiameter: number;
  projectedPhysicalDiameterPixels: number;
  brightnessMultiplier: number;
  opacity: number;
  usesVisualSizeProxy: boolean;
  symbolicMarker: boolean;
}

const VISUAL_MODEL_MINIMUM_PX = 10;
const VISUAL_MODEL_MAX_MULTIPLIER = 16;
const SCIENTIFIC_MARKER_PX = 7;
const VISUAL_MARKER_PX = 11;

/**
 * Scientific mode preserves every measured half-light diameter. Visual mode
 * may enlarge it only enough to remain readable. Records without a published
 * ellipse are always symbolic screen-space markers and never receive a fake
 * physical diameter.
 */
export function getLocalGroupGalaxyLod({
  physicalDiameter,
  distance,
  verticalFieldOfViewDegrees,
  viewportHeightPixels,
  visualMode,
  selected,
  representation,
}: LocalGroupGalaxyLodInput): LocalGroupGalaxyLod {
  const safeDistance = Math.max(distance, 1e-12);
  const safeHeight = Math.max(viewportHeightPixels, 1);
  const verticalSpan =
    2 * safeDistance * Math.tan((Math.max(verticalFieldOfViewDegrees, 1) * Math.PI) / 360);
  const worldUnitsPerPixel = verticalSpan / safeHeight;
  const projectedPhysicalDiameterPixels =
    Math.max(physicalDiameter, 0) / Math.max(worldUnitsPerPixel, 1e-12);

  if (representation === "catalogue-marker") {
    const markerPixels =
      (visualMode ? VISUAL_MARKER_PX : SCIENTIFIC_MARKER_PX) * (selected ? 1.45 : 1);
    return {
      displayedDiameter: worldUnitsPerPixel * markerPixels,
      projectedPhysicalDiameterPixels: 0,
      brightnessMultiplier: visualMode ? 1.2 : 1,
      opacity: visualMode ? 0.95 : 0.76,
      usesVisualSizeProxy: false,
      symbolicMarker: true,
    };
  }

  if (!visualMode) {
    return {
      displayedDiameter: physicalDiameter,
      projectedPhysicalDiameterPixels,
      brightnessMultiplier: 1,
      opacity: 0.72,
      usesVisualSizeProxy: false,
      symbolicMarker: false,
    };
  }

  const targetPixels = VISUAL_MODEL_MINIMUM_PX * (selected ? 1.4 : 1);
  const multiplier = Math.min(
    VISUAL_MODEL_MAX_MULTIPLIER,
    Math.max(1, targetPixels / Math.max(projectedPhysicalDiameterPixels, 1e-12)),
  );
  return {
    displayedDiameter: physicalDiameter * multiplier,
    projectedPhysicalDiameterPixels,
    brightnessMultiplier: 1.18,
    opacity: 1,
    usesVisualSizeProxy: multiplier > 1.000_001,
    symbolicMarker: false,
  };
}
