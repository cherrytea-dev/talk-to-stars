import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three/webgpu";

/** Each pair of adjacent photosphere faces contributes a skirt only where one
 * faces the eye and the other faces away. Its base is the rendered mesh edge. */
export function createStellarLimbEdges(surface: BufferGeometry, height: number) {
  const vertices = surface.getAttribute("position");
  const index = surface.getIndex()!;
  const points: Vector3[] = [];
  const unique = new Map<string, number>();
  const pointIds = Array.from({ length: vertices.count }, (_, i) => {
    const p = new Vector3().fromBufferAttribute(vertices, i);
    const key = [p.x, p.y, p.z].map((v) => Math.round(v * 1e6)).join(",");
    const existing = unique.get(key);
    if (existing !== undefined) return existing;
    unique.set(key, points.length);
    return points.push(p) - 1;
  });
  const edges = new Map<number, Vector3>();
  const positions: number[] = [],
    altitudes: number[] = [],
    sideA: number[] = [],
    sideB: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const triangle = [0, 1, 2].map((j) => pointIds[index.getX(i + j)]);
    const [a, b, c] = triangle.map((id) => points[id]);
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for (let j = 0; j < 3; j++) {
      const first = triangle[j],
        second = triangle[(j + 1) % 3];
      const key = Math.min(first, second) * points.length + Math.max(first, second);
      const adjacent = edges.get(key);
      if (!adjacent) {
        edges.set(key, normal);
        continue;
      }
      edges.delete(key);
      const start = altitudes.length;
      for (const altitude of [0, height]) {
        for (const id of [first, second]) {
          positions.push(
            ...points[id]
              .clone()
              .multiplyScalar(1 + altitude)
              .toArray(),
          );
          sideA.push(...adjacent.toArray());
          sideB.push(...normal.toArray());
          altitudes.push(altitude);
        }
      }
      indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("limbAltitude", new Float32BufferAttribute(altitudes, 1));
  geometry.setAttribute("sideA", new Float32BufferAttribute(sideA, 3));
  geometry.setAttribute("sideB", new Float32BufferAttribute(sideB, 3));
  geometry.computeBoundingSphere();
  return geometry;
}
