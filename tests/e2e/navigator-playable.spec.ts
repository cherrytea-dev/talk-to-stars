import { expect, test } from "@playwright/test";

test("lists and filters the objects with Navigator play actions", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  const navigator = page.getByRole("complementary", { name: "Space navigator" });
  await navigator.getByRole("tab", { name: "Playable" }).click();
  const results = navigator.locator(".navigator-search-result");
  await expect(navigator.getByTestId("target-mercury")).toBeVisible();
  await expect(navigator.getByTestId("target-jupiter")).toBeVisible();
  await expect(navigator.getByTestId("target-earth")).toHaveCount(0);
  expect(await results.count()).toBeGreaterThan(2);
  for (const result of await results.all()) {
    await expect(result.locator(".navigator-mission-button")).toHaveCount(1);
  }
  await navigator.getByRole("searchbox", { name: "Search playable objects" }).fill("Mercury");
  await expect(results).toHaveCount(1);
  await expect(navigator.getByTestId("target-mercury")).toBeVisible();
});
