import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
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

export const CATALOG_SATELLITE_TRAIL_FRACTION = 0.1;
const MAX_TRAIL_SEGMENTS = 64;

export interface CatalogSatelliteTrailSnapshot {
  path: readonly Vector3[];
  currentOffset: Vector3;
  orbitCentre: Vector3;
  color: Color;
  headHalfWidth: number;
}

export interface CatalogSatelliteTrailBatch {
  mesh: Mesh<BufferGeometry, MeshBasicNodeMaterial>;
  setOpacityFactor(value: number): void;
  setScreenHalfWidthPerDistance(value: number): void;
}

/**
 * Creates an immutable lightweight minor-moon trail batch. The current policy
 * normally supplies only the selected minor moon; camera-facing tapering happens
 * in the vertex shader without buffer uploads.
 */
export function createCatalogSatelliteTrailBatch(
  snapshots: readonly CatalogSatelliteTrailSnapshot[],
  opacity: number,
  brightness: number,
  screenHalfWidthPerDistance: number,
): CatalogSatelliteTrailBatch {
  const geometry = createCatalogSatelliteTrailBatchGeometry(snapshots);
  const centre = attribute("trailCentre", "vec3");
  const tangent = attribute("trailTangent", "vec3").normalize();
  const progress = attribute("trailProgress", "float");
  const baseHalfWidth = attribute("trailBaseHalfWidth", "float");
  const cameraLocal = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
  const toCamera = cameraLocal.sub(centre);
  const viewDirection = toCamera.normalize();
  const cameraFacingSide = cross(tangent, viewDirection);
  const orbitPlaneSide = attribute("trailFallbackSide", "vec3").normalize();
  const ribbonSide = cameraFacingSide
    .length()
    .greaterThan(1e-5)
    .select(cameraFacingSide.normalize(), orbitPlaneSide);
  const screenHalfWidthUniform = uniform(screenHalfWidthPerDistance);
  const opacityUniform = uniform(opacity);
  const headHalfWidth = baseHalfWidth.max(toCamera.length().mul(screenHalfWidthUniform));

  const material = new MeshBasicNodeMaterial({
    vertexColors: true,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  material.positionNode = centre.add(ribbonSide.mul(headHalfWidth).mul(progress.pow(1.35)));
  material.colorNode = attribute("color", "vec3").mul(Math.max(0, brightness));
  material.opacityNode = opacityUniform;

  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.userData.orbitTrail = true;
  mesh.userData.catalogSatelliteTrailBatch = true;
  return {
    mesh,
    setOpacityFactor(value) {
      opacityUniform.value = opacity * Math.min(1, Math.max(0, value));
    },
    setScreenHalfWidthPerDistance(value) {
      screenHalfWidthUniform.value = value;
    },
  };
}

export function createCatalogSatelliteTrailBatchGeometry(
  snapshots: readonly CatalogSatelliteTrailSnapshot[],
) {
  const positions: number[] = [];
  const centres: number[] = [];
  const tangents: number[] = [];
  const baseHalfWidths: number[] = [];
  const progressValues: number[] = [];
  const fallbackSides: number[] = [];
  const colors: number[] = [];
  const point = new Vector3();
  const previous = new Vector3();
  const next = new Vector3();
  const tangent = new Vector3();
  const worldPoint = new Vector3();
  const orbitNormal = new Vector3();
  const fallbackSide = new Vector3();

  for (const snapshot of snapshots) {
    const closedPointCount = snapshot.path.length - 1;
    if (closedPointCount < 3) continue;

    const headPathIndex = findOrbitPathIndex(snapshot.path, snapshot.currentOffset);
    const sourceTrailSegments = Math.max(
      2,
      Math.min(
        closedPointCount - 1,
        Math.round(closedPointCount * CATALOG_SATELLITE_TRAIL_FRACTION),
      ),
    );
    const trailSegments = Math.min(MAX_TRAIL_SEGMENTS, sourceTrailSegments);
    const sourceStep = sourceTrailSegments / trailSegments;

    const samplePath = (pathIndex: number, output: Vector3) => {
      const wrapped = ((pathIndex % closedPointCount) + closedPointCount) % closedPointCount;
      const index = Math.floor(wrapped);
      return output
        .copy(snapshot.path[index])
        .lerp(snapshot.path[(index + 1) % closedPointCount], wrapped - index);
    };

    const addVertex = (step: number, sideSign: number) => {
      const pathIndex = headPathIndex - sourceTrailSegments + step * sourceStep;
      samplePath(pathIndex, point);
      samplePath(pathIndex - 0.5, previous);
      samplePath(pathIndex + 0.5, next);
      tangent.copy(next).sub(previous).normalize();
      if (step === trailSegments) point.copy(snapshot.currentOffset);
      worldPoint.copy(point).add(snapshot.orbitCentre);
      const progress = step / trailSegments;
      orbitNormal.copy(point).cross(tangent).normalize();
      fallbackSide.copy(orbitNormal).cross(tangent).normalize();

      positions.push(worldPoint.x, worldPoint.y, worldPoint.z);
      centres.push(worldPoint.x, worldPoint.y, worldPoint.z);
      tangents.push(tangent.x * sideSign, tangent.y * sideSign, tangent.z * sideSign);
      baseHalfWidths.push(snapshot.headHalfWidth);
      progressValues.push(progress);
      fallbackSides.push(
        fallbackSide.x * sideSign,
        fallbackSide.y * sideSign,
        fallbackSide.z * sideSign,
      );
      colors.push(snapshot.color.r, snapshot.color.g, snapshot.color.b);
    };

    for (let step = 0; step < trailSegments; step += 1) {
      addVertex(step, -1);
      addVertex(step, 1);
      addVertex(step + 1, -1);
      addVertex(step, 1);
      addVertex(step + 1, 1);
      addVertex(step + 1, -1);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("trailCentre", new Float32BufferAttribute(centres, 3));
  geometry.setAttribute("trailTangent", new Float32BufferAttribute(tangents, 3));
  geometry.setAttribute("trailBaseHalfWidth", new Float32BufferAttribute(baseHalfWidths, 1));
  geometry.setAttribute("trailProgress", new Float32BufferAttribute(progressValues, 1));
  geometry.setAttribute("trailFallbackSide", new Float32BufferAttribute(fallbackSides, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

export function findOrbitPathIndex(path: readonly Vector3[], currentOffset: Vector3) {
  const closedPointCount = path.length - 1;
  if (closedPointCount < 1) return 0;

  let nearestPathIndex = 0;
  let nearestDistance = Number.POSITIVE_INFINITY;
  const segment = new Vector3();
  const toCurrent = new Vector3();
  const closestPoint = new Vector3();

  for (let index = 0; index < closedPointCount; index += 1) {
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
      nearestPathIndex = index + fraction;
    }
  }

  return nearestPathIndex;
}
