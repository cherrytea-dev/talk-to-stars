import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three/webgpu";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { MissionReplaySpacecraftId } from "../../features/solar/spacecraftEphemeris";
import { SPACECRAFT_MODEL_PROFILES } from "../../features/solar/spacecraftVisualCatalog";
import { getEarthPointingOrientation } from "./spacecraftOrientation";

// Texture-free intermediate silhouettes, not engineering reconstructions. The
// bundled NASA GLBs remain the close-up representation. Build in a +Y dish frame,
// then align with each GLB so both representations use the same pointing policy.
export function createSpacecraftSilhouette(id: MissionReplaySpacecraftId) {
  const voyager = id.startsWith("voyager");
  const pioneer = id.startsWith("pioneer");
  const parts: BufferGeometry[] = [];
  const materials = [
    new MeshStandardMaterial({
      color: "#d8dce0",
      roughness: 0.65,
      metalness: 0.25,
      side: DoubleSide,
      emissive: "#d8dce0",
      emissiveIntensity: 0.12,
    }),
    new MeshStandardMaterial({
      color: "#bc964d",
      roughness: 0.7,
      metalness: 0.3,
      emissive: "#bc964d",
      emissiveIntensity: 0.12,
    }),
    new MeshStandardMaterial({
      color: "#48525d",
      roughness: 0.8,
      metalness: 0.15,
      emissive: "#48525d",
      emissiveIntensity: 0.12,
    }),
  ];
  const materialIndices: number[] = [];
  const add = (geometry: BufferGeometry, material: number, x = 0, y = 0, z = 0) => {
    geometry.translate(x, y, z);
    parts.push(geometry);
    materialIndices.push(material);
  };
  const rod = (from: Vector3, to: Vector3, radius = 0.018, material = 2) => {
    const direction = to.clone().sub(from);
    const geometry = new CylinderGeometry(radius, radius, direction.length(), 6);
    geometry.applyQuaternion(
      getEarthPointingOrientation({
        modelAntennaAxis: [0, 1, 0],
        modelReferenceAxis: [0, 0, 1],
        earthDirection: direction,
        celestialNorth: new Vector3(0, 0, 1),
      }),
    );
    const midpoint = from.clone().add(to).multiplyScalar(0.5);
    add(geometry, material, midpoint.x, midpoint.y, midpoint.z);
  };

  const dishRadius = voyager ? 0.63 : pioneer ? 0.7 : 0.58;
  const dishProfile = Array.from({ length: 7 }, (_, index) => {
    const radius = (dishRadius * index) / 6;
    return new Vector2(radius, 0.08 + 0.42 * radius * radius);
  });
  add(new LatheGeometry(dishProfile, 24), 0);
  const rimHeight = dishProfile.at(-1)!.y;
  const rim = new TorusGeometry(dishRadius, 0.015, 4, 24);
  rim.rotateX(Math.PI / 2);
  add(rim, 0, 0, rimHeight);
  for (let index = 0; index < 3; index++) {
    const angle = (index * Math.PI * 2) / 3;
    rod(
      new Vector3(Math.cos(angle) * dishRadius, rimHeight, Math.sin(angle) * dishRadius),
      new Vector3(0, 0.64, 0),
      0.012,
      0,
    );
  }
  add(new CylinderGeometry(0.045, 0.045, 0.13, 8), 2, 0, 0.63);

  if (voyager || pioneer) {
    add(new CylinderGeometry(0.28, 0.28, 0.34, voyager ? 10 : 6), 1, 0, -0.17);
    // Offset generator booms keep the two mission families distinguishable.
    for (const side of pioneer ? [-1, 1] : [-1]) {
      const generator = new Vector3(side * (pioneer ? 0.9 : 1.05), -0.3, -0.32);
      rod(new Vector3(0, -0.24, 0), generator, 0.025);
      const housing = new CylinderGeometry(0.085, 0.085, pioneer ? 0.26 : 0.46, 8);
      housing.rotateZ(Math.PI / 2);
      add(housing, 2, generator.x, generator.y, generator.z);
    }
    const instrumentTip = new Vector3(voyager ? 0.98 : 0, -0.21, voyager ? 0.22 : 1.1);
    rod(new Vector3(0, -0.2, 0), instrumentTip);
    add(new BoxGeometry(0.18, 0.16, 0.2), 2, instrumentTip.x, instrumentTip.y, instrumentTip.z);
    if (voyager) {
      rod(new Vector3(0, -0.3, 0), new Vector3(0.25, -0.42, -1.05), 0.012);
    }
  } else {
    // New Horizons: compact triangular bus and one side-mounted RTG.
    add(new CylinderGeometry(0.48, 0.48, 0.3, 3), 1, 0, -0.14);
    rod(new Vector3(0.25, -0.15, 0), new Vector3(0.76, -0.15, 0), 0.035);
    const generator = new CylinderGeometry(0.12, 0.12, 0.46, 10);
    generator.rotateZ(Math.PI / 2);
    add(generator, 2, 0.76, -0.15);
    add(new BoxGeometry(0.13, 0.16, 0.22), 2, -0.31, 0.04, 0.28);
  }

  // Batch by material: three draw calls per probe, regardless of boom count.
  const batches = materials.map((_, material) =>
    mergeGeometries(parts.filter((_, index) => materialIndices[index] === material))!,
  );
  const geometry = mergeGeometries(batches, true)!;
  parts.forEach((part) => part.dispose());
  batches.forEach((batch) => batch.dispose());
  const profile = SPACECRAFT_MODEL_PROFILES[id];
  geometry.applyQuaternion(
    getEarthPointingOrientation({
      modelAntennaAxis: [0, 1, 0],
      modelReferenceAxis: [0, 0, 1],
      earthDirection: new Vector3(...profile.modelAntennaAxis),
      celestialNorth: new Vector3(...profile.modelReferenceAxis),
    }),
  );
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox!;
  const centre = bounds.getCenter(new Vector3());
  const size = bounds.getSize(new Vector3());
  geometry.translate(-centre.x, -centre.y, -centre.z);
  const scale = 2 / Math.max(size.x, size.y, size.z);
  geometry.scale(scale, scale, scale);
  geometry.computeBoundingSphere();
  const mesh = new Mesh(geometry, materials);
  mesh.userData.representation = "Simplified dish-and-boom spacecraft silhouette";
  return mesh;
}
