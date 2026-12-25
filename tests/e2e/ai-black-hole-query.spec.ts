import { expect, test } from "@playwright/test";
import {
  planetCountQuery,
  validateQuerySpec,
  type QueryPredicate,
} from "../../src/features/query/queryEngine";

test.use({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 1 });

test("object chat queries share the worker, preserve evidence, navigate and change domains (mocked provider)", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/ai/status", (route) =>
    route.fulfill({
      json: { configured: true, provider: "openai", model: "mocked-test-provider" },
    }),
  );
  const massive: QueryPredicate = {
    op: "and",
    args: [
      { op: "eq", field: "mass_class", value: "stellar-mass" },
      { op: "gt", field: "mass_solar", value: 20 },
    ],
  };
  await page.route("**/api/ai/query", async (route) => {
    const input = route.request().postDataJSON();
    if (input.message.includes("системы с ЧД")) {
      await route.fulfill({
        json: {
          plan: {
            kind: "unsupported",
            reason: "Поиск систем по массе отдельного компонента пока недоступен.",
            alternatives: [],
          },
        },
      });
      return;
    }
    const from = input.message.includes("планет") ? "systems" : "objects";
    const query =
      from === "systems"
        ? planetCountQuery(8)
        : validateQuerySpec({
            schemaVersion: 1,
            from,
            where: input.message.includes("ближе")
              ? { op: "and", args: [massive, { op: "lt", field: "distance_pc", value: 1000 }] }
              : massive,
          });
    if (input.previousQuery?.from === from && input.previousQuery.scope.snapshotId)
      query.scope.snapshotId = input.previousQuery.scope.snapshotId;
    await route.fulfill({ json: { plan: { kind: "query", query } } });
  });
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await page.getByRole("button", { name: "Talk to Stars", exact: true }).click();
  const ask = async (message: string) => {
    await page.getByRole("textbox", { name: "Ask the catalogue" }).fill(message);
    await page.getByRole("button", { name: "Send", exact: true }).click();
  };
  await ask("Звёздные чёрные дыры тяжелее 20 масс Солнца");
  const table = page.getByRole("table", { name: "Catalogue query results" }).last();
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toHaveText(
    "2 black holes found",
  );
  await expect(table.getByRole("row")).toHaveCount(3);
  await expect(table).toContainText("Cygnus X-1");
  await expect(table).toContainText("Gaia BH3");
  await expect(table.getByRole("columnheader", { name: "Planets", exact: true })).toHaveCount(0);
  const answer = page
    .getByRole("log", { name: "Query conversation" })
    .locator(".ai-query-content")
    .last();
  await expect(answer).toContainText("2 чёрные дыры");
  await expect(answer).not.toContainText("систем");
  await expect(answer).toContainText("погрешности");
  await page
    .getByRole("complementary", { name: "Talk to Stars" })
    .screenshot({ path: "test-results/ai-black-hole-compact-results.png" });
  const cygnus = table.getByRole("row").filter({ hasText: "Cygnus X-1" });
  await cygnus.getByText("Sources and measurements", { exact: true }).click();
  await expect(cygnus).toContainText("2.2 M☉");
  await expect(cygnus).toContainText("Radio parallax");
  await expect(cygnus.getByRole("link").first()).toHaveAttribute(
    "href",
    "https://arxiv.org/abs/2102.09091",
  );
  await page
    .getByRole("complementary", { name: "Talk to Stars" })
    .screenshot({ path: "test-results/ai-black-hole-table.png" });
  await cygnus.getByRole("button", { name: "Select query object Cygnus X-1", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toContainText("Cygnus X-1");
  await cygnus.getByRole("button", { name: "Fly to query object Cygnus X-1", exact: true }).click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING CYGNUS X-1", {
    timeout: 45_000,
  });
  const flyBounds = await cygnus
    .getByRole("button", { name: "Fly to query object Cygnus X-1", exact: true })
    .evaluate((button) => {
      const bounds = button.getBoundingClientRect();
      const panel = button.closest("aside")!.getBoundingClientRect();
      return bounds.left >= panel.left && bounds.right <= panel.right;
    });
  expect(flyBounds).toBe(true);
  await ask("А теперь только ближе 1 кпк");
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toHaveText(
    "1 black hole found",
  );
  await expect(table).toContainText("Gaia BH3");
  await expect(table).not.toContainText("Cygnus X-1");
  const query = JSON.parse(new URL(page.url()).searchParams.get("catalogQuery")!);
  expect(query.from).toBe("objects");
  expect(query.scope.snapshotId).toMatch(/^atlas-black-hole-objects@sha256:/);
  await ask("Покажи системы с ЧД тяжелее 20 масс Солнца");
  await expect(answer).toContainText("массе отдельного компонента");
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toHaveText(
    "1 black hole found",
  );
  await ask("Системы с восемью планетами");
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toHaveText(
    "2 systems found",
  );
  await expect(table).toContainText("Solar System");
  await expect(table.getByRole("columnheader", { name: "Planets", exact: true })).toBeVisible();
  const conversation = page.getByRole("log", { name: "Query conversation" });
  await expect(conversation.getByRole("table")).toHaveCount(3);
  // A historical object row still uses object navigation after the latest query changes domains.
  await conversation
    .getByRole("button", { name: "Select query object Cygnus X-1", exact: true })
    .click();
  await expect(page.getByTestId("selected-target")).toContainText("Cygnus X-1");
  await page.screenshot({ path: "test-results/ai-black-hole-query.png" });
  expect(errors).toEqual([]);
});
