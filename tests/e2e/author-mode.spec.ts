import { expect, test } from "@playwright/test";

test("reveals author tools through the version button and remembers the preference", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  await page.goto("/?forceWebgl=1");
  await page.evaluate(() =>
    localStorage.setItem("space-travel:panels", JSON.stringify({ technical: true })),
  );
  await page.reload();
  const menu = page.getByTestId("panel-menu");
  const version = page.getByRole("button", { name: /^Version / });
  const enable = page.getByRole("button", { name: "Enable author mode" });
  await menu.click();
  await expect(page.getByTestId("toggle-panel-technical")).toHaveCount(0);
  await expect(page.getByLabel("Technical telemetry")).toHaveCount(0);
  await expect(enable).toHaveCount(0);
  await menu.click();
  await version.click({ clickCount: 4 });
  await expect(enable).toHaveCount(0);
  await version.click();
  await enable.click();
  await expect(page.getByLabel("Technical telemetry")).toBeVisible();
  const lab = await context.newPage();
  await lab.goto("/lab/visuals?forceWebgl=1");
  await expect(lab.locator(".visual-lab")).toBeVisible();
  await page.reload();
  await menu.click();
  await page.getByRole("button", { name: "Disable author mode" }).click();
  await expect(lab.getByRole("heading", { name: "Unknown flight path" })).toBeVisible();
  await expect(page.getByLabel("Technical telemetry")).toHaveCount(0);
  for (const path of ["/lab/cosmic-web", "/lab/cosmological-survey", "/easter-eggs/kotika"]) {
    await lab.goto(path);
    await expect(lab.getByRole("heading", { name: "Unknown flight path" })).toBeVisible();
  }
});
