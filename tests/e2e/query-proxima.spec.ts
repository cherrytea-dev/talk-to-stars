import { expect, test } from "@playwright/test";
import { planetCountQuery } from "../../src/features/query/queryEngine";

test("opens the full Proxima identity and its planets from query results", async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const params = new URLSearchParams({
    forceWebgl: "1",
    catalogQuery: JSON.stringify(planetCountQuery(2)),
  });
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  const select = page.getByRole("button", {
    name: "Select query system Proxima Centauri",
    exact: true,
  });
  await expect(select).toBeVisible();
  await expect(select).toHaveText("Proxima Centauri");
  await expect(select).toHaveAttribute("title", "Proxima Cen");
  await page
    .getByRole("button", { name: "Fly to query system Proxima Centauri", exact: true })
    .click();
  await expect(page.getByTestId("selected-target")).toContainText("Proxima Centauri", {
    timeout: 30_000,
  });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Stellar System (L2)", {
    timeout: 45_000,
  });
  await expect(page.getByTestId("flight-mode")).toHaveText("ORBITING PROXIMA CENTAURI", {
    timeout: 45_000,
  });
  await page.screenshot({ path: "test-results/query-proxima-overview.png" });
  await page.getByRole("tab", { name: "Explore", exact: true }).click();
  await expect(page.getByTestId("target-nea:planet:proxima cen b")).toBeVisible();
  await expect(page.getByTestId("target-nea:planet:proxima cen d")).toBeVisible();
  await page.getByRole("button", { name: "Fly to Proxima Cen b", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toContainText("Proxima Cen b");
  await expect(
    page.getByRole("article", { name: "Proxima Cen b information", exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("flight-mode")).toHaveText("ORBITING PROXIMA CEN B", {
    timeout: 45_000,
  });
  await page.screenshot({ path: "test-results/query-proxima.png" });
  expect(errors).toEqual([]);
});
