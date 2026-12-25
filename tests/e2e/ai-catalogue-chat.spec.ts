import { expect, test } from "@playwright/test";
import { planetCountQuery } from "../../src/features/query/queryEngine";

test("AI chat boundary uses the real worker for results and keeps the last table on clarification or failure (mocked provider)", async ({
  page,
}) => {
  test.setTimeout(120_000);
  let configured = false;
  let fail = false;
  const contexts: unknown[] = [];
  await page.route("**/api/ai/status", (route) =>
    route.fulfill({ json: { configured, provider: "openai", model: "mocked-test-provider" } }),
  );
  await page.route("**/api/ai/query", async (route) => {
    const input = route.request().postDataJSON();
    contexts.push(input.previousQuery);
    if (fail) {
      await route.fulfill({
        status: 502,
        json: { code: "AI_UNAVAILABLE", message: "Test provider unavailable" },
      });
      return;
    }
    if (input.message.includes("500")) {
      await route.fulfill({
        json: {
          plan: {
            kind: "clarification",
            question: "Больше по диаметру или массе? Запросы по галактикам пока недоступны.",
            options: ["По диаметру"],
          },
        },
      });
      return;
    }
    if (input.message === "По диаметру") {
      await route.fulfill({
        json: {
          plan: {
            kind: "unsupported",
            reason: "Сравнение диаметров галактик пока не поддерживается.",
            alternatives: [],
          },
        },
      });
      return;
    }
    const query = planetCountQuery(
      input.message.includes("пять") ? 5 : 4,
      input.message.includes("пять") ? "gte" : "eq",
    );
    if (input.previousQuery?.scope.snapshotId)
      query.scope.snapshotId = input.previousQuery.scope.snapshotId;
    await route.fulfill({ json: { plan: { kind: "query", query } } });
  });
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  const tabs = page.getByRole("tablist", { name: "Navigator view", exact: true });
  await expect(tabs.getByRole("tab", { name: "Explore", exact: true })).toBeVisible();
  await tabs.getByRole("tab", { name: "Queries", exact: true }).click();
  await expect(page.getByRole("tablist", { name: "Query input" })).toHaveCount(0);
  await page.getByRole("button", { name: "Run query", exact: true }).click();
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toContainText(
    "82 systems found",
  );
  await page.getByRole("button", { name: "Talk to Stars", exact: true }).click();
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
  await expect(page.getByRole("region", { name: "AI catalogue chat" })).toContainText(
    "Chat is unavailable",
  );
  configured = true;
  await page.getByRole("button", { name: "Navigator", exact: true }).click();
  await page.getByRole("tab", { name: "Queries", exact: true }).click();
  await page.getByRole("button", { name: "Talk to Stars", exact: true }).click();
  const ask = async (message: string) => {
    await page.getByRole("textbox", { name: "Ask the catalogue" }).fill(message);
    await page.getByRole("button", { name: "Send" }).click();
  };
  await ask("Системы с четырьмя планетами");
  const conversation = page.getByRole("log", { name: "Query conversation" });
  const answer = conversation.locator(".ai-query-content").last();
  await expect(answer).toContainText("нашёл 82 системы");
  await expect(answer).toContainText("список может быть неполным");
  await expect(answer).not.toContainText(/Снимок|164|2026|неизвестным условием/);
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).not.toContainText(
    "unknown criteria",
  );
  const firstTrace = conversation.locator(".ai-query-trace").first();
  await expect(firstTrace).not.toHaveAttribute("open", "");
  await expect(firstTrace.getByText("NASA data retrieved", { exact: true })).not.toBeVisible();
  await firstTrace.locator("summary").first().click();
  await expect(firstTrace.getByText("NASA data retrieved", { exact: true })).toBeVisible();
  await expect(firstTrace).toContainText("164 records lacked the data");
  await expect(firstTrace).toContainText("confirmed planet count = 4");
  await firstTrace.locator("summary").first().click();
  await page
    .getByRole("complementary", { name: "Talk to Stars" })
    .screenshot({ path: "test-results/ai-catalogue-dialogue.png" });
  await ask("А теперь хотя бы пять");
  await expect.poll(() => contexts.length).toBe(2);
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).not.toContainText(
    "82 systems found",
  );
  const retained = await page
    .locator('[data-testid="query-result-count"]:visible')
    .last()
    .innerText();
  await page.getByRole("button", { name: "Navigator", exact: true }).click();
  for (const name of ["Explore", "Saved", "Queries"]) {
    await page
      .getByRole("tab", { name: name === "Saved" ? /^Saved/ : name, exact: name !== "Saved" })
      .click();
  }
  await page.getByRole("button", { name: "Talk to Stars", exact: true }).click();
  await expect(conversation.locator(".ai-query-content").first()).toHaveText(
    "Системы с четырьмя планетами",
  );
  await expect(conversation.locator("article")).toHaveCount(4);
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toHaveText(
    retained,
  );
  await ask("Галактики в 500 раз больше Млечного Пути");
  await expect(page.getByRole("button", { name: "По диаметру", exact: true })).toBeVisible();
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toHaveText(
    retained,
  );
  await page.getByRole("button", { name: "По диаметру", exact: true }).click();
  await expect(page.getByRole("log", { name: "Query conversation" })).toContainText(
    "пока не поддерживается",
  );
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toHaveText(
    retained,
  );
  fail = true;
  await ask("Системы с четырьмя планетами");
  await expect(answer).toContainText("I couldn't complete this request");
  const errorTrace = conversation.locator(".ai-query-trace").last();
  await expect(
    errorTrace.getByText("Test provider unavailable", { exact: true }),
  ).not.toBeVisible();
  await errorTrace.locator("summary").first().click();
  await expect(errorTrace.getByText("Test provider unavailable", { exact: true })).toBeVisible();
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toHaveText(
    retained,
  );
  expect(
    contexts.every((entry) =>
      Boolean((entry as { scope?: { snapshotId?: string } }).scope?.snapshotId),
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Navigator", exact: true }).click();
  await page.getByRole("tab", { name: "Queries", exact: true }).click();
  await page.getByRole("button", { name: "Run query", exact: true }).click();
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toContainText(
    "82 systems found",
  );
  await page.screenshot({ path: "test-results/ai-catalogue-chat.png" });
});

test("chat keeps results with their replies, sends on Enter and has one conversation scrollbar", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1100, height: 760 });
  const messages: string[] = [];
  await page.route("**/api/ai/status", (route) =>
    route.fulfill({
      json: { configured: true, provider: "openai", model: "mocked-test-provider" },
    }),
  );
  await page.route("**/api/ai/query", async (route) => {
    const input = route.request().postDataJSON();
    messages.push(input.message);
    if (
      input.message.includes("умеешь") ||
      input.message === "What can you do?" ||
      input.message === "Привет"
    ) {
      await route.fulfill({
        json: { plan: { kind: "capabilities", greeting: input.message === "Привет" } },
      });
      return;
    }
    const query = planetCountQuery(4, "eq", 8);
    if (input.previousQuery?.scope.snapshotId)
      query.scope.snapshotId = input.previousQuery.scope.snapshotId;
    await route.fulfill({ json: { plan: { kind: "query", query } } });
  });
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 45_000 });
  await page.getByRole("button", { name: "Talk to Stars", exact: true }).click();
  const chat = page.getByRole("region", { name: "AI catalogue chat" });
  const input = chat.getByRole("textbox", { name: "Ask the catalogue" });
  const log = chat.getByRole("log");
  await expect(input).toHaveAttribute("placeholder", "Write a message…");
  await page.screenshot({ path: "test-results/talk-to-stars-panel.png" });
  await chat.getByRole("button", { name: "What can you do?", exact: true }).click();
  await expect(log.locator(".ai-query-content").last()).toContainText("Here's what I can search:");
  await input.fill("Привет");
  await input.press("Enter");
  await expect(log.locator(".ai-query-content").last()).toContainText(
    "Добро пожаловать в Talk to Stars!",
  );
  await expect(log).toContainText("число подтверждённых планет");
  await expect(log).toContainText("Чёрные дыры");
  await expect(chat.getByRole("table")).toHaveCount(0);
  await expect(page).not.toHaveURL(/catalogQuery/);
  await input.fill("Системы");
  await input.press("Shift+Enter");
  await input.press("End");
  await input.press("a");
  expect(messages).toEqual(["What can you do?", "Привет"]);
  await expect(input).toHaveValue("Системы\na");
  await input.fill("Системы с четырьмя планетами");
  await input.press("Enter");
  await expect(chat.getByTestId("query-result-count")).toHaveText("82 systems found");
  const table = chat.getByRole("table");
  await expect(table.getByRole("row")).toHaveCount(9);
  const result = log.locator("article").filter({ has: page.getByTestId("query-result-count") });
  await expect(result).toContainText("нашёл 82 системы");
  await expect(result.getByRole("table")).toBeVisible();
  const fly = table.getByRole("button", { name: /^Fly to/ }).first();
  await expect(fly).toBeVisible();
  const insidePanel = await fly.evaluate((button) => {
    const bounds = button.getBoundingClientRect();
    const panel = button.closest("aside")!.getBoundingClientRect();
    return bounds.left >= panel.left && bounds.right <= panel.right;
  });
  expect(insidePanel).toBe(true);
  const shared = page.url();
  await result.getByRole("button", { name: "Show more", exact: true }).click();
  await expect(table.getByRole("row")).toHaveCount(17);
  expect(page.url()).toBe(shared);
  await input.fill("Что ты умеешь?");
  await input.press("Enter");
  await expect(log.locator(".ai-query-content").last()).toContainText("Сейчас могу искать");
  await expect(chat.getByRole("table")).toHaveCount(1);
  expect(page.url()).toBe(shared);
  await expect(chat).not.toContainText(
    /Connection details|gpt-4.1-mini|Connected to local backend|Ask Atlas to find/,
  );
  await expect(chat.getByRole("button", { name: "Share query" })).toHaveCount(0);
  await expect(chat).not.toContainText("1–82 of 82");
  // Opening a long trace and table must expand within the one conversation scroller.
  await result.locator(".ai-query-trace > summary").click();
  await result.getByText("Validated query", { exact: true }).click();
  const scrolls = await page
    .getByRole("complementary", { name: "Talk to Stars" })
    .evaluate((panel) =>
      [panel, ...panel.querySelectorAll<HTMLElement>("*")]
        .filter((node) => {
          const style = getComputedStyle(node);
          return (
            node.clientHeight > 0 &&
            /auto|scroll/.test(style.overflowY) &&
            node.scrollHeight > node.clientHeight + 1
          );
        })
        .map((node) => node.className),
    );
  expect(scrolls).toEqual(["ai-query-turns"]);
  await expect(result.locator(".ai-query-trace")).not.toContainText(/[а-яё]/i);
  const composer = chat.locator("form");
  const composerBox = await composer.boundingBox();
  const logBox = await log.boundingBox();
  expect(composerBox!.y).toBeGreaterThanOrEqual(logBox!.y + logBox!.height);
  await expect(input).toBeInViewport();
  await page
    .getByRole("complementary", { name: "Talk to Stars" })
    .screenshot({ path: "test-results/ai-chat-single-scroll.png" });
});
