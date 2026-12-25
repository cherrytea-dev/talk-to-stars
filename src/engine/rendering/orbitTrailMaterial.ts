import { AdditiveBlending, DoubleSide, MeshBasicNodeMaterial } from "three/webgpu";
import { attribute, materialOpacity, positionView, smoothstep } from "three/tsl";

/** Fade only the part of a ribbon the camera is entering, on every GPU frame. */
export function createOrbitTrailMaterial(opacity: number) {
  const material = new MeshBasicNodeMaterial({
    vertexColors: true,
    transparent: true,
    opacity,
    depthTest: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  // A camera-facing ribbon otherwise becomes a full-screen additive sheet when
  // crossed, even between the throttled CPU geometry updates. Use its local
  // half-width so the rest of the orbit and its narrow tail stay visible.
  const halfWidth = attribute("trailHalfWidth", "float").max(1e-12);
  material.opacityNode = materialOpacity.mul(
    smoothstep(halfWidth.mul(4), halfWidth.mul(8), positionView.length()),
  );
  return material;
}
