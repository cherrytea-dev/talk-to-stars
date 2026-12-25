import { expect, test } from "./fixtures/authorMode";
test("inspects the transferring pair and its single disk at both scales", async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /shader|TSL|WebGPU|WebGL|NodeMaterial/i.test(m.text()))
      errors.push(m.text());
  });
  await page.goto("/lab/visuals?group=mass-transfer&forceWebgl=1");
  await expect(page.locator(".visual-lab__status")).toHaveText("Scene ready", { timeout: 60000 });
  await page.getByRole("button", { name: "Pause inner disk" }).click();
  const capture = async (name: string) => {
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    );
    return page.screenshot({
      path: test.info().outputPath(name + ".png"),
      clip: { x: 10, y: 110, width: 1000, height: 710 },
    });
  };
  await expect(page.getByRole("link", { name: /FITDisk/ })).toBeVisible();
  const oblique = await capture("oblique");
  for (const view of ["Face-on", "Edge-on", "Inner disk"]) {
    await page.getByRole("button", { name: view, exact: true }).click();
    expect((await capture(view)).equals(oblique)).toBe(false);
  }
  for (const name of ["XTE J1118+480", "Cygnus X-1"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(
      page.getByRole("link", { name: name === "Cygnus X-1" ? /Malfait/ : /FITDisk/ }),
    ).toBeVisible();
    expect((await capture(name)).equals(oblique)).toBe(false);
  }
  expect(errors).toEqual([]);
});

test("opens the pair selected while the renderer is starting", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let startRenderer!: () => void;
  const gate = new Promise<void>((resolve) => {
    startRenderer = resolve;
  });
  await page.route(/\/engine\/rendering\/VisualLab\.ts(?:\?|$)/, async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/lab/visuals?group=mass-transfer&forceWebgl=1", {
    waitUntil: "domcontentloaded",
  });
  try {
    await page.getByRole("button", { name: "Cygnus X-1", exact: true }).click();
    await expect(page.getByRole("link", { name: /Malfait/ })).toBeVisible();
  } finally {
    startRenderer();
  }
  await expect(page.locator(".visual-lab__status")).toHaveText("Scene ready", { timeout: 30000 });
  await page.getByRole("button", { name: "Face-on", exact: true }).click();
  // The wind donor is a blue supergiant; the default overflow scene has a warm donor.
  const donor = await page.screenshot({ clip: { x: 90, y: 335, width: 330, height: 210 } });
  const blueFraction = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = "data:image/png;base64," + base64;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let blue = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 2] > 120 && data[i + 2] > data[i] + 12) blue++;
    }
    return blue / (canvas.width * canvas.height);
  }, donor.toString("base64"));
  expect(blueFraction).toBeGreaterThan(0.15);
});

for (const backend of ["webgl", "default"]) {
  test(`keeps the lensed disk silhouette continuous at grazing incidence (${backend})`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto(
      "/lab/visuals?group=mass-transfer" + (backend === "webgl" ? "&forceWebgl=1" : ""),
    );
    await expect(page.locator(".visual-lab__status")).toHaveText("Scene ready", { timeout: 45000 });
    await page.getByRole("button", { name: "Pause inner disk" }).click();
    for (const name of ["V404 Cygni", "XTE J1118+480", "Cygnus X-1"]) {
      await page.getByRole("button", { name, exact: true }).click();
      await page.getByRole("button", { name: "Inner disk", exact: true }).click();
      await page.mouse.move(510, 410);
      await page.mouse.down();
      await page.mouse.move(510, 354);
      await page.mouse.up();
      // Allow orbit damping to settle at the near-edge-on viewing angle.
      await page.evaluate(async () => {
        for (let i = 0; i < 60; i++)
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      });
      const wing = await page.screenshot({ clip: { x: 446, y: 96, width: 330, height: 300 } });
      const edge = await page.evaluate(async (base64) => {
        const image = new Image();
        image.src = "data:image/png;base64," + base64;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(image, 0, 0);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        // The upper right wing descends smoothly to the right. A missed
        // outgoing interval causes repeated, multi-pixel upward teeth.
        let columns = 0,
          lowest = 0,
          upwardStep = 0;
        for (let x = 0; x < canvas.width; x++) {
          let y = 0;
          while (y < canvas.height) {
            const i = (y * canvas.width + x) * 4;
            // The blue inner photosphere can have warm, bright gas behind it.
            if (data[i + 1] >= 75 && data[i + 2] > data[i] + 10) break;
            y++;
          }
          if (y === 0 || y === canvas.height) continue;
          columns++;
          lowest = Math.max(lowest, y);
          upwardStep = Math.max(upwardStep, lowest - y);
        }
        return { columns, upwardStep };
      }, wing.toString("base64"));
      expect(edge.columns, name).toBeGreaterThan(100);
      expect(edge.upwardStep, name).toBeLessThanOrEqual(2);
    }
  });
}
