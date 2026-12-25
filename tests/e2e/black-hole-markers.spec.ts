import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });

test("selects a compact dormant L4 marker through its larger hit target", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Independent Gaia BH1 ICRS fixture, camera looking down -Z from galactic scale.
  const ra = (262.17120816 * Math.PI) / 180;
  const dec = (-0.58109202 * Math.PI) / 180;
  const tilt = (23.4392911 * Math.PI) / 180;
  const scale = 477 * 30_856_775.813329633;
  const x = Math.cos(dec) * Math.cos(ra);
  const y = Math.cos(dec) * Math.sin(ra);
  const z = Math.sin(dec);
  const centre = [
    x * scale,
    (-Math.sin(tilt) * y + Math.cos(tilt) * z) * scale,
    -(Math.cos(tilt) * y + Math.sin(tilt) * z) * scale,
  ];
  const params = new URLSearchParams({
    forceWebgl: "1",
    p: [centre[0], centre[1], centre[2] + 50_000_000_000].join(","),
    q: "0,0,0,1",
    target: "crab-nebula",
    s: "1000",
    rate: "0",
  });
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L4");
  await page.screenshot({ path: "/tmp/space-travel-black-hole-markers/l4-overview.png" });
  const bounds = (await page.getByTestId("flight-canvas").locator("canvas").boundingBox())!;
  // 9px is outside the 4px glyph radius, inside the independent 13px hit radius.
  await page.mouse.move(bounds.x + bounds.width / 2 + 9, bounds.y + bounds.height / 2);
  await expect(page.getByRole("tooltip")).toContainText("Gaia BH1");
  await page.mouse.click(bounds.x + bounds.width / 2 + 9, bounds.y + bounds.height / 2);
  await expect(page.getByTestId("selected-target")).toContainText("Gaia BH1");
  await page.mouse.move(bounds.x + bounds.width - 20, bounds.y + 150);
  await page.screenshot({ path: "/tmp/space-travel-black-hole-markers/l4-selected.png" });
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toContainText("Gaia BH1");
  await page.getByTestId("fly-to-target").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING GAIA BH1", {
    timeout: 45_000,
  });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L1");
  expect(errors).toEqual([]);
});
