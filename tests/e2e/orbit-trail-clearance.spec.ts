import { expect, test } from "@playwright/test";

for (const forceWebGL of [true, false]) {
  test(`keeps a visible orbit tail without a camera-crossing flash (${forceWebGL ? "webgl" : "default"})`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.route("**/trail-clearance-check", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Trail clearance</title>",
      }),
    );
    await page.goto("/trail-clearance-check");
    const samples = await page.evaluate(async (forceWebGL) => {
      const fixtureUrl = "/tests/e2e/fixtures/orbitTrailClearance.ts";
      const { sampleTrailCameraClearance } = await import(fixtureUrl);
      return sampleTrailCameraClearance(forceWebGL);
    }, forceWebGL);
    expect(errors).toEqual([]);
    expect(samples.originalNear, JSON.stringify(samples)).toBeGreaterThan(128 * 128 * 0.9);
    expect(samples.guardedNear, JSON.stringify(samples)).toBeLessThan(128 * 128 * 0.1);
    expect(samples.guardedFar, JSON.stringify(samples)).toBeGreaterThan(100);
    expect(samples.guardedFar).toBe(samples.originalFar);
  });
}

test("renders the restored tail through a normal L2-to-L1 Saturn flight", async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && /shader|TSL|WebGPU|WebGL|NodeMaterial/i.test(message.text()))
      errors.push(message.text());
  });
  await page.addInitScript(() => {
    localStorage.setItem(
      "space-atlas:visual-settings:v1",
      JSON.stringify({ orbit: { trailEnabled: true } }),
    );
  });
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Saturn");
  await page.getByTestId("target-saturn").click();
  await expect(page.getByTestId("selected-target")).toContainText("Saturn");
  await page.getByRole("button", { name: "Fly to Saturn", exact: true }).click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING SATURN", {
    timeout: 15_000,
  });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Planetary System (L1)");
  expect(errors).toEqual([]);
});
