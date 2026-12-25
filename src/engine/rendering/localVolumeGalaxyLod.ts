export const LOCAL_VOLUME_OBSERVED_FIELD_SCALE = 1.35;

const VISUAL_MIN_DIAMETER_PX = 12;
const VISUAL_MAX_DIAMETER_PX = 16;
const VISUAL_MAX_SIZE_MULTIPLIER = 3.2;
const VISUAL_BRIGHTNESS_MULTIPLIER = 1.14;

export interface LocalVolumeGalaxyLodInput {
  physicalFieldDiameter: number;
  distance: number;
  verticalFieldOfViewDegrees: number;
  viewportHeightPixels: number;
  absoluteBMagnitude: number | null;
  visualMode: boolean;
  representation: "observed-cutout" | "published-diameter-marker" | "catalogue-marker";
}

export interface LocalVolumeGalaxyLod {
  projectedPhysicalDiameterPixels: number;
  sizeMultiplier: number;
  brightnessMultiplier: number;
  opacity: number;
  usesVisualSizeProxy: boolean;
}

/**
 * Keeps observed L6 plates legible in Visual mode without changing their
 * catalogue position or J2000 orientation. Scientific mode is always the
 * physical DSS2 field size. The proxy converges continuously to 1 as the
 * physical field itself becomes readable on screen.
 */
export function getLocalVolumeGalaxyLod({
  physicalFieldDiameter,
  distance,
  verticalFieldOfViewDegrees,
  viewportHeightPixels,
  absoluteBMagnitude,
  visualMode,
  representation,
}: LocalVolumeGalaxyLodInput): LocalVolumeGalaxyLod {
  const safeDistance = Math.max(distance, 1e-12);
  const safeHeight = Math.max(viewportHeightPixels, 1);
  const verticalSpan =
    2 * safeDistance * Math.tan((Math.max(verticalFieldOfViewDegrees, 1) * Math.PI) / 360);
  const projectedPhysicalDiameterPixels =
    (Math.max(physicalFieldDiameter, 0) * safeHeight) / Math.max(verticalSpan, 1e-12);

  if (representation === "catalogue-marker") {
    const markerPixels = visualMode ? 11 : 7;
    return {
      projectedPhysicalDiameterPixels: 0,
      sizeMultiplier:
        (verticalSpan / safeHeight / Math.max(physicalFieldDiameter, 1e-12)) * markerPixels,
      brightnessMultiplier: visualMode ? 1.2 : 1,
      opacity: visualMode ? 0.95 : 0.76,
      usesVisualSizeProxy: false,
    };
  }

  if (!visualMode) {
    return {
      projectedPhysicalDiameterPixels,
      sizeMultiplier: 1,
      brightnessMultiplier: 1,
      opacity: 0.72,
      usesVisualSizeProxy: false,
    };
  }

  const luminosityWeight =
    absoluteBMagnitude == null ? 0.5 : clamp01((-absoluteBMagnitude - 18) / 3);
  const targetDiameterPixels = mix(
    VISUAL_MIN_DIAMETER_PX,
    VISUAL_MAX_DIAMETER_PX,
    luminosityWeight,
  );
  const sizeMultiplier = Math.min(
    VISUAL_MAX_SIZE_MULTIPLIER,
    Math.max(1, targetDiameterPixels / Math.max(projectedPhysicalDiameterPixels, 1e-12)),
  );

  return {
    projectedPhysicalDiameterPixels,
    sizeMultiplier,
    brightnessMultiplier: VISUAL_BRIGHTNESS_MULTIPLIER,
    opacity: 1,
    usesVisualSizeProxy: sizeMultiplier > 1.000_001,
  };
}

function mix(from: number, to: number, weight: number) {
  return from + (to - from) * weight;
}

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}
