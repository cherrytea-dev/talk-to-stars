import { expect, test } from "@playwright/test";

test("occludes labels and cube rulers behind surfaces in both atlas render passes", async ({
  page,
}) => {
  await page.route("**/label-depth-check", (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Label depth</title>" }),
  );
  await page.goto("/label-depth-check");

  const samples = await page.evaluate(async () => {
    // Import the production label factory and pass coordinator through Vite.
    const labelUrl = "/src/engine/rendering/atlasLabelSprite.ts";
    const rulerUrl = "/src/engine/rendering/atlasScaleFrameLayer.ts";
    const overlayUrl = "/src/engine/rendering/atlasOverlayPass.ts";
    // Share the renderer instance used by the ruler's node material.
    const labelModule = await (await fetch(labelUrl)).text();
    const threeUrl = labelModule.match(/from\s+["']([^"']*three_webgpu[^"']*)["']/)?.[1];
    if (!threeUrl) throw new Error("Vite did not resolve the label renderer dependency");
    const {
      BoxGeometry,
      Mesh,
      MeshBasicMaterial,
      PerspectiveCamera,
      RenderTarget,
      Scene,
      Vector3,
      WebGPURenderer,
    } = await import(threeUrl);
    const { createAtlasLabelSprite } = await import(labelUrl);
    const { AtlasScaleFrameLayer } = await import(rulerUrl);
    const { markAtlasOverlay, renderAtlasWithUnlensedOverlays } = await import(overlayUrl);
    const renderer = new WebGPURenderer({ forceWebGL: true, logarithmicDepthBuffer: true });
    renderer.setSize(128, 128);
    await renderer.init();
    const target = new RenderTarget(128, 128);
    renderer.setRenderTarget(target);
    const camera = new PerspectiveCamera(50, 1, 0.1, 100);
    camera.position.z = 5;
    const scene = new Scene();
    const body = new Mesh(new BoxGeometry(4, 4, 0.5), new MeshBasicMaterial({ color: "red" }));
    body.position.z = 1;
    const label = createAtlasLabelSprite("NEPTUNE");
    label.scale.set(2, 0.6, 1);
    const ruler = new AtlasScaleFrameLayer();
    markAtlasOverlay(ruler.root);
    scene.add(body, label, ruler.root);
    const visuals = [
      {
        name: "object label",
        root: label,
        place: (z: number) => label.position.set(0, 0, z),
      },
      {
        name: "cube ruler",
        root: ruler.root,
        place: (z: number) =>
          ruler.update(
            [
              {
                anchor: new Vector3(0, 0, z),
                label: "1M KM · SATURN",
                size: 2,
                opacity: 1,
                tone: "primary",
              },
            ],
            camera,
            new Vector3(),
            128,
          ),
      },
    ];

    const results = [];
    try {
      for (const visual of visuals) {
        for (const other of visuals) other.root.visible = other === visual;
        for (const overlayPass of [false, true]) {
          const countAnnotationPixels = async (bodyVisible: boolean, z: number) => {
            body.visible = bodyVisible;
            visual.place(z);
            if (overlayPass) renderAtlasWithUnlensedOverlays(renderer, scene, camera);
            else renderer.render(scene, camera);
            const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, 128, 128);
            let count = 0;
            for (let index = 0; index < pixels.length; index += 4) {
              if (pixels[index + 1] > 50 && pixels[index + 2] > 50) count++;
            }
            return count;
          };
          results.push({
            overlayPass,
            visual: visual.name,
            unobstructed: await countAnnotationPixels(false, -1),
            behindBody: await countAnnotationPixels(true, -1),
            inFrontOfBody: await countAnnotationPixels(true, 2.5),
          });
        }
      }
    } finally {
      label.material.map.dispose();
      label.material.dispose();
      ruler.root.traverse((object) => {
        object.geometry?.dispose();
        object.material?.map?.dispose();
        object.material?.dispose();
      });
      body.geometry.dispose();
      body.material.dispose();
      target.dispose();
      renderer.dispose();
    }
    return results;
  });

  for (const sample of samples) {
    expect(sample.unobstructed, JSON.stringify(sample)).toBeGreaterThan(100);
    expect(sample.behindBody, JSON.stringify(sample)).toBe(0);
    expect(sample.inFrontOfBody, JSON.stringify(sample)).toBeGreaterThan(100);
  }
});
