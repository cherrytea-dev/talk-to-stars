import { expect, test } from "./fixtures/authorMode";

test("compares pulsar beam profiles at the same phase and camera position", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1200, height: 760 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && /shader|TSL|WebGPU|WebGL|NodeMaterial/i.test(message.text()))
      errors.push(message.text());
  });

  await page.goto("/lab/visuals?group=pulsars&forceWebgl=1");
  await expect(page.locator(".visual-lab__status")).toHaveText("Scene ready", { timeout: 60_000 });
  const panel = page.getByRole("region", { name: "Pulsar beam comparison" });
  const captureScene = async (name?: string) => {
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    );
    return page.screenshot({
      path: name ? test.info().outputPath(name + ".png") : undefined,
      clip: { x: 40, y: 110, width: 700, height: 540 },
    });
  };
  await expect(panel.getByRole("button", { name: /Patchy cone/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const patchy = await captureScene("patchy");
  await panel.getByRole("button", { name: /Core \+ cone/ }).click();
  const core = await captureScene("core-cone");
  await panel.getByRole("button", { name: /Filled beam/ }).click();
  const filled = await captureScene("filled");
  await panel.getByRole("button", { name: /Patchy cone/ }).click();
  expect((await captureScene()).equals(patchy)).toBe(true);
  expect(core.equals(filled)).toBe(false);
  expect(patchy.equals(core)).toBe(false);
  expect(patchy.equals(filled)).toBe(false);
  await panel.getByRole("button", { name: "Look down the beam" }).click();
  expect((await captureScene()).equals(patchy)).toBe(false);
  await panel.getByRole("button", { name: "Side view" }).click();
  await panel.getByRole("button", { name: /Core \+ cone/ }).click();
  expect((await captureScene()).equals(core)).toBe(true);
  await panel.getByRole("checkbox", { name: "Rotate pulsar" }).check();
  expect((await captureScene()).equals(core)).toBe(false);
  expect(errors).toEqual([]);
});
