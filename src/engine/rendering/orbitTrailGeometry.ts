import {
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Vector3,
} from "three/webgpu";

import type { OrbitVisualSettings } from "../../features/atlas/atlasVisualPreferences";

export function createOrbitTrailGeometry(
  path: readonly Vector3[],
  currentOffset: Vector3,
  color: Color,
  settings: OrbitVisualSettings,
  headHalfWidth?: number,
  cameraPosition?: Vector3,
) {
  const geometry = new BufferGeometry();
  updateOrbitTrailGeometry(
    geometry,
    path,
    currentOffset,
    color,
    settings,
    headHalfWidth,
    cameraPosition,
  );
  return geometry;
}

export interface TrailGeometryUpdate {
  vertexCount: number;
  reallocated: boolean;
  uploadedBytes: number;
}

export function updateOrbitTrailGeometry(
  geometry: BufferGeometry,
  path: readonly Vector3[],
  currentOffset: Vector3,
  color: Color,
  settings: OrbitVisualSettings,
  headHalfWidth?: number,
  cameraPosition?: Vector3,
): TrailGeometryUpdate {
  if (path.length < 4 || !settings.trailEnabled) {
    geometry.setDrawRange(0, 0);
    return { vertexCount: 0, reallocated: false, uploadedBytes: 0 };
  }

  let headPathIndex = 0;
  let nearestDistance = Number.POSITIVE_INFINITY;
  const closestPoint = new Vector3();
  const segment = new Vector3();
  const toCurrent = new Vector3();
  for (let index = 0; index < path.length - 1; index += 1) {
    segment.copy(path[index + 1]).sub(path[index]);
    const segmentLengthSquared = segment.lengthSq();
    const fraction =
      segmentLengthSquared > 1e-12
        ? Math.min(
            1,
            Math.max(
              0,
              toCurrent.copy(currentOffset).sub(path[index]).dot(segment) / segmentLengthSquared,
            ),
          )
        : 0;
    closestPoint.copy(path[index]).addScaledVector(segment, fraction);
    const distance = closestPoint.distanceToSquared(currentOffset);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      headPathIndex = index + fraction;
    }
  }

  const closedPointCount = path.length - 1;
  const sourceTrailSegments = Math.max(
    2,
    Math.min(
      closedPointCount - 1,
      Math.round(closedPointCount * settings.trailLengthPercent * 0.01),
    ),
  );
  const trailSegments = Math.min(256, sourceTrailSegments);
  if (headHalfWidth === undefined) {
    let radiusSum = 0;
    for (let index = 0; index < closedPointCount; index += 1) radiusSum += path[index].length();
    headHalfWidth = (radiusSum / closedPointCount) * 0.003;
  }
  // Width is measured from the centreline to one edge. Callers pass 20% of
  // the body's visual radius, which produces a total head width equal to 20%
  // of its visual diameter.
  const headWidth = Math.max(headHalfWidth, 0.00002);
  const vertexCount = trailSegments * 6;
  const positionAttribute = ensureDynamicAttribute(geometry, "position", vertexCount);
  const colorAttribute = ensureDynamicAttribute(geometry, "color", vertexCount);
  const widthAttribute = ensureDynamicAttribute(geometry, "trailHalfWidth", vertexCount, 1);
  const positions = positionAttribute.attribute.array as Float32Array;
  const colors = colorAttribute.attribute.array as Float32Array;
  const widths = widthAttribute.attribute.array as Float32Array;
  let vertexOffset = 0;
  const point = new Vector3();
  const previous = new Vector3();
  const next = new Vector3();
  const tangent = new Vector3();
  const planeNormal = new Vector3();
  const viewDirection = new Vector3();
  const side = new Vector3();

  const samplePath = (pathIndex: number, output: Vector3) => {
    const wrapped = ((pathIndex % closedPointCount) + closedPointCount) % closedPointCount;
    const index = Math.floor(wrapped);
    const fraction = wrapped - index;
    return output.copy(path[index]).lerp(path[(index + 1) % closedPointCount], fraction);
  };

  const leftA = new Vector3();
  const rightA = new Vector3();
  const leftB = new Vector3();
  const rightB = new Vector3();

  const tailWidth = headWidth * (1 - settings.trailTaper * 0.92);
  const crossSection = (step: number, left: Vector3, right: Vector3) => {
    const sourceStep = sourceTrailSegments / trailSegments;
    const pathIndex = headPathIndex - sourceTrailSegments + step * sourceStep;
    samplePath(pathIndex, point);
    samplePath(pathIndex - 0.5, previous);
    samplePath(pathIndex + 0.5, next);
    tangent.copy(next).sub(previous).normalize();
    // The propagated body can sit between the straight guide segments, most
    // noticeably near perihelion on highly eccentric orbits such as Sedna's.
    // Keep the ribbon's final cross-section attached to the actual body while
    // still using the guide projection to choose and orient the trail.
    if (step === trailSegments) point.copy(currentOffset);
    if (cameraPosition) {
      viewDirection.copy(cameraPosition).sub(point).normalize();
      side.crossVectors(tangent, viewDirection).normalize();
    }
    if (!cameraPosition || side.lengthSq() < 1e-8) {
      planeNormal.copy(point).cross(tangent).normalize();
      if (planeNormal.lengthSq() < 1e-8) planeNormal.set(0, 1, 0);
      side.copy(planeNormal).cross(tangent).normalize();
    }
    const progress = step / trailSegments;
    const width = tailWidth + (headWidth - tailWidth) * Math.pow(progress, 1.35);
    left.copy(point).addScaledVector(side, -width);
    right.copy(point).addScaledVector(side, width);
    return width;
  };

  const addVertex = (vertex: Vector3, width: number, intensity: number) => {
    const offset = vertexOffset * 3;
    positions[offset] = vertex.x;
    positions[offset + 1] = vertex.y;
    positions[offset + 2] = vertex.z;
    colors[offset] = color.r * intensity;
    colors[offset + 1] = color.g * intensity;
    colors[offset + 2] = color.b * intensity;
    widths[vertexOffset] = width;
    vertexOffset += 1;
  };

  // Adjacent triangles share the same camera-facing cross section.
  let widthA = crossSection(0, leftA, rightA);
  let intensityA = settings.trailBrightness * Math.pow(0, settings.trailFade);
  for (let step = 1; step <= trailSegments; step += 1) {
    const widthB = crossSection(step, leftB, rightB);
    const intensityB = settings.trailBrightness * Math.pow(step / trailSegments, settings.trailFade);
    addVertex(leftA, widthA, intensityA);
    addVertex(rightA, widthA, intensityA);
    addVertex(leftB, widthB, intensityB);
    addVertex(rightA, widthA, intensityA);
    addVertex(rightB, widthB, intensityB);
    addVertex(leftB, widthB, intensityB);
    leftA.copy(leftB);
    rightA.copy(rightB);
    widthA = widthB;
    intensityA = intensityB;
  }

  markAttributeUpdated(positionAttribute.attribute, vertexCount);
  markAttributeUpdated(colorAttribute.attribute, vertexCount);
  markAttributeUpdated(widthAttribute.attribute, vertexCount);
  geometry.setDrawRange(0, vertexCount);
  geometry.computeBoundingSphere();
  return {
    vertexCount,
    reallocated:
      positionAttribute.reallocated || colorAttribute.reallocated || widthAttribute.reallocated,
    uploadedBytes: vertexCount * 7 * Float32Array.BYTES_PER_ELEMENT,
  };
}

function ensureDynamicAttribute(
  geometry: BufferGeometry,
  name: string,
  vertexCount: number,
  itemSize = 3,
) {
  const current = geometry.getAttribute(name);
  if (current instanceof Float32BufferAttribute && current.count >= vertexCount) {
    return { attribute: current, reallocated: false };
  }

  const attribute = new Float32BufferAttribute(new Float32Array(vertexCount * itemSize), itemSize);
  attribute.setUsage(DynamicDrawUsage);
  geometry.setAttribute(name, attribute);
  return { attribute, reallocated: true };
}

function markAttributeUpdated(attribute: Float32BufferAttribute, vertexCount: number) {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, vertexCount * attribute.itemSize);
  attribute.needsUpdate = true;
}
