import { SphereGeometry } from "three/webgpu";

/** An illustrative small-body silhouette, not a reconstruction of any comet. */
export function createGenericCometNucleusGeometry() {
  const geometry = new SphereGeometry(1, 64, 48);
  const positions = geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const relief =
      1 +
      0.13 * Math.sin(3.2 * x + 1.7 * y - 0.8) * Math.cos(3.6 * z - 1.1 * y) +
      0.075 * Math.sin(6.7 * y + 3.1 * z) * Math.cos(5.1 * x - 1.3) +
      0.035 * Math.sin(12 * x - 5 * z) * Math.sin(10 * y + 4 * z);
    positions.setXYZ(i, x * relief, y * relief * 0.72, z * relief * 0.82);
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
