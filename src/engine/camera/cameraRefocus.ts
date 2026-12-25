import { Quaternion } from "three/webgpu";

export const MIN_CAMERA_REFOCUS_DURATION_SECONDS = 0.25;
export const MAX_CAMERA_REFOCUS_DURATION_SECONDS = 1.4;

const NEGLIGIBLE_ANGLE_RADIANS = 1e-4;

export function cameraRefocusDuration(angleRadians: number) {
  const angle = Math.min(Math.max(angleRadians, 0), Math.PI);
  if (angle <= NEGLIGIBLE_ANGLE_RADIANS) return 0;

  return (
    MIN_CAMERA_REFOCUS_DURATION_SECONDS +
    (angle / Math.PI) * (MAX_CAMERA_REFOCUS_DURATION_SECONDS - MIN_CAMERA_REFOCUS_DURATION_SECONDS)
  );
}

export function easeInOutCubic(progress: number) {
  const t = Math.min(Math.max(progress, 0), 1);
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}

export function interpolateCameraRefocus(
  output: Quaternion,
  from: Quaternion,
  to: Quaternion,
  progress: number,
) {
  return output.slerpQuaternions(from, to, easeInOutCubic(progress));
}
