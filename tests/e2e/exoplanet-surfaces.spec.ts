import { expect, test } from "@playwright/test";
import { inspectAtlasScene } from "./fixtures/atlasScene";
import { test as authorTest } from "./fixtures/authorMode";

test("loads an automatic exoplanet skin only in a local Visual system and preserves mode switching", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await inspectAtlasScene(page);
  const surfaces = () => page.evaluate(() => window.atlasScene.illustratedPlanets());
  const kepler = { id: "kepler-16-b-planet", asset: "sbs-lab-gaseous-05" };
  const textures: string[] = [];
  page.on("response", (response) => {
    if (response.ok() && /\/assets\/exoplanet-lab\/.*\.png/.test(response.url()))
      textures.push(response.url());
  });
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 90_000 });
  // Moons and brown dwarfs share these PNGs. Check the actual planet material.
  await page.waitForFunction(() => window.atlasScene);
  expect(await surfaces()).toEqual([]);
  for (const url of textures)
    expect(url).toMatch(/\/(barren-01|arid-02|martian-03|gaseous-05)\.png$/);
  await page.getByRole("tab", { name: "L3 Stellar neighbourhood", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search objects", exact: true }).fill("Kepler-16 b");
  await page.getByRole("button", { name: "Fly to Kepler-16 b", exact: true }).click();
  const appearance = page.getByTestId("exoplanet-appearance-disclosure");
  await expect(appearance).toContainText("Illustrative appearance · Giant", { timeout: 30_000 });
  await expect(appearance).toContainText("gaseous 05");
  await expect
    .poll(() => textures.some((url) => url.endsWith("/gaseous-05.png")), { timeout: 30_000 })
    .toBe(true);
  await expect.poll(surfaces).toContainEqual(kepler);
  const loadedCount = textures.length;
  await page.getByRole("switch", { name: "Shadows", exact: true }).uncheck();
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await expect(appearance).toContainText("Artistic surface textures are disabled");
  await expect.poll(surfaces).toEqual([]);
  await expect(page.getByTestId("selected-target")).toContainText("Kepler-16 b");
  await page.getByRole("radio", { name: "Visual", exact: true }).click();
  await expect(appearance).toContainText("gaseous 05");
  await expect.poll(surfaces).toContainEqual(kepler);
  expect(textures.length).toBe(loadedCount);
});

authorTest(
  "compares all seven TRAPPIST-1 radii and Atlas surfaces in Visual Lab",
  async ({ page }) => {
    await page.route("**/src/engine/rendering/VisualLab.ts*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          `
      const applySurfaces = VisualLab.prototype.setTrappistSurfaces;
      VisualLab.prototype.setTrappistSurfaces = function(surfaces) {
        applySurfaces.call(this, surfaces);
        window.trappistMeshes = surfaces.map(({ planet }) => {
          const mesh = this.items.get(planet.id).spinTarget;
          return { radius: mesh.geometry.parameters.radius * mesh.scale.x, textured: Boolean(mesh.material.map) };
        });
      };
    `,
      });
    });
    await page.goto("/lab/visuals?group=trappist&forceWebgl=1");
    const controls = page.getByRole("region", { name: "TRAPPIST-1 surfaces" });
    await expect(page.locator(".visual-lab__status")).toHaveText("Scene ready", {
      timeout: 60_000,
    });
    await page.getByRole("button", { name: /^TRAPPIST-1 h / }).click();
    await expect(controls).toContainText("TRAPPIST-1 h");
    for (const mode of ["visual", "scientific", "visual"]) {
      await controls.getByLabel("Surface display").selectOption(mode);
      await expect
        .poll(() => page.evaluate(() => Reflect.get(window, "trappistMeshes")))
        .toEqual(
          [1.116, 1.097, 0.788, 0.92, 1.045, 1.129, 0.755].map((radius) => ({
            radius,
            textured: mode === "visual",
          })),
        );
    }
  },
);
