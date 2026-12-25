import { expect, test } from "@playwright/test";

for (const forceWebGL of [true, false]) {
  test(`traces an off-screen donor through gas in depth order (${forceWebGL ? "WebGL" : "default"})`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.route("**/__binary-transfer", (route) =>
      route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" }),
    );
    await page.goto("/__binary-transfer");
    const counts = await page.evaluate(async (forceWebGL) => {
      const lens = "/src/engine/rendering/blackHoleVisual.ts";
      const transfer = "/src/engine/rendering/binarySceneTransfer.ts";
      const code = await (await fetch(transfer)).text();
      const dependency = (name: string) => {
        const path = code.match(new RegExp(`from ["']([^"']*${name}[^"']*)["']`))?.[1];
        if (!path) throw new Error("Missing Vite dependency " + name);
        return import(path);
      };
      const {
        WebGPURenderer,
        RenderTarget,
        Scene,
        Quaternion,
        Texture,
        Vector3,
        PerspectiveCamera,
      } = await dependency("three_webgpu");
      const { vec3, float, uniform } = await dependency("three_tsl");
      const { createBlackHoleVisual } = await import(lens);
      const { createBinarySceneTransfer } = await import(transfer);
      const width = 160,
        height = 120;
      const renderer = new WebGPURenderer({ forceWebGL, antialias: false });
      await renderer.init();
      renderer.setSize(width, height);
      const target = new RenderTarget(width, height);
      renderer.setRenderTarget(target);
      const extinction = uniform(0);
      const center = uniform(new Vector3(-0.5, 0, 0));
      const axes = { x: vec3(1, 0, 0), y: vec3(0, 1, 0), z: vec3(0, 0, 1) };
      // Red disk, green donor and a movable blue slab. Only the lens is drawn.
      const medium = createBinarySceneTransfer(
        {
          center,
          extent: vec3(0.12, 1.5, 1.5),
          grid: vec3(12, 32, 32),
          field: () => ({ rgb: vec3(0, 0, 1), extinction }),
        },
        axes,
        1,
        0.05,
        1e-5,
        0.1,
        () => vec3(0, 1, 0),
        forceWebGL ? 0.01 : undefined,
      );
      const sky = new Texture();
      const visual = createBlackHoleVisual(sky, {
        radius: 1,
        extentRs: 44,
        orientation: new Quaternion(),
        binaryDisk: {
          ...axes,
          innerRs: 3,
          outerRs: 12,
          medium,
          sample: () => vec3(0.5, 0, 0),
          coverage: () => float(1),
        },
      });
      const camera = new PerspectiveCamera(13, width / height, 0.1, 1e6);
      camera.position.set(1, 0.05, 0.35).normalize().multiplyScalar(90);
      camera.lookAt(0, 0, 0);
      const scene = new Scene();
      scene.add(visual.mesh);
      visual.update(camera, 0, 0);
      async function render(lensing: boolean) {
        visual.setSettings({ lensing, background: false });
        renderer.render(scene, camera);
        return renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height);
      }
      const straight = await render(false);
      const clear = await render(true);
      extinction.value = 8;
      const foreground = await render(true);
      center.value.x = -1.5;
      const background = await render(true);
      let flatStar = 0,
        star = 0,
        absorbed = 0,
        behindStar = 0,
        disk = 0,
        behindDisk = 0;
      for (let i = 0; i < clear.length; i += 4) {
        if (straight[i + 1] > 200) flatStar++;
        if (clear[i + 1] > 200) {
          star++;
          if (foreground[i + 1] < 170 && foreground[i + 2] > 70) absorbed++;
          if (background[i + 1] > 250 && background[i + 2] < 4) behindStar++;
        }
        if (clear[i] > 50 && clear[i + 1] < 4) {
          disk++;
          if (foreground[i + 2] < 4 && foreground[i] === clear[i]) behindDisk++;
        }
      }
      const centerPixel = ((height / 2) * width + width / 2) * 4;
      const shadow = Array.from(foreground.slice(centerPixel, centerPixel + 3));
      // Atlas uses an asymmetric projection when its navigator is open. Even
      // a corner ray must stay inside the fully traced part of a close-up.
      camera.fov = 95;
      camera.setViewOffset(200, height, 40, 0, width, height);
      visual.update(camera, 0, 0);
      const planeNormal = camera.getWorldDirection(new Vector3());
      const depth = -camera.position.dot(planeNormal);
      let cornerFraction = 0;
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          const ray = new Vector3(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
          const corner = camera.position.clone().addScaledVector(ray, depth / ray.dot(planeNormal));
          cornerFraction = Math.max(cornerFraction, corner.length() / visual.mesh.scale.x);
        }
      visual.dispose();
      sky.dispose();
      target.dispose();
      renderer.dispose();
      return { flatStar, star, absorbed, behindStar, disk, behindDisk, shadow, cornerFraction };
    }, forceWebGL);
    expect(counts.flatStar).toBe(0);
    expect(counts.star).toBeGreaterThan(10);
    expect(counts.absorbed).toBe(counts.star);
    expect(counts.behindStar).toBe(counts.star);
    expect(counts.disk).toBeGreaterThan(100);
    expect(counts.behindDisk).toBe(counts.disk);
    expect(counts.shadow).toEqual([0, 0, 0]);
    expect(counts.cornerFraction).toBeLessThanOrEqual(0.781);
  });
}
