import { Quaternion, Vector3 } from "three/webgpu";

const LOCAL_UP = new Vector3(0, 1, 0);
const LOCAL_RIGHT = new Vector3(1, 0, 0);
const LOCAL_FORWARD = new Vector3(0, 0, -1);

export const MAX_PITCH = Math.PI / 2 - 0.015;
export const MAX_FLIGHT_SPEED = 50_000_000_000;
export const MIN_RELATIVE_FLIGHT_RATE = 0.02;
export const MAX_RELATIVE_FLIGHT_RATE = 4;

export function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function clampPitch(pitch: number) {
  return clamp(pitch, -MAX_PITCH, MAX_PITCH);
}

export function applyLocalFlightRotation(
  orientation: Quaternion,
  horizontalRadians: number,
  verticalRadians: number,
  horizontalRotation = new Quaternion(),
  verticalRotation = new Quaternion(),
) {
  horizontalRotation.setFromAxisAngle(LOCAL_UP, horizontalRadians);
  verticalRotation.setFromAxisAngle(LOCAL_RIGHT, verticalRadians);

  return orientation.multiply(horizontalRotation).multiply(verticalRotation).normalize();
}

export function applyLocalRollRotation(
  orientation: Quaternion,
  radians: number,
  rollRotation = new Quaternion(),
) {
  rollRotation.setFromAxisAngle(LOCAL_FORWARD, radians);

  return orientation.multiply(rollRotation).normalize();
}

export function applyLocalOrbitRotation(
  orientation: Quaternion,
  offset: Vector3,
  horizontalRadians: number,
  verticalRadians: number,
  rotationAxis = new Vector3(),
  horizontalRotation = new Quaternion(),
  verticalRotation = new Quaternion(),
) {
  rotationAxis.copy(LOCAL_UP).applyQuaternion(orientation).normalize();
  horizontalRotation.setFromAxisAngle(rotationAxis, horizontalRadians);
  offset.applyQuaternion(horizontalRotation);
  orientation.premultiply(horizontalRotation);

  rotationAxis.copy(LOCAL_RIGHT).applyQuaternion(orientation).normalize();
  verticalRotation.setFromAxisAngle(rotationAxis, verticalRadians);
  offset.applyQuaternion(verticalRotation);

  return orientation.premultiply(verticalRotation).normalize();
}

export function dampingAlpha(rate: number, deltaSeconds: number) {
  return 1 - Math.exp(-Math.max(0, rate) * Math.max(0, deltaSeconds));
}

export function suggestedSpeedForDistance(distance: number) {
  return clamp(Math.max(distance, 1) / 5, 0.5, MAX_FLIGHT_SPEED);
}

export function speedForPreset(preset: number) {
  const safePreset = clamp(Math.round(preset), 1, 9);
  const minimumExponent = Math.log2(0.25);
  const maximumExponent = Math.log2(MAX_FLIGHT_SPEED);
  const exponent = minimumExponent + ((safePreset - 1) / 8) * (maximumExponent - minimumExponent);

  return 2 ** exponent;
}

export function relativeFlightRateForSpeed(speed: number) {
  const minimumExponent = Math.log2(0.25);
  const maximumExponent = Math.log2(MAX_FLIGHT_SPEED);
  const speedExponent = Math.log2(clamp(speed, 0.25, MAX_FLIGHT_SPEED));
  const normalized = (speedExponent - minimumExponent) / (maximumExponent - minimumExponent);
  const minimumRateExponent = Math.log(MIN_RELATIVE_FLIGHT_RATE);
  const maximumRateExponent = Math.log(MAX_RELATIVE_FLIGHT_RATE);

  return Math.exp(minimumRateExponent + normalized * (maximumRateExponent - minimumRateExponent));
}

/** First contact along a manual camera step. Direction is a unit vector in the local frame. */
export function limitTravelAtSphere(
  start: Vector3,
  direction: Vector3,
  distance: number,
  centre: Vector3,
  radius: number,
) {
  const offset = centre.clone().sub(start);
  const along = offset.dot(direction);
  if (along <= 0 || along - radius >= distance) return distance;

  // Measure the perpendicular offset directly so long approaches retain small radii.
  const perpendicularSq = offset.addScaledVector(direction, -along).lengthSq();
  const halfChordSq = radius * radius - perpendicularSq;
  if (halfChordSq <= 0) return distance;
  return Math.min(distance, Math.max(0, along - Math.sqrt(halfChordSq)));
}

export function scaleOrbitDistance(distance: number, wheelDeltaPixels: number) {
  const scaled = Math.max(distance, 1e-9) * Math.exp(wheelDeltaPixels * 0.0015);
  return Number.isFinite(scaled) ? Math.max(scaled, 1e-9) : Number.MAX_VALUE;
}

export function arrivalDistanceForRadius(radius: number, scientific: boolean) {
  const safeRadius = Math.max(radius, 1e-9);
  return scientific ? safeRadius * 6 : Math.max(safeRadius * 5, 1.2);
}

export function nearPlaneForTarget(distance: number, radius: number, scientific: boolean) {
  if (!scientific) return 0.0005;

  const safeRadius = Math.max(radius, 1e-9);
  const surfaceDistance = Math.max(distance - safeRadius, safeRadius * 0.1);
  return clamp(Math.min(safeRadius * 0.05, surfaceDistance * 0.02), 1e-9, 0.0005);
}

export function farPlaneForDistance(distance: number) {
  return Math.max(2_000_000_000, Math.max(distance, 0) * 2.5);
}

export function computeOrbitOffset(
  distance: number,
  yaw: number,
  pitch: number,
  output = new Vector3(),
) {
  const safeDistance = Math.max(distance, 1e-9);
  const safePitch = clampPitch(pitch);
  const horizontal = Math.cos(safePitch) * safeDistance;

  return output.set(
    Math.sin(yaw) * horizontal,
    Math.sin(safePitch) * safeDistance,
    Math.cos(yaw) * horizontal,
  );
}
