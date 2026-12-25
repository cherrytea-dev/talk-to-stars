import { expect, test } from "@playwright/test";

test("flies from the 3C 273 galaxy reconstruction to its resolved disk in Atlas", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem("space-travel:panels", JSON.stringify({
    navigator: false, object: true, view: false, time: false, camera: false, guide: false, technical: false,
  })));
  await page.route("**/src/engine/rendering/FlightLab.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + `
      const updateQuasar = FlightLab.prototype.updateGalaxyObjects;
      FlightLab.prototype.updateGalaxyObjects = function (...args) {
        const result = updateQuasar.apply(this, args);
        const host = this.galaxyRuntimes.get("3c-273");
        // Hold one actual transition frame for inspection before completing the same flight.
        if (this.controller.mode === "fly-to" && this.quasarCore?.root.visible &&
            this.quasarEngine?.root.visible && this.quasarCore.root.children[0].material.opacity < 0.58 && !window.releaseQuasarFlight) {
          const controller = this.controller;
          const advance = controller.update;
          controller.update = () => {};
          window.releaseQuasarFlight = () => { controller.update = advance; };
        }
        window.quasarAppearance = {
          host: Boolean(host?.reconstruction?.root.visible),
          optical: Boolean(this.quasarCore?.root.visible),
          disk: Boolean(this.quasarEngine?.root.visible),
          transitionHeld: typeof window.releaseQuasarFlight === "function",
          mode: this.controller.mode,
          frame: this.hostChain.galaxyId,
          level: this.atlasLevel,
        };
        return result;
      };
    ` });
  });
  const state = () => page.evaluate(() => (window as Window & { quasarAppearance?: {
    optical: boolean; disk: boolean; transitionHeld: boolean; host: boolean; mode: string;
  } }).quasarAppearance);
  await page.goto("/lab/solar?visit=3c-273&forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await expect.poll(state, { timeout: 30_000 }).toMatchObject({ frame: "3c-273", level: "galactic", host: true, optical: true, disk: false });
  await page.screenshot({ path: testInfo.outputPath("host.png") });
  await page.getByRole("button", { name: "Fly to accretion disk" }).click();
  await expect.poll(state, { timeout: 35_000 }).toMatchObject({ optical: true, disk: true, transitionHeld: true, mode: "fly-to" });
  await page.screenshot({ path: testInfo.outputPath("resolving.png") });
  await page.evaluate(() => (window as Window & { releaseQuasarFlight: () => void }).releaseQuasarFlight());
  await expect.poll(state, { timeout: 35_000 }).toMatchObject({ frame: "3c-273", level: "galactic", optical: false, disk: true, mode: "flight" });
  await page.screenshot({ path: testInfo.outputPath("disk.png") });
  await page.getByRole("button", { name: "View host galaxy" }).click();
  await expect.poll(state, { timeout: 35_000 }).toMatchObject({
    frame: "3c-273", level: "galactic", host: true, optical: true, disk: false, mode: "orbit",
  });
  expect(errors).toEqual([]);
});
