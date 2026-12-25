import { expect, test } from "./fixtures/authorMode";

test.use({ deviceScaleFactor: 0.5 });

for (const backend of ["webgl", "default"] as const) {
  test(`ray traces Sgr A* and changes its lensing and 3D view (${backend})`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        /shader|TSL|WebGPU|WebGL|NodeMaterial/i.test(message.text())
      )
        errors.push(message.text());
    });
    await page.setViewportSize({ width: 900, height: 650 });
    await page.goto(`/lab/visuals${backend === "webgl" ? "?forceWebgl=1" : ""}`);
    await expect(page.locator(".visual-lab__status")).toHaveText("Scene ready", {
      timeout: 45_000,
    });
    await page.getByRole("button", { name: "Black hole · L4" }).click();
    const controls = page.getByRole("region", { name: "Black hole reconstruction" });
    await expect(controls).toContainText("Schwarzschild");
    await controls.getByRole("checkbox", { name: "Animate plasma", exact: true }).uncheck();
    const capture = (path?: string) =>
      page.screenshot({ path, clip: { x: 0, y: 100, width: 450, height: 400 } });
    // Allow the GPU to compile and finish an actual frame before sampling.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    const lensed = await capture(`/tmp/space-travel-black-hole/sgr-a-${backend}.png`);
    await controls.getByRole("checkbox", { name: "Gravitational lensing", exact: true }).uncheck();
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    const unlensed = await capture();
    expect(lensed.equals(unlensed), "lensing must change rendered pixels").toBe(false);
    await controls.getByRole("checkbox", { name: "Gravitational lensing", exact: true }).check();
    await controls.getByRole("combobox", { name: "Accretion flow" }).selectOption("thin");
    await controls.getByRole("button", { name: "Oblique · 65°", exact: true }).click();
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    const oblique = await capture(`/tmp/space-travel-black-hole/sgr-a-thin-${backend}.png`);
    expect(lensed.equals(oblique), "flow and inclination must change rendered pixels").toBe(false);
    await controls.getByRole("button", { name: "Edge-on · 90°", exact: true }).click();
    await controls.getByRole("button", { name: "Face-on · 0°", exact: true }).click();
    await page.getByRole("button", { name: "Solar worlds · L0", exact: false }).click();
    await expect(controls).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
