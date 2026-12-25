import { expect, test } from "@playwright/test";

for (const forceWebGL of [true, false]) {
  test(`renders readable spacecraft tails in both display modes (${forceWebGL ? "webgl" : "default"})`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.route("**/spacecraft-trail-check", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Spacecraft tails</title>",
      }),
    );
    await page.goto("/spacecraft-trail-check");
    const results = await page.evaluate(async (force) => {
      const url = "/tests/e2e/fixtures/spacecraftTrailVisibility.ts";
      return (await import(url)).sampleSpacecraftTrailVisibility(force);
    }, forceWebGL);
    expect(errors).toEqual([]);
    expect(
      results.filter(({ id }) => id === "bepicolombo").map(({ overview }) => overview),
    ).toEqual([true, false]);
    expect(results.some(({ id }) => id === "jwst")).toBe(false);
    for (const result of results)
      expect(result.brightPixels, JSON.stringify(result)).toBeGreaterThan(80);
  });
}

test("renders spacecraft tails without GPU errors during a Voyager flight", async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /shader|TSL|WebGPU|WebGL|NodeMaterial/i.test(message.text())
    ) {
      errors.push(message.text());
    }
  });
  await page.addInitScript(() => {
    localStorage.setItem(
      "space-atlas:visual-settings:v1",
      JSON.stringify({ orbit: { trailEnabled: true } }),
    );
  });
  await page.goto("/lab/solar");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Voyager 1");
  await page.getByTestId("target-voyager-1").click();
  await page.getByTestId("fly-to-target").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING VOYAGER 1", {
    timeout: 15_000,
  });
  await page.getByTestId("scale-true").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING VOYAGER 1");
  expect(errors).toEqual([]);
});
