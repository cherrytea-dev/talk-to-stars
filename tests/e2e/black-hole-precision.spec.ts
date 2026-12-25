import { expect, test } from "@playwright/test";

for (const forceWebGL of [true, false]) {
  test(`keeps a small black-hole patch centred throughout an orbit (${forceWebGL ? "WebGL" : "default"})`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    // Load the real material without the atlas UI or unrelated catalogue shaders.
    await page.route("**/__black-hole-precision", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><html><body></body></html>",
      }),
    );
    await page.goto("/__black-hole-precision");
    const results = await page.evaluate(async (forceWebGL) => {
      const visualPath = "/src/engine/rendering/blackHoleVisual.ts";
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
      } = await import(threePath);
      const { vec4 } = await import(tslPath);
      const { createBlackHoleVisual } = await import(visualPath);
      const renderer = new WebGPURenderer({
        forceWebGL,
        antialias: false,
        logarithmicDepthBuffer: true,
      });
      await renderer.init();
      renderer.setSize(256, 256);
      renderer.setClearColor(0x000000, 1);
      const target = new RenderTarget(256, 256);
      renderer.setRenderTarget(target);
      const camera = new PerspectiveCamera(95, 1, 1e-9, 2e9);
      const centre = new Vector3(750, 550, -350);
      const scene = new Scene();
      const sky = new Texture();
      const results: Array<{ mass: number; xSpread: number; ySpread: number; error: number }> = [];
      for (const mass of [9.62, 21.2, 100_000_000]) {
        const radius = (2 * 6.6743e-11 * mass * 1.98847e30) / (299792458 ** 2 * 1e9);
        const visual = createBlackHoleVisual(sky, {
          radius,
          orientation: new Quaternion(),
          extentRs: 14,
        });
        // A solid probe isolates the projection of the actual ray-traced patch:
        // neither plasma animation nor geodesic sampling can hide a moving mesh.
        visual.mesh.material.outputNode = vec4(0, 1, 0, 1);
        visual.mesh.position.copy(centre);
        scene.add(visual.mesh);
        const centres: Array<{ x: number; y: number }> = [];
        for (let step = 0; step < 12; step++) {
          const angle = step * 0.1;
          const offset = new Vector3(Math.sin(angle), 0.15 * Math.cos(angle), Math.cos(angle))
            .normalize()
            .multiplyScalar(radius * 30);
          camera.position.copy(centre).add(offset);
          camera.lookAt(centre);
          visual.update(camera, 0, 0, camera.position.clone().sub(centre));
          renderer.render(scene, camera);
          const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, 256, 256);
          let count = 0,
            xSum = 0,
            ySum = 0;
          for (let y = 0; y < 256; y++)
            for (let x = 0; x < 256; x++) {
              const index = (y * 256 + x) * 4;
              if (pixels[index + 1] > 200 && pixels[index] < 20 && pixels[index + 2] < 20) {
                count++;
                xSum += x;
                ySum += y;
              }
            }
          if (!count) throw new Error(`Black-hole patch missing at mass ${mass}, step ${step}`);
          centres.push({ x: xSum / count, y: ySum / count });
        }
        results.push({
          mass,
          xSpread: Math.max(...centres.map(({ x }) => x)) - Math.min(...centres.map(({ x }) => x)),
          ySpread: Math.max(...centres.map(({ y }) => y)) - Math.min(...centres.map(({ y }) => y)),
          error: Math.max(...centres.map(({ x, y }) => Math.hypot(x - 127.5, y - 127.5))),
        });
        visual.mesh.removeFromParent();
        visual.dispose();
      }
      sky.dispose();
      target.dispose();
      renderer.dispose();
      return results;
    }, forceWebGL);
    for (const result of results) {
      expect(result.xSpread, JSON.stringify(result)).toBeLessThan(0.6);
      expect(result.ySpread, JSON.stringify(result)).toBeLessThan(0.6);
      expect(result.error, JSON.stringify(result)).toBeLessThan(0.8);
    }
  });
}
