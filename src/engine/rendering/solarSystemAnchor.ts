import type { Mesh, PerspectiveCamera, Sprite, Vector3 } from "three";

import { worldSizeForScreenPixels } from "../../features/stellar/stellarLod";

/** Keep the collapsed Sun and its existing pick target at the same physical position. */
export function syncSolarSystemAnchor({
  marker,
  halo,
  pickProxy,
  camera,
  originOffset,
  viewportHeight,
  localSunActive,
}: {
  marker: Sprite;
  halo: Sprite;
  pickProxy?: Mesh;
  camera: PerspectiveCamera;
  originOffset: Vector3;
  viewportHeight: number;
  localSunActive: boolean;
}) {
  // The Sun stays at heliocentric zero even while its detailed runtime is dormant.
  marker.position.copy(originOffset).negate();
  halo.position.copy(marker.position);
  const distance = Math.max(camera.position.distanceTo(marker.position), camera.near);
  for (const anchor of [marker, halo]) {
    const size = worldSizeForScreenPixels(
      distance,
      camera.fov,
      Math.max(viewportHeight, 1),
      Number(anchor.userData.pixelSize ?? 1),
    );
    anchor.scale.set(size, size, 1);
  }

  // Inside the Solar System the resolved Sun owns this proxy instead.
  if (!pickProxy || localSunActive) return;
  pickProxy.position.copy(marker.position);
  pickProxy.scale.setScalar(
    Math.max(
      marker.scale.x * 0.5,
      worldSizeForScreenPixels(distance, camera.fov, Math.max(viewportHeight, 1), 5),
    ),
  );
  pickProxy.visible = marker.visible;
}
