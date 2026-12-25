import { expect, test } from "@playwright/test";

for (const forceWebGL of [true, false]) {
  test(`clips only background fragments inside a resolved black-hole shadow (${forceWebGL ? "WebGL" : "default"})`, async ({
    page,
  }) => {
    await page.route("**/__black-hole-occlusion", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><html><body></body></html>",
      }),
    );
    await page.goto("/__black-hole-occlusion");
    const results = await page.evaluate(async (forceWebGL) => {
      const moduleCode = await (await fetch("/src/engine/rendering/schwarzschildLens.ts")).text();
      const threePath = moduleCode.match(/from\s+["']([^"']*three_webgpu[^"']*)["']/)?.[1];
      const tslPath = moduleCode.match(/from\s+["']([^"']*three_tsl[^"']*)["']/)?.[1];
      if (!threePath || !tslPath) throw new Error("Vite material dependencies were not resolved");
      const {
        WebGPURenderer,
        Scene,
        PerspectiveCamera,
        RenderTarget,
        Texture,
        Quaternion,
        Vector3,
        Mesh,
        PlaneGeometry,
        MeshBasicMaterial,
        Line,
        LineBasicMaterial,
        BufferGeometry,
        Sprite,
        SpriteMaterial,
      } = await import(threePath);
      const { vec4 } = await import(tslPath);
      const visualPath = "/src/engine/rendering/blackHoleVisual.ts";
      const overlayPath = "/src/engine/rendering/atlasOverlayPass.ts";
      const { createBlackHoleVisual } = await import(visualPath);
      const { renderAtlasScene, markAtlasOverlay } = await import(overlayPath);
      const renderer = new WebGPURenderer({
        forceWebGL,
        antialias: false,
        logarithmicDepthBuffer: true,
      });
      await renderer.init();
      const size = 128;
      renderer.setSize(size, size);
      renderer.setClearColor(0x000000, 1);
      const target = new RenderTarget(size, size);
      renderer.setRenderTarget(target);
      const camera = new PerspectiveCamera(60, 1, 0.01, 1000);
      camera.position.z = 30;
      camera.lookAt(0, 0, 0);
      const scene = new Scene();
      const sky = new Texture();
      const visual = createBlackHoleVisual(sky, {
        radius: 1,
        orientation: new Quaternion(),
        extentRs: 14,
      });
      // Isolate the depth mask: the lens colour itself must not account for any
      // of the missing overlay fragments.
      visual.mesh.material.outputNode = vec4(0, 0, 0, 0);
      scene.add(visual.mesh);
      visual.update(camera, 0, 0, camera.position);
      const mesh = new Mesh(
        new PlaneGeometry(60, 60),
        new MeshBasicMaterial({ color: 0x00ff00, transparent: true, depthWrite: false }),
      );
      const line = new Line(
        new BufferGeometry().setFromPoints([new Vector3(-30, 0, 0), new Vector3(30, 0, 0)]),
        new LineBasicMaterial({ color: 0x00ff00, transparent: true, depthWrite: false }),
      );
      const label = new Sprite(
        new SpriteMaterial({ color: 0x00ff00, transparent: true, depthWrite: false }),
      );
      label.scale.set(60, 60, 1);
      label.userData.labelAspect = 1;
      markAtlasOverlay(mesh, line);
      // A transparent physical object drawn after the lens must respect its depth too.
      const physical = new Mesh(mesh.geometry, mesh.material);
      physical.renderOrder = 10;
      const measurements: Array<{
        kind: string;
        baseline: { inside: number; outside: number };
        behind: { inside: number; outside: number };
        front: { inside: number; outside: number };
      }> = [];
      const measure = async () => {
        renderAtlasScene(renderer, scene, camera, { labelsVisible: true, unlensedOverlays: true });
        const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size);
        let inside = 0,
          outside = 0;
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const radius = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2);
            if (pixels[(y * size + x) * 4 + 1] < 200) continue;
            if (radius <= 7) inside++;
            if (radius >= 13 && radius <= 25) outside++;
          }
        }
        return { inside, outside };
      };
      // At this camera distance the analytical shadow is about 9.5 pixels
      // in radius, so the sampling bands avoid both its limb and the patch edge.
      for (const [kind, object] of [
        ["trail", mesh],
        ["orbit", line],
        ["label", label],
        ["physical", physical],
      ] as const) {
        scene.add(object);
        object.position.z = -30;
        visual.mesh.visible = false;
        const baseline = await measure();
        visual.mesh.visible = true;
        const behind = await measure();
        object.position.z = 10;
        const front = await measure();
        measurements.push({ kind, baseline, behind, front });
        scene.remove(object);
      }
      visual.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
      line.geometry.dispose();
      line.material.dispose();
      label.material.dispose();
      sky.dispose();
      target.dispose();
      renderer.dispose();
      return measurements;
    }, forceWebGL);
    for (const { kind, baseline, behind, front } of results) {
      expect(baseline.inside, kind).toBeGreaterThan(0);
      expect(baseline.outside, kind).toBeGreaterThan(0);
      expect(behind.inside, kind).toBe(0);
      expect(behind.outside, kind).toBe(baseline.outside);
      expect(front.inside, kind).toBeGreaterThan(0);
    }
  });
}
