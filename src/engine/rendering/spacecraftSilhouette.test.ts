import { Box3, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { MISSION_REPLAY_SPACECRAFT_IDS } from "../../features/solar/spacecraftEphemeris";
import { SPACECRAFT_MODEL_PROFILES } from "../../features/solar/spacecraftVisualCatalog";
import { createSpacecraftSilhouette } from "./spacecraftSilhouette";

describe("spacecraft intermediate silhouettes", () => {
  it.each(MISSION_REPLAY_SPACECRAFT_IDS)(
    "%s has a lightweight curved dish, bus and booms without external assets",
    (id) => {
      const mesh = createSpacecraftSilhouette(id);
      const { geometry, material: materials } = mesh;
      const positions = geometry.getAttribute("position");
      const bounds = new Box3().setFromObject(mesh);
      const size = bounds.getSize(new Vector3());
      expect(Math.max(size.x, size.y, size.z)).toBeCloseTo(2);
      expect(bounds.getCenter(new Vector3()).length()).toBeLessThan(1e-6);
      expect(geometry.index!.count / 3).toBeLessThan(4_000);
      expect(geometry.groups).toHaveLength(3);
      expect(geometry.groups.map((group) => group.materialIndex)).toEqual(
        expect.arrayContaining([0, 1, 2]),
      );
      for (const material of materials) expect(material.map).toBeNull();

      // The first vertices form the concave dish. Its centre-to-rim depth must point
      // along the catalog antenna axis, including Pioneer's negative Z axis.
      const antenna = new Vector3(...SPACECRAFT_MODEL_PROFILES[id].modelAntennaAxis);
      const centre = new Vector3().fromBufferAttribute(positions, 0);
      const rim = new Vector3().fromBufferAttribute(positions, 6);
      const depth = rim.clone().sub(centre).dot(antenna);
      expect(depth).toBeGreaterThan(0.05);
      expect(depth).toBeLessThan(0.3);
      expect(rim.clone().sub(centre).addScaledVector(antenna, -depth).length()).toBeGreaterThan(
        0.4,
      );
      geometry.dispose();
      materials.forEach((material) => material.dispose());
    },
  );

  it("keeps paired probes consistent while distinguishing mission families", () => {
    const meshes = MISSION_REPLAY_SPACECRAFT_IDS.map(createSpacecraftSilhouette);
    const arrays = meshes.map((mesh) => Array.from(mesh.geometry.getAttribute("position").array));
    expect(arrays[0]).toEqual(arrays[1]);
    expect(arrays[2]).toEqual(arrays[3]);
    expect(arrays[0]).not.toEqual(arrays[2]);
    expect(arrays[2]).not.toEqual(arrays[4]);
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      mesh.material.forEach((material) => material.dispose());
    }
  });
});
