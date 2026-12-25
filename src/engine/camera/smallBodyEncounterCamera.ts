import { Vector3 } from "three/webgpu";

export interface SmallBodyEncounterViewInput {
  targetPosition: Vector3;
  parentPosition: Vector3;
  targetRadius: number;
  parentRadius: number;
}

export interface SmallBodyEncounterView {
  cameraPosition: Vector3;
  lookTarget: Vector3;
  fieldOfViewDegrees: number;
}

const MIN_ENCOUNTER_FOV_DEGREES = 0.35;
const MAX_ENCOUNTER_FOV_DEGREES = 40;
const DESIRED_PARENT_FRAME_FRACTION = 0.48;
const DESIRED_TARGET_FRAME_FRACTION = 0.3;

/**
 * Builds a physically placed telephoto view: the model stays at its catalogue
 * position and the parent is never rescaled or pulled closer for composition.
 */
export function getSmallBodyEncounterView({
  targetPosition,
  parentPosition,
  targetRadius,
  parentRadius,
}: SmallBodyEncounterViewInput): SmallBodyEncounterView {
  const safeTargetRadius = Math.max(targetRadius, 1e-9);
  const parentToTarget = targetPosition.clone().sub(parentPosition);
  if (parentToTarget.lengthSq() < 1e-18) parentToTarget.set(0, 0, 1);
  const orbitDistance = parentToTarget.length();
  const outward = parentToTarget.normalize();

  const parentAngularDiameter = 2 * Math.atan(parentRadius / Math.max(orbitDistance, parentRadius));
  const fieldOfViewRadians = clamp(
    parentAngularDiameter / DESIRED_PARENT_FRAME_FRACTION,
    degreesToRadians(MIN_ENCOUNTER_FOV_DEGREES),
    degreesToRadians(MAX_ENCOUNTER_FOV_DEGREES),
  );
  const targetAngularDiameter = fieldOfViewRadians * DESIRED_TARGET_FRAME_FRACTION;
  const cameraDistance = clamp(
    safeTargetRadius / Math.max(Math.tan(targetAngularDiameter * 0.5), 1e-9),
    safeTargetRadius * 3.2,
    Math.max(orbitDistance * 0.16, safeTargetRadius * 3.2),
  );

  const tangent = outward.clone().cross(new Vector3(0, 1, 0));
  if (tangent.lengthSq() < 1e-8) tangent.copy(outward).cross(new Vector3(1, 0, 0));
  tangent.normalize();
  const lateralOffset = Math.tan(fieldOfViewRadians * 0.15) * cameraDistance;
  const cameraPosition = targetPosition
    .clone()
    .addScaledVector(outward, cameraDistance)
    .addScaledVector(tangent, lateralOffset);
  const targetDirection = targetPosition.clone().sub(cameraPosition).normalize();
  const parentDirection = parentPosition.clone().sub(cameraPosition).normalize();
  const lookDirection = targetDirection
    .multiplyScalar(0.56)
    .addScaledVector(parentDirection, 0.44)
    .normalize();

  return {
    cameraPosition,
    lookTarget: cameraPosition.clone().addScaledVector(lookDirection, Math.max(cameraDistance, 1)),
    fieldOfViewDegrees: radiansToDegrees(fieldOfViewRadians),
  };
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

function degreesToRadians(value: number) {
  return (value * Math.PI) / 180;
}

function radiansToDegrees(value: number) {
  return (value * 180) / Math.PI;
}
