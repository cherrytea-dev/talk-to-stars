import { expect, test } from "./fixtures/authorMode";

interface AuditLab {
  stellarRuntimes: Map<
    string,
    {
      definition: { id: string; sourceId: string; [key: string]: unknown };
      marker?: { visible: boolean };
      label: { visible: boolean };
      photosphere?: { visible: boolean };
    }
  >;
  addStellarObject(star: { id: string; sourceId: string; [key: string]: unknown }): void;
  atlasLevel: string;
  stellarRuntimeDormant: boolean;
  restoreSnapshot(snapshot: {
    position: number[];
    quaternion: number[];
    speed: number;
    selectedId: string;
    scaleMode: string;
  }): void;
  camera: { quaternion: { set(x: number, y: number, z: number, w: number): void } };
  galaxyFarLayer: {
    hostCount: number;
    capacity: number;
    root: { count: number; isInstancedMesh: boolean };
  };
  galaxyDetailCache: { stats: { resident: number; queued: number; jobs: number } };
  renderer: {
    info: { memory: { textures: number; total: number }; render: { drawCalls: number } };
  };
}
type AuditWindow = Window & { __galaxyLab: AuditLab; __galaxyUpdateMax: number };

test("keeps an L6 camera sweep batched without per-galaxy volume allocation", async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(10_000);
    localStorage.setItem(
      "space-travel:panels",
      JSON.stringify({
        navigator: false,
        object: false,
        view: false,
        time: false,
        camera: false,
        guide: false,
        technical: true,
      }),
    );
  });
  // Test-only access: no production globals or profiling hooks are shipped.
  await page.route("**/src/engine/rendering/FlightLab.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        `
      const auditUpdate = FlightLab.prototype.updateGalaxyObjects;
      FlightLab.prototype.updateGalaxyObjects = function(...args) {
        window.__galaxyLab = this;
        const start = performance.now();
        try { return auditUpdate.apply(this, args); }
        finally { window.__galaxyUpdateMax = Math.max(window.__galaxyUpdateMax || 0, performance.now() - start); }
      };
    `,
    });
  });
  const units = (3.261563777 * 9460730472580.8) / 1e6;
  const params = new URLSearchParams({
    forceWebgl: "1",
    p: [-13956214655.649504, -24949378077.631695, 2000000 * units].join(","),
    q: "0,0,0,1",
    s: "1",
    target: "milky-way",
  });
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await expect
    .poll(async () => Number(await page.getByTestId("galaxy-far-model-count").innerText()))
    .toBeGreaterThan(100);
  await expect(page.getByTestId("atlas-blend")).toContainText("PHYSICAL LOCAL VOLUME", {
    timeout: 15_000,
  });
  const report = await page.evaluate(async () => {
    const w = window as AuditWindow;
    const snapshot = () => ({
      far: w.__galaxyLab.galaxyFarLayer.hostCount,
      instances: w.__galaxyLab.galaxyFarLayer.root.count,
      instanced: w.__galaxyLab.galaxyFarLayer.root.isInstancedMesh,
      cache: w.__galaxyLab.galaxyDetailCache.stats,
      textures: w.__galaxyLab.renderer.info.memory.textures,
      gpuBytes: w.__galaxyLab.renderer.info.memory.total,
    });
    const before = snapshot();
    const frames: number[] = [];
    let last = performance.now(),
      active = true;
    const tick = (now: number) => {
      frames.push(now - last);
      last = now;
      if (active) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    w.__galaxyUpdateMax = 0;
    for (let i = 0; i < 12; i++) {
      w.__galaxyLab.camera.quaternion.set(
        0,
        Math.sin((i * Math.PI) / 12),
        0,
        Math.cos((i * Math.PI) / 12),
      );
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    active = false;
    w.__galaxyLab.camera.quaternion.set(0, 0, 0, 1);
    return {
      before,
      after: snapshot(),
      maxGalaxyUpdateMs: w.__galaxyUpdateMax,
      maxFrameMs: Math.max(...frames),
      distantAssets: performance
        .getEntriesByType("resource")
        .filter(
          (entry) =>
            entry.name.includes("/assets/") &&
            /laniakea|derived-deep-galaxy-cube|nearby-cosmic-web\.bin/.test(entry.name),
        )
        .map((entry) => entry.name),
    };
  });
  expect(report.before.instanced).toBe(true);
  expect(report.after.cache).toMatchObject({ resident: 0, queued: 0, jobs: 0 });
  expect(report.after.instances).toBeLessThanOrEqual(2 * 689);
  // Turning towards new hosts must not allocate hundreds of 3D textures.
  expect(report.after.textures - report.before.textures).toBeLessThan(40);
  expect(report.distantAssets).toEqual([]);
  await expect(page.getByTestId("gpu-status")).toHaveText("OK");
  expect(errors).toEqual([]);
  await test.info().attach("galaxy-sweep.json", {
    body: JSON.stringify(report, null, 2),
    contentType: "application/json",
  });
  await page.getByRole("button", { name: "Close Technical panel", exact: true }).click();
  await page.screenshot({ path: test.info().outputPath("local-volume-simplified.png") });
  // A catalogue promotion must not reveal a fresh star in the suspended L6 layer.
  const promoted = await page.evaluate(() => {
    const lab = (window as AuditWindow).__galaxyLab;
    const template = lab.stellarRuntimes.values().next().value!;
    const id = "test-hidden-source";
    lab.addStellarObject({ ...template.definition, id, sourceId: id });
    const star = lab.stellarRuntimes.get(id)!;
    return [star.marker?.visible ?? false, star.label.visible, star.photosphere?.visible ?? false];
  });
  expect(promoted).toEqual([false, false, false]);
  await page.evaluate((units) => {
    (window as AuditWindow).__galaxyLab.restoreSnapshot({
      position: [-13956214655.649504, -24949378077.631695, 100000 * units],
      quaternion: [0, 0, 0, 1],
      speed: 1,
      selectedId: "milky-way",
      scaleMode: "overview",
    });
  }, units);
  await expect
    .poll(() => page.evaluate(() => (window as AuditWindow).__galaxyLab.atlasLevel))
    .toBe("local-group");
  await expect
    .poll(() =>
      page.evaluate(() => (window as AuditWindow).__galaxyLab.galaxyDetailCache.stats.resident),
    )
    .toBeGreaterThan(0);
  await expect
    .poll(() =>
      page.evaluate(() => (window as AuditWindow).__galaxyLab.galaxyDetailCache.stats.jobs),
    )
    .toBe(0);
  await page.screenshot({ path: test.info().outputPath("local-group-detail.png") });
  await page
    .getByRole("button", { name: "Talk to Stars · Home: Earth and Moon", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => (window as AuditWindow).__galaxyLab.stellarRuntimeDormant))
    .toBe(false);
  expect(errors).toEqual([]);
});
