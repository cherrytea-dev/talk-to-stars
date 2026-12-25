import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 0.75 });
for (const action of ["fly", "replay"] as const) {
  test(`leaves the cat bonus and reaches Crab through ${action}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // Beyond the last-scattering boundary, the normal runtime enters the bonus after loading L11.
    await page.goto("/lab/solar?forceWebgl=1&rate=0&p=0,0,450000000000000000&q=0,0,0,1&s=1");
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
    await expect(page.getByTestId("l11bonus-badge")).toBeVisible({ timeout: 60_000 });
    await page.getByRole("searchbox", { name: "Search objects" }).fill("crab");
    if (action === "replay") {
      await page.getByRole("button", { name: "Replay Crab Nebula evolution", exact: true }).click();
      await expect(page.getByTestId("l11bonus-badge")).toHaveCount(0);
      const timeline = page.getByRole("slider", { name: "Replay timeline" });
      await expect(timeline).toBeVisible();
      await expect(timeline).not.toHaveValue("0", { timeout: 60_000 });
      await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2");
    } else {
      await page
        .getByTestId("target-crab-nebula")
        .getByRole("button", { name: "Fly to Crab Nebula", exact: true })
        .click();
      await expect(page.getByTestId("flight-mode")).toContainText("ORBITING CRAB NEBULA", {
        timeout: 60_000,
      });
      await expect(page.getByTestId("l11bonus-badge")).toHaveCount(0);
      await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L3");
    }
    await expect(page.getByTestId("selected-target")).toContainText("Crab Nebula");
    expect(errors).toEqual([]);
  });
}
