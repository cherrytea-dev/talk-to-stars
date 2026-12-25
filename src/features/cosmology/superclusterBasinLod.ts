import { PARSEC_DISPLAY_UNITS } from "../stellar/coordinates";

export function getViewportCoverageMpc(
  distanceFromObserverDisplayUnits: number,
  verticalFieldOfViewDegrees: number,
) {
  const distanceMpc =
    Math.max(0, distanceFromObserverDisplayUnits) / PARSEC_DISPLAY_UNITS / 1_000_000;
  const halfFovRadians = (Math.max(1, verticalFieldOfViewDegrees) * Math.PI) / 360;
  return 2 * distanceMpc * Math.tan(halfFovRadians);
}
