import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { planetCountQuery } from "../../src/features/query/queryEngine";

test("includes Solar System in new manual and AI searches without rewriting a saved NASA cohort", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const legacy = JSON.parse(
    readFileSync(new URL("../../public/catalog/query/exoplanets-v1.json", import.meta.url), "utf8"),
  );
  const oldQuery = planetCountQuery(8);
  oldQuery.scope = {
    mode: "local-only",
    datasets: ["nea-confirmed-exoplanets"],
    snapshotId: legacy.snapshotId,
  };
  await page.route("**/api/ai/status", (route) =>
    route.fulfill({
      json: { configured: true, provider: "openai", model: "mocked-test-provider" },
    }),
  );
  await page.route("**/api/ai/query", (route) => {
    const input = route.request().postDataJSON();
    const query = planetCountQuery(8);
    query.scope = input.previousQuery.scope;
    return route.fulfill({ json: { plan: { kind: "query", query } } });
  });
  await page.goto(
    `/lab/solar?${new URLSearchParams({ forceWebgl: "1", catalogQuery: JSON.stringify(oldQuery) })}`,
  );
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toContainText(
    "1 systems found",
  );
  await page.getByRole("button", { name: "Search all local systems", exact: true }).click();
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toContainText(
    "2 systems found",
  );
  await expect(page.getByRole("table", { name: "Catalogue query results" }).last()).toContainText(
    "Solar System",
  );
  await page.getByRole("button", { name: "Select query system Solar System", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toContainText("Sun");
  await page.getByRole("button", { name: "Talk to Stars", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Ask the catalogue" })
    .fill("Сколько систем с восемью планетами?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(
    page.getByRole("log", { name: "Query conversation" }).locator(".ai-query-content").last(),
  ).toContainText("нашёл 2 системы");
  await page.getByText("How this answer was produced", { exact: true }).click();
  await expect(page.getByRole("log", { name: "Query conversation" })).toContainText(
    "8 planets from the local Atlas catalogue",
  );
  await page.reload();
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toContainText(
    "2 systems found",
    {
      timeout: 30_000,
    },
  );
  await expect(
    page.getByRole("button", { name: "Search all local systems", exact: true }),
  ).toHaveCount(0);
});
