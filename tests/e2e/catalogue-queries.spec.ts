import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const auditReport = JSON.parse(
  readFileSync(new URL("../../reports/query-data-audit.json", import.meta.url), "utf8"),
);

test("queries the pinned cohort in a worker, pages results, selects a system and restores a shared query", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Queries", exact: true }).click();
  await page.getByRole("button", { name: "Run query", exact: true }).click();
  await expect(page.getByTestId("query-result-count")).toContainText("82 systems found", {
    timeout: 15_000,
  });
  await expect(
    page.getByRole("table", { name: "Catalogue query results" }).getByRole("row"),
  ).toHaveCount(83);
  await page.getByLabel("Query page size").selectOption("25");
  await page.getByRole("button", { name: "Run query", exact: true }).click();
  await expect(page.getByText("1–25 of 82", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(page.getByText("26–50 of 82", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "First page", exact: true }).click();
  await page.getByTestId("close-panel-object").click();
  await page.getByRole("button", { name: "Select query system GJ 3293", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toContainText("GJ 3293", { timeout: 30_000 });
  await expect(page.getByTestId("close-panel-object")).toBeHidden();
  await page.getByRole("button", { name: "View details for GJ 3293", exact: true }).click();
  await expect(page.getByTestId("close-panel-object")).toBeVisible();
  await page.getByRole("button", { name: "Fly to query system GJ 3293", exact: true }).click();
  await expect(page.getByTestId("top-bar-atlas-level")).toHaveAttribute(
    "title",
    /nea:system:gj 3293/i,
    {
      timeout: 45_000,
    },
  );
  await page.getByRole("button", { name: "Share query", exact: true }).click();
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("catalogQuery"))
    .toContain("snapshotId");
  await page.reload();
  await expect(page.getByTestId("query-result-count")).toContainText("82 systems found", {
    timeout: 30_000,
  });
  await expect(page.getByText("1–25 of 82", { exact: true })).toBeVisible();
  await page.getByText("Sources, criteria and limitations", { exact: true }).click();
  await expect(page.getByLabel("Query page size")).toHaveValue("25");
  await expect(page.getByRole("region", { name: "Catalogue queries" })).toContainText(
    `${auditReport.systems.unresolvedBoundary} groups`,
  );
  expect(errors).toEqual([]);
  const panel = page.getByRole("region", { name: "Catalogue queries" });
  expect(await panel.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page.getByRole("complementary", { name: "Space navigator" }).evaluate((element) => {
    element.scrollTop = 0;
  });
  await page.screenshot({ path: "test-results/catalogue-queries.png" });
});

test("AU Mic keeps its query count in Object after selection and flight", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Queries", exact: true }).click();
  await page.getByRole("button", { name: "Run query", exact: true }).click();
  const select = page.getByRole("button", { name: "Select query system AU Mic", exact: true });
  const row = page.getByRole("row").filter({ has: select });
  await expect(row.getByRole("cell", { name: "4", exact: true })).toBeVisible({ timeout: 15_000 });
  const card = page.getByRole("article", { name: "AU Mic information" });
  const count = card.locator('dt:has-text("Confirmed planets") + dd');
  await select.click();
  await expect(count).toHaveText("4");
  await row.getByRole("button", { name: "Fly to query system AU Mic", exact: true }).click();
  await expect(page.getByTestId("top-bar-atlas-level")).toHaveAttribute("title", /au mic/i, {
    timeout: 45_000,
  });
  await expect(count).toHaveText("4");
});
