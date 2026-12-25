import { BLACK_HOLE_SHADOW_RADIUS_RS } from "./blackHolePhysics";

export const BLACK_HOLE_FLOW_OUTER_RADIUS_RS = 10;
// Cover the inner photosphere while blending into the weak-field disk farther out.
export const BINARY_DISK_LENS_EXTENT_RS = 44;
export const BLACK_HOLE_LENS_EXTENT_RS = 14;

/** Resolve the physical shadow, never a display-mode enlargement of the horizon. */
export function getBlackHoleLod(
  distance: number,
  radius: number,
  fovDegrees: number,
  height: number,
) {
  const shadowPixels =
    (radius * BLACK_HOLE_SHADOW_RADIUS_RS * Math.max(height, 1)) /
    (Math.max(distance, radius) * Math.tan((fovDegrees * Math.PI) / 360));
  const t = Math.max(0, Math.min(1, (shadowPixels - 4) / 12));
  const resolvedOpacity = t * t * (3 - 2 * t);
  return { shadowPixels, resolvedOpacity, markerOpacity: 1 - resolvedOpacity };
}
