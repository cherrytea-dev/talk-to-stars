import {
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Vector3,
} from "three/webgpu";

import type { OrbitVisualSettings } from "../../features/atlas/atlasVisualPreferences";
import type { TrailGeometryUpdate } from "./orbitTrailGeometry";

export function createTrajectoryTailGeometry(
  path: readonly Vector3[],
  color: Color,
  settings: OrbitVisualSettings,
  headHalfWidth: number,
  cameraPosition: Vector3,
) {
  const geometry = new BufferGeometry();
  updateTrajectoryTailGeometry(geometry, path, color, settings, headHalfWidth, cameraPosition);
  return geometry;
}

export function updateTrajectoryTailGeometry(
  geometry: BufferGeometry,
  path: readonly Vector3[],
  color: Color,
  settings: OrbitVisualSettings,
  headHalfWidth: number,
  cameraPosition: Vector3,
): TrailGeometryUpdate {
  if (path.length < 2 || !settings.trailEnabled) {
    geometry.setDrawRange(0, 0);
    return { vertexCount: 0, reallocated: false, uploadedBytes: 0 };
  }

  const vertexCount = (path.length - 1) * 6;
  const positionAttribute = ensureDynamicAttribute(geometry, "position", vertexCount);
  const colorAttribute = ensureDynamicAttribute(geometry, "color", vertexCount);
  const positions = positionAttribute.attribute.array as Float32Array;
  const colors = colorAttribute.attribute.array as Float32Array;
  let vertexOffset = 0;
  const tangent = new Vector3();
  const viewDirection = new Vector3();
  const side = new Vector3();

  const leftA = new Vector3();
  const rightA = new Vector3();
  const leftB = new Vector3();
  const rightB = new Vector3();

  const edge = (index: number, sign: number, output: Vector3) => {
    const previous = path[Math.max(0, index - 1)];
    const next = path[Math.min(path.length - 1, index + 1)];
    tangent.copy(next).sub(previous).normalize();
    viewDirection.copy(cameraPosition).sub(path[index]).normalize();
    side.crossVectors(tangent, viewDirection).normalize();
    if (side.lengthSq() < 1e-8) {
      side
        .crossVectors(
          tangent,
          Math.abs(tangent.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0),
        )
        .normalize();
    }
    const progress = index / (path.length - 1);
    const tailWidth = headHalfWidth * (1 - settings.trailTaper * 0.92);
    const width = tailWidth + (headHalfWidth - tailWidth) * Math.pow(progress, 1.35);
    return output.copy(path[index]).addScaledVector(side, width * sign);
  };

  const addVertex = (vertex: Vector3, progress: number) => {
    const intensity = settings.trailBrightness * Math.pow(progress, settings.trailFade);
    const offset = vertexOffset * 3;
    positions[offset] = vertex.x;
    positions[offset + 1] = vertex.y;
    positions[offset + 2] = vertex.z;
    colors[offset] = color.r * intensity;
    colors[offset + 1] = color.g * intensity;
    colors[offset + 2] = color.b * intensity;
    vertexOffset += 1;
  };

  for (let index = 0; index < path.length - 1; index += 1) {
    const progressA = index / (path.length - 1);
    const progressB = (index + 1) / (path.length - 1);
    edge(index, -1, leftA);
    edge(index, 1, rightA);
    edge(index + 1, -1, leftB);
    edge(index + 1, 1, rightB);
    addVertex(leftA, progressA);
    addVertex(rightA, progressA);
    addVertex(leftB, progressB);
    addVertex(rightA, progressA);
    addVertex(rightB, progressB);
    addVertex(leftB, progressB);
  }

  markAttributeUpdated(positionAttribute.attribute, vertexCount);
  markAttributeUpdated(colorAttribute.attribute, vertexCount);
  geometry.setDrawRange(0, vertexCount);
  geometry.computeBoundingSphere();
  return {
    vertexCount,
    reallocated: positionAttribute.reallocated || colorAttribute.reallocated,
    uploadedBytes: vertexCount * 3 * Float32Array.BYTES_PER_ELEMENT * 2,
  };
}

function ensureDynamicAttribute(geometry: BufferGeometry, name: string, vertexCount: number) {
  const current = geometry.getAttribute(name);
  if (current instanceof Float32BufferAttribute && current.count >= vertexCount) {
    return { attribute: current, reallocated: false };
  }

  const attribute = new Float32BufferAttribute(new Float32Array(vertexCount * 3), 3);
  attribute.setUsage(DynamicDrawUsage);
  geometry.setAttribute(name, attribute);
  return { attribute, reallocated: true };
}

function markAttributeUpdated(attribute: Float32BufferAttribute, vertexCount: number) {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, vertexCount * 3);
  attribute.needsUpdate = true;
}
