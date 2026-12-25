import {
  AdditiveBlending,
  Color,
  Data3DTexture,
  FrontSide,
  LinearFilter,
  Quaternion,
  Texture,
  Vector3,
  Matrix4,
  NormalBlending,
} from "three/webgpu";
import { describe, expect, it, vi } from "vitest";

import { createGalaxyAtlasBillboards, createGalaxyParticleLayer } from "./galaxyParticleLayer";
import { createGalaxyVolume, createGalaxyVolumeTexture } from "./galaxyVolume";
import { getGalaxyApproachLod, getGalaxyIntegratedLightOpacity } from "./galaxyApproachLod";
import { getGaiaSkyApproachLod } from "./gaiaSkyApproachLod";
import { createGalaxyReconstructionVisual } from "./galaxyReconstructionVisual";
import { getGalaxyReconstructionProfile } from "../../features/extragalactic/galaxyReconstruction";
import { LOCAL_GROUP_OBJECTS_BY_ID } from "../../features/cosmos/localGroupCatalog";

const samples = {
  positions: new Float32Array([1, 2, 3]),
  colors: new Float32Array([0.4, 0.6, 0.8]),
  sizes: new Float32Array([0.1]),
  visibility: new Float32Array([0.5]),
  intensity: 2,
};

describe("shared imported/procedural galaxy rendering", () => {
  it("also removes integrated fallback light inside a host while detail is loading", () => {
    for (const distance of [0, 0.1, 0.3, 0.45])
      expect(getGalaxyIntegratedLightOpacity(distance)).toBe(0);
    expect(getGalaxyIntegratedLightOpacity(0.525)).toBeCloseTo(0.5);
    for (const distance of [0.6, 1, 10]) expect(getGalaxyIntegratedLightOpacity(distance)).toBe(1);
  });
  it("reveals M31 near structure inside the disc, preserves provenance and releases every layer", () => {
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
    try {
      const object = LOCAL_GROUP_OBJECTS_BY_ID.get("andromeda-galaxy")!;
      const profile = getGalaxyReconstructionProfile(object)!;
      const data = {
        sampleCount: 1,
        channels: [
          { positions: new Float32Array([0.2, 0, 0]), colors: new Float32Array([1, 0.8, 0.6]) },
        ],
        medium: {
          width: 8,
          height: 8,
          depth: 8,
          depthRatio: 0.4,
          emissive: new Uint8Array(8 ** 3 * 4),
          occlusive: new Uint8Array(8 ** 3 * 4),
        },
      };
      const visual = createGalaxyReconstructionVisual(object, profile, data);
      const volume = visual.root.children[0] as import("three/webgpu").Mesh;
      expect((volume.material as import("three/webgpu").Material).blending).toBe(NormalBlending);
      const near = visual.root.getObjectByName("galaxy-near-stellar-light")!;
      const material = (
        near as import("three/webgpu").Mesh<
          import("three/webgpu").PlaneGeometry,
          import("three/webgpu").MeshBasicNodeMaterial
        >
      ).material;
      visual.updateAppearance(1, 2, 100);
      expect(near.visible).toBe(false);
      visual.updateAppearance(1, 0.65, 800);
      expect(near.visible).toBe(false);
      expect(volume.visible).toBe(true);
      visual.updateAppearance(1, 0.35, 1200);
      expect(material.opacity).toBeGreaterThan(0);
      expect(material.opacity).toBeLessThan(0.4);
      visual.updateAppearance(1, 0.1, 1000);
      expect(volume.visible).toBe(false);
      expect(near.visible).toBe(true);
      expect(material.opacity).toBeCloseTo(0.72);
      const provenance = new Color("#f09b21");
      visual.updateAppearance(0.5, 0.1, 1000, provenance);
      expect(material.opacity).toBeCloseTo(0.36);
      expect(material.color).toEqual(provenance);
      visual.updateAppearance(0, 0.1, 1000);
      expect(near.visible).toBe(false);
      expect(material.color).toEqual(new Color("#ffffff"));
      const disposed = vi.fn();
      material.addEventListener("dispose", disposed);
      visual.dispose();
      expect(disposed).toHaveBeenCalledOnce();
      const ordinary = createGalaxyReconstructionVisual(
        object,
        { ...profile, detailLevel: undefined },
        data,
      );
      ordinary.updateAppearance(1, 0.1, 1000);
      expect(ordinary.root.getObjectByName("galaxy-integrated-light")!.visible).toBe(false);
      expect(ordinary.root.getObjectByName("galaxy-near-stellar-light")!.visible).toBe(true);
      ordinary.updateAppearance(1, 1, 300);
      expect(ordinary.root.getObjectByName("galaxy-integrated-light")!.visible).toBe(true);
      expect(ordinary.root.getObjectByName("galaxy-near-stellar-light")!.visible).toBe(false);
      ordinary.dispose();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("preserves the established Gaia Sky box, blend and depth defaults", () => {
    const volume = createGalaxyVolume(new Data3DTexture(), new Data3DTexture(), {
      diameter: 1.6,
      depthRatio: 0.1,
      steps: 110,
      emissionGain: 160,
      dustGlow: 0.2,
      jitter: false,
      depthTest: false,
      textureAxes: "negative-y-z-x",
    });
    expect(volume.scale.toArray()).toEqual([1.6, 1.6, 0.16000000000000003]);
    expect(volume.material.side).toBe(FrontSide);
    expect(volume.material.blending).toBe(AdditiveBlending);
    expect(volume.material.premultipliedAlpha).toBe(false);
    expect(volume.material.depthTest).toBe(false);
    expect(volume.material.depthWrite).toBe(false);
    expect(volume.userData.renderer).toBe("galaxy-emission-absorption");
    expect(() => volume.userData.setOpacity(0.5)).not.toThrow();
    expect(() => volume.userData.setTint(new Color("#abcdef"))).not.toThrow();
    volume.geometry.dispose();
    volume.material.dispose();
  });

  it("shares exactly the same approach policy with the Milky Way adapter", () => {
    for (const distance of [0, 0.28, 0.38, 0.48, 0.62, 0.9, 1.1, 1.3])
      expect(getGaiaSkyApproachLod(distance)).toEqual(getGalaxyApproachLod(distance));
  });

  it("retains atlas billboard position, physical size, colour transfer and facing", () => {
    const planes = createGalaxyAtlasBillboards(samples, new Texture(), 2);
    const matrix = new Matrix4();
    const position = new Vector3(),
      rotation = new Quaternion(),
      scale = new Vector3();
    planes.getMatrixAt(0, matrix);
    matrix.decompose(position, rotation, scale);
    expect(position.toArray()).toEqual([1, 2, 3]);
    expect(scale.x).toBeCloseTo(0.1);
    const color = new Color();
    planes.getColorAt(0, color);
    expect(color.r).toBeCloseTo((0.4 * 2 * 1.5 * 0.5) / (0.4 * 2 * 1.5 * 0.5 + 1.2));
    const facing = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.8);
    planes.userData.setFacingQuaternion(facing);
    planes.userData.setDetailFactor(0.25);
    planes.getMatrixAt(0, matrix);
    matrix.decompose(position, rotation, scale);
    expect(position.toArray()).toEqual([1, 2, 3]);
    expect(Math.abs(rotation.dot(facing))).toBeCloseTo(1);
    expect(scale.x).toBeCloseTo(0.025);
    planes.geometry.dispose();
    planes.material.dispose();
  });

  it("creates bounded RGBA media without replacing the provider's buffer", () => {
    const data = new Uint8Array(8 * 8 * 8 * 4);
    const texture = createGalaxyVolumeTexture(data, 8, 8, 8);
    expect(texture.image.data).toBe(data);
    expect(texture.minFilter).toBe(LinearFilter);
    expect(texture.magFilter).toBe(LinearFilter);
    expect(() => createGalaxyVolumeTexture(data, 1, 2, 3)).toThrow(RangeError);
    texture.dispose();
  });

  it("preserves the particle channel count and releases its material", () => {
    const channel = createGalaxyParticleLayer(samples, {
      texture: new Texture(),
      opacity: 0.62,
      sizeAttenuation: true,
      alphaTest: 0.006,
      renderOrder: 3,
    });
    expect(channel.sprites.count).toBe(1);
    expect(channel.material.opacity).toBe(0.62);
    expect(channel.material.alphaTest).toBe(0.006);
    const disposed = vi.fn();
    channel.material.addEventListener("dispose", disposed);
    channel.material.dispose();
    expect(disposed).toHaveBeenCalledOnce();
    expect(() =>
      createGalaxyParticleLayer(
        { positions: samples.positions, colors: new Float32Array(0) },
        { texture: new Texture(), opacity: 1, sizeAttenuation: false, renderOrder: 1 },
      ),
    ).toThrow(RangeError);
  });
});
