import {
  AdditiveBlending,
  MeshBasicNodeMaterial,
  NormalBlending,
  Texture,
  Vector3,
} from "three/webgpu";
import { describe, expect, it } from "vitest";

import {
  createAtmosphereVisual,
  createCloudLayerVisual,
  createNightSurfaceVisual,
} from "./planetaryEffects";

describe("planetary effects", () => {
  it("builds a transparent, non-depth-writing scattering shell tied to the star", () => {
    const lightPosition = new Vector3(4, 2, 8);
    const atmosphere = createAtmosphereVisual({
      color: "#67bfff",
      opacity: 0.16,
      lightPosition,
    });

    expect(atmosphere.lightPosition).toBe(lightPosition);
    expect(atmosphere.mesh.material).toBeInstanceOf(MeshBasicNodeMaterial);
    expect(atmosphere.mesh.material.transparent).toBe(true);
    expect(atmosphere.mesh.material.depthWrite).toBe(false);
    expect(atmosphere.mesh.material.blending).toBe(AdditiveBlending);
    expect(atmosphere.mesh.material.colorNode).toBeTruthy();
    expect(atmosphere.mesh.material.opacityNode).toBeTruthy();
  });

  it("keeps the night map on a replaceable, slightly raised terminator layer", () => {
    const initialTexture = new Texture();
    const replacementTexture = new Texture();
    const lightPosition = new Vector3(-3, 1, 5);
    const night = createNightSurfaceVisual({
      texture: initialTexture,
      lightPosition,
    });

    expect(night.lightPosition).toBe(lightPosition);
    expect(night.mesh.material.transparent).toBe(true);
    expect(night.mesh.material.depthWrite).toBe(false);
    expect(night.mesh.material.blending).toBe(NormalBlending);
    expect(night.mesh.scale.x).toBeGreaterThan(1);
    expect(() => night.setTexture(replacementTexture)).not.toThrow();
  });

  it("builds a replaceable cloud deck with a lower, optional shadow shell", () => {
    const initialTexture = new Texture();
    const replacementTexture = new Texture();
    const lightPosition = new Vector3(5, 3, -2);
    const clouds = createCloudLayerVisual({
      texture: initialTexture,
      lightPosition,
      scale: 1.0045,
    });

    expect(clouds.lightPosition).toBe(lightPosition);
    expect(clouds.root.children).toEqual([clouds.shadowMesh, clouds.cloudMesh]);
    expect(clouds.shadowMesh.material.transparent).toBe(true);
    expect(clouds.shadowMesh.material.depthWrite).toBe(false);
    expect(clouds.cloudMesh.material.blending).toBe(NormalBlending);
    expect(clouds.cloudMesh.material.colorNode).toBeTruthy();
    expect(clouds.cloudMesh.material.opacityNode).toBeTruthy();
    expect(clouds.cloudMesh.scale.x).toBeGreaterThan(clouds.shadowMesh.scale.x);
    expect(clouds.shadowMesh.scale.x).toBeGreaterThan(1);
    expect(() => clouds.setTexture(replacementTexture)).not.toThrow();

    clouds.setScale(1.0015);
    expect(clouds.cloudMesh.scale.x).toBeCloseTo(1.0015);
  });
});
