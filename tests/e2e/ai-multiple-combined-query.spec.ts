import { expect, test } from "@playwright/test";
import { validateQuerySpec } from "../../src/features/query/queryEngine";
test.use({ viewport: { width: 1100, height: 850 }, deviceScaleFactor: 1 });
for (const live of [false, true])
  test(`${live ? "live OpenAI" : "mocked provider"}: combined component count and black-hole presence return catalogue results`, async ({
    page,
  }) => {
    test.skip(live && process.env.ATLAS_AI_LIVE !== "1", "Explicit live API opt-in required.");
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    if (!live) {
      await page.route("**/api/ai/status", (route) =>
        route.fulfill({
          json: { configured: true, provider: "openai", model: "mocked-test-provider" },
        }),
      );
      await page.route("**/api/ai/query", async (route) => {
        const input = route.request().postDataJSON();
        if (input.message.includes("тяжелее")) {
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
        const query = validateQuerySpec({
          schemaVersion: 1,
          from: "multiple_systems",
          where: {
            op: "and",
            args: [
              {
                op: "eq",
                field: "component_count",
                value: input.message.includes("тремя") ? 3 : 4,
              },
              { op: "contains", field: "component_kinds", value: "black-hole" },
            ],
          },
        });
        if (input.previousQuery?.from === query.from && input.previousQuery.scope.snapshotId)
          query.scope.snapshotId = input.previousQuery.scope.snapshotId;
        await route.fulfill({ json: { plan: { kind: "query", query } } });
      });
    }
    await page.goto("/lab/solar?forceWebgl=1");
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 45_000 });
    await page.getByRole("button", { name: "Talk to Stars", exact: true }).click();
    const chat = page.getByRole("region", { name: "AI catalogue chat" });
    async function ask(message: string, kind = "query") {
      await chat.getByRole("textbox").fill(message);
      const pending = page.waitForResponse(
        (r) => r.url().endsWith("/api/ai/query") && r.request().method() === "POST",
      );
      await chat.getByRole("textbox").press("Enter");
      const response = await pending;
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.plan.kind).toBe(kind);
      return body.plan;
    }
    const first = await ask("знаем системы с 4 компонентами где один из них – черная дыра?");
    expect(first.query.from).toBe("multiple_systems");
    expect(first.query.extremum).toBeUndefined();
    await expect(chat.getByTestId("query-result-count").last()).toContainText(
      "0 multiple systems found",
    );
    await expect(chat.locator(".ai-query-content").last()).toContainText(
      "не нашёл систем с таким сочетанием условий",
    );
    await expect(chat.locator(".ai-query-content").last()).toContainText(
      "не означает, что их не существует",
    );
    const initial = JSON.parse(new URL(page.url()).searchParams.get("catalogQuery")!);
    await ask("А с тремя компонентами и чёрной дырой?");
    await expect(chat.getByTestId("query-result-count").last()).toContainText(
      "1 multiple system found",
    );
    const last = chat.getByRole("table").last();
    await expect(last).toContainText("V404");
    await expect(last.getByRole("button", { name: /^Fly to query system/ })).toBeEnabled();
    const refined = JSON.parse(new URL(page.url()).searchParams.get("catalogQuery")!);
    expect(refined.scope).toEqual(initial.scope);
    const retained = page.url();
    await ask("А если чёрная дыра тяжелее 20 солнечных масс?", "unsupported");
    expect(page.url()).toBe(retained);
    await expect(chat.getByTestId("query-result-count").last()).toContainText(
      "1 multiple system found",
    );
    expect(errors).toEqual([]);
    await page
      .getByRole("complementary", { name: "Talk to Stars" })
      .screenshot({ path: `test-results/multiple-count-type-${live ? "live" : "mocked"}.png` });
  });
