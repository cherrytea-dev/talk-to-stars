import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  MeshBasicNodeMaterial,
  Vector3,
} from "three/webgpu";
import {
  attribute,
  cameraPosition,
  cross,
  modelWorldMatrixInverse,
  uniform,
  vec4,
} from "three/tsl";

import type { OrbitVisualSettings } from "../../features/atlas/atlasVisualPreferences";
import { calculatePlanetPositionById } from "../../features/solar/jplApproximate";
import {
  getSpacecraftTrajectoryAnchorTimes,
  getSpacecraftEphemerisCoverage,
  getSpacecraftMissionLaunch,
  getSpacecraftState,
  isEarthOrbitingSpacecraftId,
  isMissionReplaySpacecraftId,
  type SpacecraftId,
  type Vector3Tuple,
} from "../../features/solar/spacecraftEphemeris";
import { getSpacecraftEncounterDisplayPositions } from "./spacecraftEncounterDisplay";
import { VISUAL_EARTH_SPACECRAFT_ORBIT_SCALE } from "../../features/solar/solarScale";
import { DISPLAY_UNIT_KM } from "../../features/solar/solarUnits";
import type { SpacecraftMotionPath } from "./orbitalObservatoryPaths";

const DAY_MS = 86_400_000;
const LAUNCH_BRIDGE_MAX_STEP_MS = 3 * 60 * 60 * 1_000;
const MAX_SAMPLE_STEP_DAYS = 30;
const MIDPOINT_TOLERANCE_DISPLAY_UNITS = 0.002;
const MAX_SUBDIVISION_DEPTH = 10;

export function spacecraftTrailsAllowed(replayKind: string | undefined) {
  return replayKind !== "comet" && replayKind !== "impact";
}

export interface SpacecraftTrajectorySample {
  missionDay: number;
  position: Vector3;
  overviewPosition?: Vector3;
}

export interface SpacecraftTrajectoryTrail {
  mesh: Mesh<BufferGeometry, MeshBasicNodeMaterial>;
  samples: readonly SpacecraftTrajectorySample[];
  uploadedBytes: number;
  update(
    currentMissionDay: number,
    durationDays: number,
    headHalfWidth: number,
    settings: OrbitVisualSettings,
    overviewMode: boolean,
    screenHalfWidthPerDistance: number,
  ): void;
}

export function createSpacecraftTrajectoryTrail(
  id: SpacecraftId,
  color: Color,
  settings: OrbitVisualSettings,
  headHalfWidth: number,
  samples = buildSpacecraftTrajectorySamples(id),
): SpacecraftTrajectoryTrail {
  const geometry = createSpacecraftTrajectoryTrailGeometry(samples);
  const segmentStart = attribute("trailSegmentStart", "vec3");
  const segmentEnd = attribute("trailSegmentEnd", "vec3");
  const segmentStartOverview = attribute("trailSegmentStartOverview", "vec3");
  const segmentEndOverview = attribute("trailSegmentEndOverview", "vec3");
  const segmentStartDay = attribute("trailSegmentStartDay", "float");
  const segmentEndDay = attribute("trailSegmentEndDay", "float");
  const endpoint = attribute("trailEndpoint", "float");
  const sideSign = attribute("trailSideSign", "float");
  const fallbackSide = attribute("trailFallbackSide", "vec3").normalize();

  const currentDay = uniform(0);
  const duration = uniform(30);
  const halfWidth = uniform(headHalfWidth);
  const screenHalfWidth = uniform(0);
  const taper = uniform(settings.trailTaper);
  const fade = uniform(settings.trailFade);
  const brightness = uniform(settings.trailBrightness);
  const opacity = uniform(settings.trailOpacity);
  const overviewWeight = uniform(0);
  const tint = uniform(color.clone());

  const activeSegmentStart = segmentStart
    .mul(overviewWeight.oneMinus())
    .add(segmentStartOverview.mul(overviewWeight));
  const activeSegmentEnd = segmentEnd
    .mul(overviewWeight.oneMinus())
    .add(segmentEndOverview.mul(overviewWeight));

  const segmentDuration = segmentEndDay.sub(segmentStartDay).max(1e-6);
  const visibleStartDay = currentDay.sub(duration);
  const startFraction = visibleStartDay.sub(segmentStartDay).div(segmentDuration).clamp(0, 1);
  const endFraction = currentDay.sub(segmentStartDay).div(segmentDuration).clamp(0, 1);
  const sampleFraction = startFraction.add(endFraction.sub(startFraction).mul(endpoint));
  const centre = activeSegmentStart.add(
    activeSegmentEnd.sub(activeSegmentStart).mul(sampleFraction),
  );
  const sampleDay = segmentStartDay.add(segmentDuration.mul(sampleFraction));
  const progress = sampleDay.sub(visibleStartDay).div(duration.max(1e-6)).clamp(0, 1);
  const visible = endFraction.sub(startFraction).greaterThan(1e-6);

  const tangent = activeSegmentEnd.sub(activeSegmentStart).normalize();
  const cameraLocal = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
  const toCamera = cameraLocal.sub(centre);
  const cameraFacingSide = cross(tangent, toCamera.normalize());
  const ribbonSide = cameraFacingSide
    .length()
    .greaterThan(1e-5)
    .select(cameraFacingSide.normalize(), fallbackSide)
    .mul(sideSign);
  const tailWidthScale = taper.mul(-0.92).add(1);
  const widthScale = tailWidthScale.add(tailWidthScale.oneMinus().mul(progress.pow(1.35)));

  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  const readableHalfWidth = halfWidth.max(toCamera.length().mul(screenHalfWidth));
  material.positionNode = centre.add(ribbonSide.mul(readableHalfWidth).mul(widthScale));
  material.colorNode = tint.mul(brightness).mul(progress.pow(fade));
  material.opacityNode = opacity.mul(visible.select(1, 0));

  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.userData.objectId = id;
  mesh.userData.orbitTrail = true;
  mesh.userData.spacecraftGpuTrail = true;

  return {
    mesh,
    samples,
    uploadedBytes: [
      ...new Set(Object.values(geometry.attributes).map((value) => value.array)),
    ].reduce((sum, array) => sum + array.byteLength, 0),
    update(
      currentMissionDayValue,
      durationDaysValue,
      headHalfWidthValue,
      nextSettings,
      overviewMode,
      screenHalfWidthPerDistance,
    ) {
      currentDay.value = currentMissionDayValue;
      duration.value = Math.max(1e-4, durationDaysValue);
      halfWidth.value = Math.max(0.00002, headHalfWidthValue);
      screenHalfWidth.value = Math.max(0, screenHalfWidthPerDistance);
      taper.value = nextSettings.trailTaper;
      fade.value = nextSettings.trailFade;
      brightness.value = nextSettings.trailBrightness;
      opacity.value = nextSettings.trailOpacity;
      overviewWeight.value = overviewMode ? 1 : 0;
    },
  };
}

export function buildSpacecraftMotionPathSamples(id: SpacecraftId, path: SpacecraftMotionPath) {
  const coverage = getSpacecraftEphemerisCoverage(id);
  if (path.kind === "orbit" && path.encounter) {
    const { startTimeMs, stepMs } = path.encounter;
    return {
      startTimeMs,
      samples: buildSpacecraftEncounterTrailSamples(
        id,
        path.centreId,
        startTimeMs,
        coverage.endTimeMs,
        stepMs,
      ),
    };
  }
  return { startTimeMs: coverage.startTimeMs, samples: buildSpacecraftTrajectorySamples(id) };
}

export function buildSpacecraftEncounterTrailSamples(
  id: SpacecraftId,
  planetId: string,
  startTimeMs: number,
  endTimeMs: number,
  stepMs: number,
) {
  const samples: SpacecraftTrajectorySample[] = [];
  const count = Math.ceil((endTimeMs - startTimeMs) / stepMs);
  for (let index = 0; index <= count; index++) {
    const timeMs = Math.min(startTimeMs + index * stepMs, endTimeMs);
    const state = getSpacecraftState(id, timeMs);
    const planetPosition = calculatePlanetPositionById(planetId, new Date(timeMs));
    if (!state || !planetPosition) continue;
    const encounter = getSpacecraftEncounterDisplayPositions(id, timeMs, state.positionKm);
    const position = encounter?.position ?? new Vector3(...state.positionKm);
    const overviewPosition = encounter?.overviewPosition ?? position;
    const centre = new Vector3(...planetPosition);
    samples.push({
      missionDay: (timeMs - startTimeMs) / DAY_MS,
      position: rendererPosition(position.clone().sub(centre).toArray()),
      overviewPosition: rendererPosition(overviewPosition.clone().sub(centre).toArray()),
    });
  }
  return samples;
}

export function buildSpacecraftTrajectorySamples(id: SpacecraftId) {
  const coverage = getSpacecraftEphemerisCoverage(id);
  const samples = buildLaunchBridgeSamples(id, coverage.startTimeMs);
  const appendInterval = (startTimeMs: number, endTimeMs: number, depth: number) => {
    const start = getSpacecraftState(id, startTimeMs);
    const end = getSpacecraftState(id, endTimeMs);
    if (!start || !end) return;

    const startPosition = rendererPositions(id, startTimeMs, start.positionKm);
    const endPosition = rendererPositions(id, endTimeMs, end.positionKm);
    const middleTimeMs = (startTimeMs + endTimeMs) * 0.5;
    const middle = getSpacecraftState(id, middleTimeMs);
    const middlePosition = middle ? rendererPositions(id, middleTimeMs, middle.positionKm) : null;
    const physicalMidpointError = middlePosition
      ? middlePosition.position.distanceTo(
          startPosition.position.clone().lerp(endPosition.position, 0.5),
        )
      : 0;
    const overviewMidpointError =
      middlePosition?.overviewPosition &&
      startPosition.overviewPosition &&
      endPosition.overviewPosition
        ? middlePosition.overviewPosition.distanceTo(
            startPosition.overviewPosition.clone().lerp(endPosition.overviewPosition, 0.5),
          )
        : 0;
    const midpointError = Math.max(physicalMidpointError, overviewMidpointError);

    if (depth < MAX_SUBDIVISION_DEPTH && midpointError > MIDPOINT_TOLERANCE_DISPLAY_UNITS) {
      appendInterval(startTimeMs, middleTimeMs, depth + 1);
      appendInterval(middleTimeMs, endTimeMs, depth + 1);
      return;
    }

    if (samples.length === 0) {
      samples.push({ missionDay: 0, ...startPosition });
    }
    samples.push({
      missionDay: (endTimeMs - coverage.startTimeMs) / DAY_MS,
      ...endPosition,
    });
  };

  const stepMs = isEarthOrbitingSpacecraftId(id) ? 10 * 60 * 1_000 : MAX_SAMPLE_STEP_DAYS * DAY_MS;
  const anchors = new Set([coverage.startTimeMs, coverage.endTimeMs]);
  for (let time = coverage.startTimeMs + stepMs; time < coverage.endTimeMs; time += stepMs) {
    anchors.add(time);
  }
  for (const time of getSpacecraftTrajectoryAnchorTimes(id)) {
    if (time > coverage.startTimeMs && time < coverage.endTimeMs) anchors.add(time);
  }
  const times = [...anchors].sort((a, b) => a - b);
  for (let index = 1; index < times.length; index++) {
    appendInterval(times[index - 1], times[index], 0);
  }
  return samples;
}

function buildLaunchBridgeSamples(id: SpacecraftId, coverageStartTimeMs: number) {
  if (!isMissionReplaySpacecraftId(id)) return [];
  const launch = getSpacecraftMissionLaunch(id);
  if (launch.bridgeLaunchGap === false) return [];
  const earthAtLaunch = calculatePlanetPositionById("earth", new Date(launch.timeMs));
  const firstKnownState = getSpacecraftState(id, coverageStartTimeMs);
  if (!earthAtLaunch || !firstKnownState || launch.timeMs >= coverageStartTimeMs) return [];

  const durationMs = coverageStartTimeMs - launch.timeMs;
  const durationSeconds = durationMs / 1_000;
  const intervalCount = Math.max(1, Math.ceil(durationMs / LAUNCH_BRIDGE_MAX_STEP_MS));
  const startPosition = new Vector3(...earthAtLaunch);
  const endPosition = new Vector3(...firstKnownState.positionKm);
  const endVelocity = new Vector3(...firstKnownState.velocityKmPerSecond);
  const averageVelocity = endPosition.clone().sub(startPosition).divideScalar(durationSeconds);
  // Inferring the launch velocity around the known average and arrival velocity produces a
  // constant-acceleration bridge. It joins the first JPL state without a position or tangent kink.
  const startVelocity = averageVelocity.clone().multiplyScalar(2).sub(endVelocity);

  return Array.from({ length: intervalCount + 1 }, (_, index): SpacecraftTrajectorySample => {
    const fraction = index / intervalCount;
    const positionKm = interpolateLaunchBridge(
      startPosition,
      endPosition,
      startVelocity,
      endVelocity,
      durationSeconds,
      fraction,
    );
    return {
      missionDay: (launch.timeMs + durationMs * fraction - coverageStartTimeMs) / DAY_MS,
      position: rendererPosition(positionKm.toArray()),
    };
  });
}

function interpolateLaunchBridge(
  startPosition: Vector3,
  endPosition: Vector3,
  startVelocity: Vector3,
  endVelocity: Vector3,
  durationSeconds: number,
  fraction: number,
) {
  const t2 = fraction * fraction;
  const t3 = t2 * fraction;
  const startWeight = 2 * t3 - 3 * t2 + 1;
  const startVelocityWeight = t3 - 2 * t2 + fraction;
  const endWeight = -2 * t3 + 3 * t2;
  const endVelocityWeight = t3 - t2;
  return startPosition
    .clone()
    .multiplyScalar(startWeight)
    .addScaledVector(startVelocity, startVelocityWeight * durationSeconds)
    .addScaledVector(endPosition, endWeight)
    .addScaledVector(endVelocity, endVelocityWeight * durationSeconds);
}

export function createSpacecraftTrajectoryTrailGeometry(
  samples: readonly SpacecraftTrajectorySample[],
) {
  const positions: number[] = [];
  const segmentStarts: number[] = [];
  const segmentEnds: number[] = [];
  const segmentStartsOverview: number[] = [];
  const segmentEndsOverview: number[] = [];
  const segmentStartDays: number[] = [];
  const segmentEndDays: number[] = [];
  const endpoints: number[] = [];
  const sideSigns: number[] = [];
  const fallbackSides: number[] = [];
  const tangent = new Vector3();
  const fallbackSide = new Vector3();

  const addVertex = (
    start: SpacecraftTrajectorySample,
    end: SpacecraftTrajectorySample,
    endpoint: number,
    sideSign: number,
  ) => {
    const position = endpoint === 0 ? start.position : end.position;
    positions.push(position.x, position.y, position.z);
    segmentStarts.push(start.position.x, start.position.y, start.position.z);
    segmentEnds.push(end.position.x, end.position.y, end.position.z);
    const startOverview = start.overviewPosition ?? start.position;
    const endOverview = end.overviewPosition ?? end.position;
    segmentStartsOverview.push(startOverview.x, startOverview.y, startOverview.z);
    segmentEndsOverview.push(endOverview.x, endOverview.y, endOverview.z);
    segmentStartDays.push(start.missionDay);
    segmentEndDays.push(end.missionDay);
    endpoints.push(endpoint);
    sideSigns.push(sideSign);
    fallbackSides.push(fallbackSide.x, fallbackSide.y, fallbackSide.z);
  };

  for (let index = 0; index < samples.length - 1; index += 1) {
    const start = samples[index];
    const end = samples[index + 1];
    tangent.copy(end.position).sub(start.position).normalize();
    fallbackSide
      .crossVectors(
        tangent,
        Math.abs(tangent.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0),
      )
      .normalize();
    addVertex(start, end, 0, -1);
    addVertex(start, end, 0, 1);
    addVertex(start, end, 1, -1);
    addVertex(start, end, 0, 1);
    addVertex(start, end, 1, 1);
    addVertex(start, end, 1, -1);
  }

  // WebGPU guarantees only eight vertex buffers. Keep the immutable trajectory
  // attributes in one interleaved buffer so the trail fits even minimum devices.
  const attributes = [
    ["position", positions, 3],
    ["trailSegmentStart", segmentStarts, 3],
    ["trailSegmentEnd", segmentEnds, 3],
    ["trailSegmentStartOverview", segmentStartsOverview, 3],
    ["trailSegmentEndOverview", segmentEndsOverview, 3],
    ["trailSegmentStartDay", segmentStartDays, 1],
    ["trailSegmentEndDay", segmentEndDays, 1],
    ["trailEndpoint", endpoints, 1],
    ["trailSideSign", sideSigns, 1],
    ["trailFallbackSide", fallbackSides, 3],
  ] as const;
  const stride = attributes.reduce((total, [, , size]) => total + size, 0);
  const vertexCount = positions.length / 3;
  const data = new InterleavedBuffer(new Float32Array(vertexCount * stride), stride);
  const geometry = new BufferGeometry();
  let offset = 0;
  for (const [name, values, size] of attributes) {
    for (let vertex = 0; vertex < vertexCount; vertex++) {
      for (let component = 0; component < size; component++) {
        data.array[vertex * stride + offset + component] = values[vertex * size + component];
      }
    }
    geometry.setAttribute(name, new InterleavedBufferAttribute(data, size, offset));
    offset += size;
  }
  geometry.computeBoundingSphere();
  return geometry;
}

function rendererPosition(positionKm: readonly number[]) {
  return new Vector3(positionKm[0], positionKm[2], -positionKm[1]).divideScalar(DISPLAY_UNIT_KM);
}

function rendererPositions(id: SpacecraftId, timeMs: number, positionKm: Vector3Tuple) {
  const encounter = getSpacecraftEncounterDisplayPositions(id, timeMs, positionKm);
  if (encounter) {
    const { position, overviewPosition } = encounter;
    return {
      position: rendererPosition(position.toArray()),
      overviewPosition: rendererPosition(overviewPosition.toArray()),
    };
  }
  const position = rendererPosition(positionKm);
  if (!isEarthOrbitingSpacecraftId(id)) return { position, overviewPosition: position };

  const earthPositionKm = calculatePlanetPositionById("earth", new Date(timeMs));
  if (!earthPositionKm) return { position, overviewPosition: position };

  const earthRelativePositionKm = new Vector3(...positionKm).sub(new Vector3(...earthPositionKm));
  return {
    position: rendererPosition(earthRelativePositionKm.toArray()),
    overviewPosition: rendererPosition(
      earthRelativePositionKm.multiplyScalar(VISUAL_EARTH_SPACECRAFT_ORBIT_SCALE).toArray(),
    ),
  };
}
