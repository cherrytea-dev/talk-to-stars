import { Vector3, type NodeMaterial } from "three/webgpu";
import { context, highpModelNormalViewMatrix, highpModelViewMatrix } from "three/tsl";

/** Compose model and view in CPU double precision, before uploading local floats.
 * Opt in ordinary meshes and lines only: a renderer-wide switch breaks instanced/skinned meshes.
 */
export function applyLocalObjectPrecision<T extends NodeMaterial>(material: T): T {
  material.contextNode = context({
    ...(material.contextNode?.value as Record<string, unknown> | undefined),
    modelViewMatrix: highpModelViewMatrix,
    modelNormalViewMatrix: highpModelNormalViewMatrix,
  });
  return material;
}

/** Keep the small camera offset separate from its possibly kiloparsec-sized origin. */
export function cameraRelativePosition(
  worldPosition: Vector3,
  origin: Vector3,
  cameraLocal: Vector3,
  result = new Vector3(),
) {
  return result.copy(worldPosition).sub(origin).sub(cameraLocal);
}

/** Floating-origin refinement shared by close stars, planets and minor bodies.
 * Anchor to the object's exact catalogue position, never to origin + camera:
 * the latter would round away the very offset we are trying to preserve.
 * Moving targets may drift 32 radii before another rebase; no per-frame resets.
 */
export function getLocalObjectOrigin(
  worldPosition: Vector3,
  radius: number,
  origin: Vector3,
  cameraLocal: Vector3,
): Vector3 | undefined {
  if (!Number.isFinite(radius) || radius <= 0) return undefined;
  const targetLocal = worldPosition.clone().sub(origin);
  const encounterDistance = Math.min(radius * 4096, 250);
  if (targetLocal.distanceTo(cameraLocal) > encounterDistance) return undefined;
  if (targetLocal.length() <= radius * 32) return undefined;
  return worldPosition.clone();
}
