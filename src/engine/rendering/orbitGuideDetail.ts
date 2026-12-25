import {
  BufferGeometry,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  type Vector3,
} from "three/webgpu";

const MIN_SEGMENTS = 32;
const MAX_SAGITTA_PIXELS = 0.5;

/** Time-sampled comet arcs are not circles; keep their full resolution at all distances. */
export function getCometOrbitGuideDrawRange(segments: number) {
  return { start: 2 * (segments - MIN_SEGMENTS), count: 2 * segments };
}

/** Reuse the same samples at every tier so changing detail never moves the orbital model. */
export function createOrbitGuideGeometry(path: readonly Vector3[]) {
  const maxSegments = path.length - 1;
  const positions = new Float32BufferAttribute(
    path.flatMap(({ x, y, z }) => [x, y, z]),
    3,
  );
  const indices: number[] = [];
  for (let count = MIN_SEGMENTS; count <= maxSegments; count *= 2) {
    const stride = maxSegments / count;
    for (let index = 0; index < maxSegments; index += stride) {
      indices.push(index, index + stride);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", positions);
  geometry.setIndex(new Uint16BufferAttribute(indices, 1));
  geometry.setDrawRange(2 * (maxSegments - MIN_SEGMENTS), 2 * maxSegments);
  return geometry;
}

/**
 * Estimate chord error from the greatest orbit radius and the shortest possible
 * camera distance to its bounding sphere. Use the finest tier inside that sphere.
 */
export function getOrbitGuideDrawRange(
  maxSegments: number,
  radius: number,
  distanceToCentre: number,
  focalLengthPixels: number,
) {
  const nearest = distanceToCentre - radius;
  const radiusPixels = nearest > 0 ? (focalLengthPixels * radius) / nearest : Infinity;
  let count = MIN_SEGMENTS;
  while (
    count < maxSegments &&
    radiusPixels * (1 - Math.cos(Math.PI / count)) > MAX_SAGITTA_PIXELS
  ) {
    count *= 2;
  }
  return { start: 2 * (count - MIN_SEGMENTS), count: 2 * count };
}
