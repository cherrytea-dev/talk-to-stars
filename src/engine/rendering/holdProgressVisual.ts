export const HOLD_PROGRESS_SEGMENTS = 96;
export const HOLD_PROGRESS_MIN_RADIUS_PIXELS = 24;
export const HOLD_PROGRESS_INNER_RADIUS = 1.32;
export const HOLD_PROGRESS_OUTER_RADIUS = 1.48;

export function resolveHoldProgressScale(markerRadius: number, minimumWorldRadius: number) {
  return Math.max(markerRadius, minimumWorldRadius);
}
