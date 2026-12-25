import type { AtlasLevel } from "../atlas/atlasLevels";
import { L11_BONUS_ENTRY_DISTANCE_MPC } from "../cosmology/observableUniverseTransition";

export const L11_BONUS_UNIVERSE_SPHERE_RADIUS = 1.8;
export const L11_BONUS_RETURN_DISTANCE = L11_BONUS_UNIVERSE_SPHERE_RADIUS * 0.92;
export const L11_BONUS_ENTRY_CAMERA_DISTANCE = 6.25;
export const L11_BONUS_MAX_CAMERA_DISTANCE = 18;
export const L11_BONUS_UNIVERSE_SPHERE_LIFT = 1.45;
export const L11_BONUS_RETURN_L11_RADIUS_FRACTION = 0.94;

export interface L11BonusEntryMetrics {
  atlasLevel: AtlasLevel;
  distanceFromObserverMpc: number;
  l11RuntimeReady: boolean;
}

export function shouldEnterL11Bonus(metrics: L11BonusEntryMetrics) {
  return (
    metrics.atlasLevel === "observable-universe" &&
    metrics.l11RuntimeReady &&
    Number.isFinite(metrics.distanceFromObserverMpc) &&
    metrics.distanceFromObserverMpc >= getL11BonusEntryRadiusMpc()
  );
}

export function getL11BonusEntryRadiusMpc() {
  return L11_BONUS_ENTRY_DISTANCE_MPC;
}

export function shouldReturnFromL11Bonus(distanceToUniverseSphere: number) {
  return (
    Number.isFinite(distanceToUniverseSphere) &&
    distanceToUniverseSphere <= L11_BONUS_RETURN_DISTANCE
  );
}

export function getL11BonusReturnPosition(
  entryPosition: readonly number[],
  entryRadiusDisplayUnits: number,
): [number, number, number] {
  if (
    entryPosition.length !== 3 ||
    entryPosition.some((value) => !Number.isFinite(value)) ||
    !Number.isFinite(entryRadiusDisplayUnits) ||
    entryRadiusDisplayUnits <= 0
  ) {
    throw new RangeError("L11bonus return position requires finite coordinates and radius");
  }

  const [x, y, z] = entryPosition;
  const distance = Math.hypot(x, y, z);
  const safeDistance = entryRadiusDisplayUnits * L11_BONUS_RETURN_L11_RADIUS_FRACTION;
  if (distance === 0 || distance <= safeDistance) return [x, y, z];
  const scale = safeDistance / distance;
  return [x * scale, y * scale, z * scale];
}

export function getL11BonusDistanceInLocalFrame(
  cameraLocal: readonly number[],
  sphereCentreAbsolute: readonly number[],
  originOffset: readonly number[],
) {
  return Math.hypot(
    cameraLocal[0] - (sphereCentreAbsolute[0] - originOffset[0]),
    cameraLocal[1] - (sphereCentreAbsolute[1] - originOffset[1]),
    cameraLocal[2] - (sphereCentreAbsolute[2] - originOffset[2]),
  );
}
