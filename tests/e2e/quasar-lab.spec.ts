import { expect, test } from "./fixtures/authorMode";

test("rotates 3C 273 and approaches the nucleus in Visual Lab", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto("/lab/visuals?group=quasars&forceWebgl=1");
  await expect(page.locator(".visual-lab__status")).toHaveText("Scene ready", { timeout: 45_000 });
  const panel = page.getByRole("region", { name: "Quasar approach" });
  const view = { x: 0, y: 95, width: 700, height: 690 };
  async function countAmberPixels() {
    const png = await page.screenshot({ clip: view });
    return page.evaluate(async (base64) => {
      const image = new Image();
      image.src = "data:image/png;base64," + base64;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      const { data } = ctx.getImageData(0, 0, image.width, image.height);
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] > 150 && data[i] > data[i + 1] * 1.22 && data[i + 1] > data[i + 2] * 1.65) count++;
      }
      return count;
    }, png.toString("base64"));
  }
  await expect.poll(countAmberPixels).toBeGreaterThan(2000);
  await page.screenshot({ clip: view, path: testInfo.outputPath("3c-273-disk.png") });
  await panel.getByRole("button", { name: "Earth direction" }).click();
  const reference = await page.screenshot({ clip: view, path: testInfo.outputPath("3c-273.png") });
  await page.mouse.move(315, 380);
  await page.mouse.down();
  await page.mouse.move(485, 415, { steps: 10 });
  await page.mouse.up();
  expect((await page.screenshot({ clip: view })).equals(reference)).toBe(false);
  await panel.getByRole("button", { name: "Oblique view" }).click();
  await panel.getByRole("slider").fill("35");
  await expect(panel.locator("output")).toHaveText("35°");
  await panel.getByRole("button", { name: "Approach nucleus" }).click();
  await expect.poll(countAmberPixels).toBeLessThan(2000);
  await expect.poll(countAmberPixels, { timeout: 15000 }).toBeGreaterThan(2000);
  await page.getByRole("button", { name: /Solar worlds/ }).click();
  await expect(panel).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("keeps moving disk filaments resolved after twenty minutes", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  type DiskWindow = Window & { frameTimeMs: number };
  await page.addInitScript(() => {
    const schedule = window.requestAnimationFrame.bind(window);
    (window as DiskWindow).frameTimeMs = 0;
    window.requestAnimationFrame = (callback) =>
      schedule(() => callback((window as DiskWindow).frameTimeMs));
  });
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto("/lab/visuals?group=quasars&forceWebgl=1");
  await expect(page.locator(".visual-lab__status")).toHaveText("Scene ready", { timeout: 45_000 });

  async function sampleAt(seconds: number) {
    await page.evaluate(async (time) => {
      (window as DiskWindow).frameTimeMs = time;
      await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    }, seconds * 1000);
    await page.screenshot({
      clip: { x: 0, y: 95, width: 700, height: 690 },
      path: testInfo.outputPath(`disk-${seconds}s.png`),
    });
    // Compare the emitting disk away from the independently animated jet.
    return page.screenshot({ clip: { x: 240, y: 395, width: 110, height: 58 } });
  }

  const start = await sampleAt(0);
  expect((await sampleAt(71)).equals(start)).toBe(false);
  // Both angular phases return to their initial orientation after 20 minutes.
  expect((await sampleAt(1200)).equals(start)).toBe(true);
});
