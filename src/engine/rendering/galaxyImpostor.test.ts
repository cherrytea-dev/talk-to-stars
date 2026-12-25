import { CLUSTER_SCALE_GALAXIES_BY_ID } from "../../features/extragalactic/clusterScaleCatalog";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Matrix4, Quaternion, Vector3 } from "three/webgpu";

import { LOCAL_VOLUME_GALAXIES } from "../../features/extragalactic/localVolumeRuntimeCatalog";
import { LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID } from "../../features/extragalactic/localGroupRuntimeGalaxyCatalog";
import {
  getGalaxyImpostorScale,
  getGalaxyReconstructionBlend,
  getGalaxyReconstructionProfile,
} from "../../features/extragalactic/galaxyReconstruction";
import { generateProceduralGalaxy } from "../../features/extragalactic/proceduralGalaxyModel";
import { createGalaxyReconstructionVisual } from "./galaxyReconstructionVisual";

import { GalaxyFarLayer } from "./galaxyFarLayer";

const maffei2 = LOCAL_VOLUME_GALAXIES.find((object) => object.name === "Maffei2")!;
const objects = [
  CLUSTER_SCALE_GALAXIES_BY_ID.get("vcc-1316")!,
  CLUSTER_SCALE_GALAXIES_BY_ID.get("fcc-121")!,
  maffei2,
  LOCAL_VOLUME_GALAXIES.find((object) => object.id === "m81-pilot")!,
  LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID.get("mcconnachie-andromeda-i")!,
];

afterEach(() => vi.unstubAllGlobals());

describe("distant integrated galaxy light", () => {
  it.each(objects)(
    "keeps $name in the exact resolved host frame from every viewpoint",
    (object) => {
      // The near particle texture needs a DOM canvas; optical media do not.
      vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
      const profile = getGalaxyReconstructionProfile(object)!;
      const distant = new GalaxyFarLayer(2);
      const near = createGalaxyReconstructionVisual(object, profile);
      const position = new Vector3(10, 20, 30);
      distant.beginFrame();
      distant.add(profile, position, near.root.quaternion, 12, 0.5);
      distant.endFrame();
      const matrix = new Matrix4();
      distant.root.getMatrixAt(0, matrix);
      const actualPosition = new Vector3(),
        rotation = new Quaternion(),
        scale = new Vector3();
      matrix.decompose(actualPosition, rotation, scale);
      expect(actualPosition.toArray()).toEqual(position.toArray());
      expect(Math.abs(rotation.dot(near.root.quaternion))).toBeCloseTo(1, 6);
      expect(scale.x).toBeCloseTo(12, 6);
      expect(scale.z).toBeGreaterThan(0);
      expect(distant.root.isInstancedMesh).toBe(true);
      expect(distant.hostCount).toBe(1);
      expect(distant.root.material.premultipliedAlpha).toBe(true);
      expect(
        Object.values(distant.root.material).filter(
          (value) => value && typeof value === "object" && "isTexture" in value,
        ),
      ).toHaveLength(0);
      const material = distant.root.material;
      const geometry = distant.root.geometry;
      distant.beginFrame();
      distant.add(profile, position, near.root.quaternion, 3, 0.5);
      distant.add(profile, position, near.root.quaternion, 6, 0.5);
      distant.endFrame();
      expect(distant.hostCount).toBe(2);
      expect(distant.root.count).toBeLessThanOrEqual(4);
      expect(distant.root.material).toBe(material);
      expect(distant.root.geometry).toBe(geometry);
      distant.beginFrame();
      distant.endFrame();
      expect(distant.root.visible).toBe(false);
      expect(distant.root.count).toBe(0);
      const disposed = vi.fn();
      geometry.addEventListener("dispose", disposed);
      material.addEventListener("dispose", disposed);
      distant.dispose();
      expect(disposed).toHaveBeenCalledTimes(2);
      near.dispose();
      expect(disposed).toHaveBeenCalledTimes(2);
    },
  );

  it("uses luminous central density and transparent boundaries instead of a bright rim", () => {
    const profile = getGalaxyReconstructionProfile(maffei2)!;
    const { samples, medium } = generateProceduralGalaxy(profile, {
      sampleCount: 8192,
      resolution: 24,
    });
    const full = generateProceduralGalaxy(profile);
    expect(samples.positions).toEqual(full.samples.positions.subarray(0, samples.positions.length));
    expect(medium.emissive.byteLength + medium.occlusive.byteLength).toBe(72 * 1024);
    const lightAt = (x: number, y: number) => {
      let light = 0;
      for (let z = 0; z < medium.depth; z++)
        light += medium.emissive[((z * medium.height + y) * medium.width + x) * 4 + 3];
      return light;
    };
    expect(lightAt(12, 12)).toBeGreaterThan(lightAt(2, 12) * 2);
    for (let x = 0; x < medium.width; x++) {
      expect(lightAt(x, 0)).toBe(0);
      expect(lightAt(x, medium.height - 1)).toBe(0);
    }
    expect(profile.orientationBasis).toBe("assumed-position-angle");
  });

  it("converges to the physical envelope before the near model starts blending", () => {
    expect(getGalaxyImpostorScale(0)).toBe(3.2);
    expect(getGalaxyImpostorScale(4)).toBe(3);
    for (const px of [12, 18, 44, 70, 1000]) expect(getGalaxyImpostorScale(px)).toBe(1);
    expect(getGalaxyReconstructionBlend(12, true)).toBe(0);
    expect(getGalaxyReconstructionBlend(44, true)).toBe(0.5);
  });
});
