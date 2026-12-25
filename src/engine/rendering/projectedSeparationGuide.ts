import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  LineDashedNodeMaterial,
  LineSegments,
  PerspectiveCamera,
  Vector3,
} from "three/webgpu";

import { applyLocalObjectPrecision } from "./localObjectPrecision";

/** A separation constraint is an open connection, never a sampled physical orbit. */
export function createProjectedSeparationGuide(color: Color) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
  const guide = new LineSegments(
    geometry,
    applyLocalObjectPrecision(
      new LineDashedNodeMaterial({ color, transparent: true, opacity: 0.42, depthWrite: false }),
    ),
  );
  guide.userData.guideKind = "projected-separation";
  guide.visible = false;
  return guide;
}

/**
 * Consume the evaluated display positions, including custom sky-frame providers
 * and Visual layouts. Never reconstruct a second angle or apply scaling twice.
 */
export function updateProjectedSeparationGuide(
  guide: LineSegments,
  centre: Vector3,
  companion: Vector3,
  origin: Vector3,
  camera: PerspectiveCamera,
  viewportWidth: number,
  viewportHeight: number,
) {
  guide.position.copy(centre).sub(origin);
  guide.scale.setScalar(1);
  const delta = companion.clone().sub(centre);
  const positions = guide.geometry.getAttribute("position");
  positions.setXYZ(0, 0, 0, 0);
  positions.setXYZ(1, delta.x, delta.y, delta.z);
  positions.needsUpdate = true;
  guide.geometry.computeBoundingSphere();
  guide.computeLineDistances();
  if (guide.material instanceof LineDashedNodeMaterial) {
    guide.material.dashSize = delta.length() / 80;
    guide.material.gapSize = guide.material.dashSize * 0.6;
  }

  // In a close view of either member, an off-screen endpoint looks like an
  // unexplained ray. The overview connection is useful only with both ends visible.
  const from = centre.clone().sub(origin).project(camera);
  const to = companion.clone().sub(origin).project(camera);
  const inView = (point: Vector3) =>
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    Number.isFinite(point.z) &&
    point.z >= -1 &&
    point.z <= 1 &&
    Math.abs(point.x) < 1 &&
    Math.abs(point.y) < 1;
  const pixels = Math.hypot(
    ((to.x - from.x) * viewportWidth) / 2,
    ((to.y - from.y) * viewportHeight) / 2,
  );
  guide.userData.separationScreenPixels = pixels;
  return inView(from) && inView(to) && pixels >= 24;
}
