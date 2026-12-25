import { expect, test } from "@playwright/test";

for (const [planet, radiusErrors] of [
  ["TRAPPIST-1 e", "+0.013 / −0.012"],
  ["GJ 1214 b", "+0.033 / −0.031"],
]) {
  test(`reaches ${planet} and inspects its pinned evidence offline`, async ({ page }) => {
    test.setTimeout(110_000);
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      return url.hostname === "127.0.0.1" && !url.pathname.startsWith("/api/")
        ? route.continue()
        : route.abort();
    });
    await page.goto("/lab/solar?forceWebgl=1");
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 35_000 });
    await page.getByRole("tab", { name: "L3 Stellar neighbourhood", exact: true }).click();
    const search = page.getByRole("searchbox", { name: "Search objects" });
    if (planet === "GJ 1214 b") {
      await search.fill("GJ 1214");
      await page
        .getByRole("button", { name: /^Fly to GJ 1214(?: system)?$/ })
        .first()
        .click({ timeout: 15_000 });
      await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2", {
        timeout: 40_000,
      });
    }
    await search.fill(planet);
    await page.getByRole("button", { name: `Fly to ${planet}`, exact: true }).click();
    await expect(page.getByTestId("selected-target")).toContainText(planet);
    await expect(page.getByTestId("flight-mode")).toContainText("ORBITING", { timeout: 45_000 });
    await expect(page.getByTestId("top-bar-atlas-level")).toContainText(/L[12]/);
    await page.getByText("Catalogue measurements and uncertainties", { exact: true }).click();
    const card = page.getByRole("article", { name: planet + " information" });
    await expect(card).toContainText(radiusErrors);
    await expect(
      card.getByRole("link", { name: "Reference", exact: true }).first(),
    ).toHaveAttribute("href", /^https:/);
    await expect(card).toContainText(/illustrative phase/i);
  });
}

test("keeps the canonical Uranus surface on the visible mesh across display modes", async ({
  page,
}, info) => {
  test.setTimeout(100_000);
  await page.route("**/src/engine/rendering/FlightLab.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        `
      const update = FlightLab.prototype.updateSolarObjects;
      FlightLab.prototype.updateSolarObjects = function(...args) {
        const result = update.apply(this, args);
        const mesh = this.objectRuntimes.get("uranus")?.mesh;
        const image = mesh?.material.map?.image;
        window.uranusImage = image;
        window.uranusMaterial = mesh?.visible && image ? {
          mode: this.scaleMode, source: image.currentSrc || image.src, width: image.width
        } : null;
        return result;
      };
    `,
    });
  });
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 35_000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Uranus");
  await page.getByRole("button", { name: "Fly to Uranus", exact: true }).click();
  for (const [label, mode] of [
    ["Visual", "overview"],
    ["Scientific", "true"],
  ]) {
    await page.getByRole("radio", { name: label, exact: true }).click();
    await page.getByTestId("fly-to-target").click();
    await expect(page.getByTestId("flight-mode")).toContainText("ORBITING", { timeout: 35_000 });
    await expect
      .poll(() => page.evaluate(() => Reflect.get(window, "uranusMaterial")))
      .toEqual({
        mode,
        width: 2048,
        source: expect.stringMatching(/\/assets\/solar-system-scope-uranus-2k\.jpg$/),
      });
    const tones = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(Reflect.get(window, "uranusImage"), 0, 0, 64, 32);
      const data = ctx.getImageData(0, 0, 64, 32).data;
      const colours = new Set<number>();
      for (let i = 0; i < data.length; i += 4) {
        colours.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      }
      return colours.size;
    });
    expect(tones).toBeGreaterThan(1);
    await info.attach("Uranus " + label, {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  }
});

test("keeps Earth's symbol and finds Sirius B by name in Navigator", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 35_000 });
  const title = page.locator(".object-panel-title");
  const symbol = title.getByRole("link", { name: "Astronomical symbol for Earth (NASA)" });
  await expect(title.getByRole("heading", { name: "Earth", exact: true })).toBeVisible();
  await expect(symbol).toBeVisible();
  await expect(symbol).toHaveText(/^(⊕)?$/);
  await expect(symbol).toHaveCSS("text-decoration-line", "none");
  const cyan = await page.locator(".object-panel .eyebrow").first().evaluate(
    (element) => getComputedStyle(element).color,
  );
  await expect(symbol).toHaveCSS("color", cyan);
  await expect(symbol).toHaveAttribute(
    "href",
    "https://science.nasa.gov/resource/solar-system-symbols/",
  );
  const navigator = page.getByRole("complementary", { name: "Space navigator" });
  await navigator.getByRole("tab", { name: "L3 Stellar neighbourhood", exact: true }).click();
  await expect(navigator.getByText("Gaia sky region", { exact: true })).toHaveCount(0);
  await navigator.getByRole("searchbox", { name: "Search objects" }).fill("Sirius B");
  await navigator.getByRole("button", { name: "View details for Sirius B", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toHaveText("Sirius B");
  await expect(title.getByRole("link")).toHaveCount(0);
});
