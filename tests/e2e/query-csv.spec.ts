import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("downloads the complete pinned query as CSV from its second results page", async ({
  page,
}) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30000 });
  await page.getByRole("tab", { name: "Queries", exact: true }).click();
  await page.getByLabel("Query page size").selectOption("25");
  await page.getByRole("button", { name: "Run query", exact: true }).click();
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(page.getByText("26–50 of 82", { exact: true })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export all 82 rows (CSV)" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^atlas-systems-.*\.csv$/);
  const csv = await readFile((await file.path())!, "utf8");
  const lines = csv.trimEnd().split("\r\n");
  expect(lines).toHaveLength(83);
  expect(lines[0]).toContain("catalogued_confirmed_planet_count");
  expect(new Set(lines.slice(1).map((line) => line.split(",")[0])).size).toBe(82);
});
