import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("live OpenAI translates into the real catalogue and retains results through clarification", async ({
  page,
}) => {
  test.skip(
    process.env.ATLAS_AI_LIVE !== "1",
    "Requires explicit live API opt-in and a configured project key.",
  );
  test.setTimeout(150_000);
  const pack = JSON.parse(
    readFileSync(
      new URL("../../public/catalog/query/planetary-systems-v1.json", import.meta.url),
      "utf8",
    ),
  ) as {
    systems: { catalogued_confirmed_planet_count: number | null }[];
  };
  const atLeastFive = pack.systems.filter(
    (row) =>
      row.catalogued_confirmed_planet_count !== null && row.catalogued_confirmed_planet_count >= 5,
  ).length;
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page.getByRole("button", { name: "Talk to Stars", exact: true }).click();
  const ask = async (
    message: string,
    kind: "query" | "capabilities" | "clarification" | "unsupported",
  ) => {
    await page.getByRole("textbox", { name: "Ask the catalogue" }).fill(message);
    const responsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/ai/query") && response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Send" }).click();
    const response = await responsePromise;
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.plan.kind).toBe(kind);
    return body.plan;
  };
  await ask("Привет!", "capabilities");
  const conversation = page.getByRole("log", { name: "Query conversation" });
  await expect(conversation.locator(".ai-query-content").last()).toContainText(
    "Добро пожаловать в Talk to Stars!",
  );
  await expect(conversation).toContainText("Чёрные дыры");
  await expect(conversation.getByRole("table")).toHaveCount(0);
  await ask("Что ты умеешь?", "capabilities");
  await expect(conversation.locator(".ai-query-content").last()).toContainText(
    "Сейчас могу искать",
  );
  await ask("Системы с четырьмя подтверждёнными планетами", "query");
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toContainText(
    "82 systems found",
  );
  await expect(page.getByRole("log", { name: "Query conversation" })).toContainText(
    "нашёл 82 системы",
  );
  const followup = await ask("А теперь хотя бы с пятью", "query");
  expect(followup.query.scope.snapshotId).toContain("atlas-planetary-systems@sha256:");
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toContainText(
    `${atLeastFive} systems found`,
  );
  const retained = await page
    .locator('[data-testid="query-result-count"]:visible')
    .last()
    .innerText();
  await ask("Галактики в 500 раз больше Млечного Пути", "clarification");
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toHaveText(
    retained,
  );
  await ask("По диаметру, минимум в 500 раз", "unsupported");
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toHaveText(
    retained,
  );
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
  expect(errors).toEqual([]);
  await page.screenshot({ path: "test-results/ai-catalogue-chat-live.png" });
});

test("live OpenAI queries black-hole objects, follows up and retains the table for unsupported component mass", async ({
  page,
}) => {
  test.skip(
    process.env.ATLAS_AI_LIVE !== "1",
    "Requires explicit live API opt-in and a configured project key.",
  );
  test.setTimeout(120_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 45_000 });
  await page.getByRole("tab", { name: "Queries", exact: true }).click();
  await page.getByRole("button", { name: "Run query", exact: true }).click();
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toContainText(
    "82 systems found",
  );
  const savedPlanetary = JSON.parse(new URL(page.url()).searchParams.get("catalogQuery")!);
  expect(savedPlanetary.from).toBe("systems");
  await page.getByRole("button", { name: "Talk to Stars", exact: true }).click();
  const ask = async (message: string, kind: "query" | "unsupported") => {
    await page.getByRole("textbox", { name: "Ask the catalogue" }).fill(message);
    const pending = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/ai/query") && response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Send", exact: true }).click();
    const response = await pending;
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.plan.kind).toBe(kind);
    return body.plan;
  };
  const initial = await ask("Звёздные чёрные дыры тяжелее 20 масс Солнца", "query");
  expect(initial.query.from).toBe("objects");
  expect(initial.query.scope.datasets).toEqual(["atlas-black-hole-objects"]);
  expect(initial.query.scope.snapshotId).not.toBe(savedPlanetary.scope.snapshotId);
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toHaveText(
    "2 black holes found",
  );
  const table = page.getByRole("table", { name: "Catalogue query results" }).last();
  await expect(table).toContainText("Cygnus X-1");
  await expect(table).toContainText("Gaia BH3");
  await expect(page.getByRole("log", { name: "Query conversation" })).toContainText(
    "2 чёрные дыры",
  );
  const follow = await ask("А теперь только ближе 1 кпк", "query");
  expect(follow.query.scope.snapshotId).toMatch(/^atlas-black-hole-objects@sha256:/);
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toHaveText(
    "1 black hole found",
  );
  await expect(table).toContainText("Gaia BH3");
  await expect(table).not.toContainText("Cygnus X-1");
  await ask("Покажи системы с чёрными дырами тяжелее 20 масс Солнца", "unsupported");
  await expect(page.locator('[data-testid="query-result-count"]:visible').last()).toHaveText(
    "1 black hole found",
  );
  await page
    .getByRole("complementary", { name: "Talk to Stars" })
    .screenshot({ path: "test-results/ai-black-hole-live.png" });
});
