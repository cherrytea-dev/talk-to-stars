import { Box3, MathUtils, Vector3 } from "three/webgpu";

import type { ReplayTimelineEvent } from "../../features/replay/replayDirector";

const DAY_MS = 86_400_000;

export interface ReplayCameraView {
  position: Vector3;
  lookAt: Vector3;
}

export function getFormationFollowView(
  target: Vector3,
  direction: Vector3,
  framingDistance: number,
  previousDistance: number,
  clearance: number,
  seconds: number,
) {
  // Smooth the zoom in target space. Smoothing world position lets a fast
  // remnant leave the view before the camera catches up.
  const distance = Math.max(
    clearance,
    MathUtils.lerp(previousDistance, framingDistance, 1 - Math.exp(-seconds * 12)),
  );
  return { position: target.clone().addScaledVector(direction, distance), distance };
}

export function getFormationFinaleFraming(
  encounter: Vector3,
  encounterExtent: number,
  sun: Vector3,
  venus: Vector3,
  mercury: Vector3,
  progress: number,
) {
  const overview = MathUtils.smoothstep(progress, 0.89, 0.978);
  if (overview === 0) return { focus: encounter, extent: encounterExtent };
  const bodies = [sun, venus, mercury];
  const focus = new Box3().setFromPoints(bodies).getCenter(new Vector3());
  const finalExtent = Math.max(...bodies.map((body) => body.distanceTo(focus))) * 1.12;
  if (overview === 1) return { focus, extent: finalExtent };
  const extent = encounterExtent * (finalExtent / encounterExtent) ** overview;
  // Keep the followed remnant framed until the widening shot has room to pan.
  const pan = Math.min(overview, Math.abs(extent - encounterExtent) / Math.max(encounter.distanceTo(focus), 1e-9));
  return { focus: encounter.clone().lerp(focus, pan), extent };
}

interface ReplayStartViewOptions {
  actorPosition: Vector3;
  actorForward: Vector3;
  celestialNorth: Vector3;
  distance: number;
}

interface ReplayEventViewOptions extends Omit<ReplayStartViewOptions, "distance"> {
  targetPosition?: Vector3;
  verticalFovDegrees: number;
  elevationDegrees: number;
  sideDegrees: number;
  padding: number;
  minimumDistance: number;
}

export function getReplayStartView({
  actorPosition,
  actorForward,
  celestialNorth,
  distance,
}: ReplayStartViewOptions): ReplayCameraView {
  const frame = getTrajectoryFrame(actorForward, celestialNorth);
  const offset = frame.forward
    .clone()
    .multiplyScalar(-0.72)
    .addScaledVector(frame.north, 0.62)
    .addScaledVector(frame.side, 0.3)
    .normalize();
  const safeDistance = Math.max(distance, 1e-6);

  return {
    position: actorPosition.clone().addScaledVector(offset, safeDistance),
    lookAt: actorPosition.clone().addScaledVector(frame.forward, safeDistance * 0.2),
  };
}

export function getReplayEventView({
  actorPosition,
  actorForward,
  celestialNorth,
  targetPosition,
  verticalFovDegrees,
  elevationDegrees,
  sideDegrees,
  padding,
  minimumDistance,
}: ReplayEventViewOptions): ReplayCameraView {
  if (!targetPosition) {
    return getReplayStartView({
      actorPosition,
      actorForward,
      celestialNorth,
      distance: minimumDistance,
    });
  }

  const centre = actorPosition.clone().add(targetPosition).multiplyScalar(0.5);
  const span = actorPosition.distanceTo(targetPosition);
  const halfFovRadians = (Math.max(1, verticalFovDegrees) * Math.PI) / 360;
  const framingDistance = (span * 0.5 * Math.max(1, padding)) / Math.tan(halfFovRadians);
  const frame = getTrajectoryFrame(actorForward, celestialNorth);
  const elevation = (elevationDegrees * Math.PI) / 180;
  const side = (sideDegrees * Math.PI) / 180;
  const planar = frame.forward
    .clone()
    .multiplyScalar(-Math.cos(side))
    .addScaledVector(frame.side, Math.sin(side));
  const offset = planar
    .multiplyScalar(Math.cos(elevation))
    .addScaledVector(frame.north, Math.sin(elevation))
    .normalize();

  return {
    position: centre.clone().addScaledVector(offset, Math.max(minimumDistance, framingDistance)),
    lookAt: centre,
  };
}

export function getReplayCloseupWeight(event: ReplayTimelineEvent, timeMs: number) {
  const days = (timeMs - event.timeMs) / DAY_MS;
  const { leadDays, focusBeforeDays, focusAfterDays, trailDays } = event.profile;
  return days < 0
    ? MathUtils.smoothstep(days, -leadDays, -focusBeforeDays)
    : 1 - MathUtils.smoothstep(days, focusAfterDays, trailDays);
}

interface SolarReplayFramingOptions {
  actorPosition: Vector3;
  direction: Vector3;
  orbitRadius: number;
  verticalFovDegrees: number;
  aspect: number;
  closeDistance: number;
  closeWeight: number;
}

export function getSolarReplayFraming({
  actorPosition,
  direction,
  orbitRadius,
  verticalFovDegrees,
  aspect,
  closeDistance,
  closeWeight,
}: SolarReplayFramingOptions) {
  const verticalSlope = Math.tan(MathUtils.degToRad(verticalFovDegrees * 0.5));
  const elevation = Math.abs(direction.y);
  const horizontal = Math.hypot(direction.x, direction.z);
  // Fit a disk in the ecliptic plane, including its nearer edge in perspective.
  const overviewDistance =
    orbitRadius *
    Math.max(
      horizontal + elevation / verticalSlope,
      Math.hypot(horizontal, 1 / (verticalSlope * aspect)),
    );
  if (closeWeight === 0) return { lookAt: new Vector3(), distance: overviewDistance };
  const distance = overviewDistance * (closeDistance / overviewDistance) ** closeWeight;
  // Shift the centre as the field widens so the spacecraft stays in shot during the pullback.
  const actorWeight = (overviewDistance - distance) / (overviewDistance - closeDistance);
  return { lookAt: actorPosition.clone().multiplyScalar(actorWeight), distance };
}

function getTrajectoryFrame(actorForward: Vector3, celestialNorth: Vector3) {
  const forward = actorForward.clone().normalize();
  if (forward.lengthSq() < 1e-10) forward.set(0, 0, -1);

  const north = celestialNorth.clone().addScaledVector(forward, -celestialNorth.dot(forward));
  if (north.lengthSq() < 1e-10) {
    north.copy(Math.abs(forward.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0));
    north.addScaledVector(forward, -north.dot(forward));
  }
  north.normalize();
  const side = new Vector3().crossVectors(forward, north).normalize();
  return { forward, north, side };
}
