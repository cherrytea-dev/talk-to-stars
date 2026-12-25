import { describe, expect, it, vi } from "vitest";
import {
  type Camera,
  type Object3D,
  Group,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Quaternion,
  Points,
  Scene,
  Sprite,
  Texture,
} from "three/webgpu";
import {
  markAtlasOverlay,
  renderAtlasScene,
  renderAtlasWithUnlensedOverlays,
} from "./atlasOverlayPass";
import { excludePickProxyFromColorPass } from "./pickProxyLayers";
import { createBlackHoleVisual } from "./blackHoleVisual";

function fixture() {
  const scene = new Scene();
  const camera = new PerspectiveCamera();
  const physical = new Mesh(undefined, new MeshBasicMaterial());
  const sky = new Mesh();
  const realStars = new Points();
  const orbit = new LineSegments();
  const trailRoot = new Group();
  const scaleRoot = new Group();
  const label = new Sprite();
  label.userData.labelAspect = 0.25;
  const cursor = new Mesh();
  const axis = new LineSegments();
  const proxy = new Mesh();
  excludePickProxyFromColorPass(proxy);
  markAtlasOverlay(trailRoot, scaleRoot, cursor);
  // These children are constructed after their owners were registered.
  const trail = new Mesh();
  const scaleCube = new Mesh();
  trailRoot.add(trail);
  scaleRoot.add(scaleCube);
  physical.add(axis);
  scene.add(physical, sky, realStars, orbit, trailRoot, scaleRoot, label, cursor, proxy);
  const passes: Object3D[][] = [];
  const render = vi.fn((_scene: Object3D, currentCamera: Camera) => {
    const drawn: Object3D[] = [];
    scene.traverseVisible((object) => {
      if (
        object instanceof Mesh ||
        object instanceof LineSegments ||
        object instanceof Points ||
        object instanceof Sprite
      ) {
        if (currentCamera.layers.test(object.layers)) drawn.push(object);
      }
    });
    passes.push(drawn);
  });
  const renderer = { render, autoClear: true, info: { autoReset: true, reset: vi.fn() } };
  return {
    scene,
    camera,
    renderer,
    passes,
    physical,
    sky,
    realStars,
    orbit,
    trail,
    scaleCube,
    label,
    cursor,
    axis,
    proxy,
  };
}

describe("Atlas overlays outside gravitational lensing", () => {
  it.each([false, true])(
    "hides scene text with lensing=%s and restores LOD state",
    (unlensedOverlays) => {
      const f = fixture();
      const nestedLabel = new Sprite();
      nestedLabel.userData.labelAspect = 0.4;
      const dormantLabel = new Sprite();
      dormantLabel.userData.labelAspect = 0.3;
      dormantLabel.visible = false;
      f.scene.add(dormantLabel);
      f.scaleCube.add(nestedLabel);

      renderAtlasScene(f.renderer, f.scene, f.camera, { labelsVisible: false, unlensedOverlays });
      expect(f.passes.flat()).not.toContain(f.label);
      expect(f.passes.flat()).not.toContain(nestedLabel);
      expect(f.passes.flat()).toContain(f.physical);
      expect(f.passes.flat()).toContain(f.cursor);
      expect(f.passes.flat()).toContain(f.scaleCube);
      expect(f.label.visible).toBe(true);
      expect(nestedLabel.visible).toBe(true);
      expect(dormantLabel.visible).toBe(false);

      f.passes.length = 0;
      renderAtlasScene(f.renderer, f.scene, f.camera, { labelsVisible: true, unlensedOverlays });
      expect(f.passes.flat()).toContain(f.label);
      expect(f.passes.flat()).toContain(nestedLabel);
      expect(f.passes.flat()).not.toContain(dormantLabel);
    },
  );

  it("restores suppressed labels after render failure", () => {
    const f = fixture();
    f.renderer.render.mockImplementationOnce(() => {
      throw new Error("GPU interrupted");
    });
    expect(() =>
      renderAtlasScene(f.renderer, f.scene, f.camera, {
        labelsVisible: false,
        unlensedOverlays: true,
      }),
    ).toThrow("GPU interrupted");
    expect(f.label.visible).toBe(true);
  });

  it("keeps real light in the lens source and every visual guide in the later pass", () => {
    const f = fixture();
    // Only render/clear/info are used by the coordinator; the GPU itself is exercised by e2e.
    renderAtlasWithUnlensedOverlays(f.renderer, f.scene, f.camera);
    expect(f.passes[0]).toEqual([f.physical, f.sky, f.realStars]);
    expect(f.passes[1]).toEqual([f.axis, f.orbit, f.trail, f.scaleCube, f.label, f.cursor]);
    expect(f.passes.flat()).not.toContain(f.proxy);
    expect(f.proxy.layers.mask).toBe(2);
    expect(f.camera.layers.mask).toBe(1);
    expect(f.renderer.autoClear).toBe(true);
    expect(f.renderer.info.autoReset).toBe(true);
    expect(f.renderer.info.reset).toHaveBeenCalledOnce();
    expect(f.trail.layers.mask).toBe(1);
  });
  it("writes the resolved black-hole shadow depth in the physical pass before guides", () => {
    const f = fixture();
    const sky = new Texture();
    const visual = createBlackHoleVisual(sky, {
      radius: 1,
      extentRs: 14,
      orientation: new Quaternion(),
    });
    const shadow = visual.mesh.children[0] as Mesh;
    f.scene.add(visual.mesh);

    expect(visual.mesh.material.depthWrite).toBe(false);
    expect(shadow.geometry).toBe(visual.mesh.geometry);
    expect(shadow.material).toMatchObject({
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      transparent: true,
    });
    expect(shadow.renderOrder).toBeGreaterThan(visual.mesh.renderOrder);
    renderAtlasWithUnlensedOverlays(f.renderer, f.scene, f.camera);
    expect(f.passes[0]).toContain(visual.mesh);
    expect(f.passes[0]).toContain(shadow);
    expect(f.passes[1]).not.toContain(shadow);
    expect(f.passes[1]).toContain(f.orbit);
    expect(f.passes[1]).toContain(f.label);

    visual.setOpacity(0);
    f.passes.length = 0;
    renderAtlasWithUnlensedOverlays(f.renderer, f.scene, f.camera);
    expect(f.passes.flat()).not.toContain(shadow);
    visual.setOpacity(1);
    expect(shadow.visible).toBe(true);

    visual.dispose();
    sky.dispose();
  });

  it("restores scene and renderer state after an interrupted render", () => {
    const f = fixture();
    f.renderer.render.mockImplementationOnce(() => {
      throw new Error("GPU interrupted");
    });
    expect(() => renderAtlasWithUnlensedOverlays(f.renderer, f.scene, f.camera)).toThrow(
      "GPU interrupted",
    );
    expect(f.camera.layers.mask).toBe(1);
    expect(f.axis.layers.mask).toBe(1);
    expect(f.cursor.layers.mask).toBe(1);
    expect(f.renderer.autoClear).toBe(true);
    expect(f.renderer.info.autoReset).toBe(true);
  });
});
