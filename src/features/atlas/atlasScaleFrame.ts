import { DISPLAY_UNIT_KM, AU_DISPLAY_UNITS } from "../solar/solarUnits";
import type { SolarScaleMode } from "../solar/solarScale";
import { LIGHT_YEAR_KM, PARSEC_DISPLAY_UNITS } from "../stellar/coordinates";
import type { AtlasLevel } from "./atlasLevels";

export interface AtlasScaleUnit {
  label: "KM" | "AU" | "LY" | "PC" | "KPC" | "MPC";
  displayUnitsPerUnit: number;
}

export interface AtlasScaleFrameStep {
  label: string;
  opacity: number;
  sizeDisplayUnits: number;
  value: number;
}

export interface AtlasScaleFrameLadder {
  primary: AtlasScaleFrameStep;
  secondary: AtlasScaleFrameStep;
  progress: number;
}

const TARGET_FRAME_PIXELS = 150;

export function getAtlasScaleUnit(level: AtlasLevel, scaleMode: SolarScaleMode): AtlasScaleUnit {
  if (level === "body" || level === "planetary") {
    return { label: "KM", displayUnitsPerUnit: 1 / DISPLAY_UNIT_KM };
  }
  if (level === "solar") {
    return { label: "AU", displayUnitsPerUnit: AU_DISPLAY_UNITS };
  }
  if (scaleMode === "overview") {
    return { label: "LY", displayUnitsPerUnit: LIGHT_YEAR_KM / DISPLAY_UNIT_KM };
  }
  if (level === "stellar") {
    return { label: "PC", displayUnitsPerUnit: PARSEC_DISPLAY_UNITS };
  }
  if (level === "galactic") {
    return { label: "KPC", displayUnitsPerUnit: PARSEC_DISPLAY_UNITS * 1_000 };
  }
  return { label: "MPC", displayUnitsPerUnit: PARSEC_DISPLAY_UNITS * 1_000_000 };
}

export function getAtlasScaleFrameLadder(
  level: AtlasLevel,
  distanceToAnchor: number,
  verticalFieldOfViewDegrees: number,
  viewportHeightPixels: number,
  scaleMode: SolarScaleMode,
): AtlasScaleFrameLadder {
  const defaultUnit = getAtlasScaleUnit(level, scaleMode);
  const worldUnitsPerPixel =
    viewportHeightPixels > 0 && distanceToAnchor > 0
      ? (distanceToAnchor * 2 * Math.tan((verticalFieldOfViewDegrees * Math.PI) / 360)) /
        viewportHeightPixels
      : defaultUnit.displayUnitsPerUnit / TARGET_FRAME_PIXELS;
  const desiredSizeDisplayUnits = worldUnitsPerPixel * TARGET_FRAME_PIXELS;
  const unit = getScaleFrameUnit(level, scaleMode, desiredSizeDisplayUnits);
  // L2 and L3 describe the same ruler in different units. Keep the physical
  // rungs continuous through the AU-to-light-year (or parsec) boundary.
  let spacing = unit;
  let ceiling = Infinity;
  if (level === "solar" || level === "stellar") {
    const stellarUnit = getAtlasScaleUnit("stellar", scaleMode);
    if (desiredSizeDisplayUnits >= stellarUnit.displayUnitsPerUnit) {
      spacing = stellarUnit;
    } else if (scaleMode === "overview" && desiredSizeDisplayUnits < AU_DISPLAY_UNITS) {
      spacing = getAtlasScaleUnit("body", scaleMode);
      ceiling = AU_DISPLAY_UNITS;
    } else {
      spacing = getAtlasScaleUnit("solar", scaleMode);
      ceiling = stellarUnit.displayUnitsPerUnit;
    }
  }
  const value = desiredSizeDisplayUnits / spacing.displayUnitsPerUnit;
  const exponent = Math.floor(Math.log10(Math.max(Number.MIN_VALUE, value)));
  const lower = 10 ** exponent * spacing.displayUnitsPerUnit;
  const upper = Math.min(10 ** (exponent + 1) * spacing.displayUnitsPerUnit, ceiling);
  const progress = Math.min(
    1,
    Math.max(0, Math.log(desiredSizeDisplayUnits / lower) / Math.log(upper / lower)),
  );
  return {
    primary: createStep(lower, unit, 1 - smootherstep(0.55, 0.95, progress)),
    secondary: createStep(upper, unit, smootherstep(0.25, 0.7, progress)),
    progress,
  };
}

export function formatAtlasScaleFrameSize(
  size: number,
  level: AtlasLevel,
  scaleMode: SolarScaleMode,
) {
  const unit = getScaleFrameUnit(level, scaleMode, size);
  return formatScaleValue(size / unit.displayUnitsPerUnit, unit.label);
}

export function getDominantAtlasScaleFrameStep(ladder: AtlasScaleFrameLadder) {
  return ladder.secondary.opacity > ladder.primary.opacity ? ladder.secondary : ladder.primary;
}

export function isAtlasScaleFrameInsideObject(frameSize: number, objectRadius: number) {
  if (frameSize <= 0 || objectRadius <= 0) return false;
  const frameCornerRadius = (frameSize * Math.sqrt(3)) / 2;
  return frameCornerRadius <= objectRadius;
}

function getScaleFrameUnit(
  level: AtlasLevel,
  scaleMode: SolarScaleMode,
  desiredSizeDisplayUnits: number,
) {
  if (level === "solar" && scaleMode === "overview" && desiredSizeDisplayUnits < AU_DISPLAY_UNITS) {
    return { label: "KM", displayUnitsPerUnit: 1 / DISPLAY_UNIT_KM } as const;
  }
  return getAtlasScaleUnit(level, scaleMode);
}

function createStep(
  sizeDisplayUnits: number,
  unit: AtlasScaleUnit,
  opacity: number,
): AtlasScaleFrameStep {
  const value = sizeDisplayUnits / unit.displayUnitsPerUnit;
  return { label: formatScaleValue(value, unit.label), opacity, sizeDisplayUnits, value };
}

function formatScaleValue(rawValue: number, unit: AtlasScaleUnit["label"]) {
  // Remove unit-conversion roundoff before choosing K/M/B prefixes.
  const value = Number(rawValue.toPrecision(14));
  if (unit === "KM" && value >= 1_000_000) {
    return `${formatNiceNumber(value / 1_000_000)}M KM`;
  }
  if ((unit === "PC" || unit === "LY") && value >= 1_000_000_000) {
    return `${formatNiceNumber(value / 1_000_000_000)}B ${unit}`;
  }
  if ((unit === "PC" || unit === "LY") && value >= 1_000_000) {
    return `${formatNiceNumber(value / 1_000_000)}M ${unit}`;
  }
  if ((unit === "PC" || unit === "LY") && value >= 1_000) {
    return `${formatNiceNumber(value / 1_000)}K ${unit}`;
  }
  return `${formatNiceNumber(value)} ${unit}`;
}

function formatNiceNumber(value: number) {
  if (value >= 1_000) return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (value >= 1) return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return value.toLocaleString("en-US", { maximumSignificantDigits: 2 });
}

function smootherstep(edge0: number, edge1: number, value: number) {
  if (edge0 === edge1) return value < edge0 ? 0 : 1;
  const normalized = Math.min(Math.max((value - edge0) / (edge1 - edge0), 0), 1);
  return normalized * normalized * normalized * (normalized * (normalized * 6 - 15) + 10);
}
