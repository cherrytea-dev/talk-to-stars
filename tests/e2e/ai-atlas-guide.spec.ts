import { expect, test } from "@playwright/test";

test("the guide offers choices and an explicit destination starts a real flight", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.route("**/api/ai/status", (route) =>
    route.fulfill({ json: { configured: true, model: "fixture", provider: "openai" } }),
  );
  await page.route("**/api/ai/query", (route) => {
    const { message } = route.request().postDataJSON();
    const plan =
      message === "Что самое красивое можешь посоветовать?"
        ? { kind: "guide", topic: "scenic" }
        : {
            kind: "destination",
            action: "visit",
            mention: "крабовую туманность",
            searchName: "Crab Nebula",
            targetType: "any",
          };
    return route.fulfill({ json: { plan } });
  });
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page
    .getByRole("tab", { name: "AI chat", exact: true })
    .or(page.getByRole("button", { name: "Talk to Stars", exact: true }))
    .click();
  const chat = page.getByRole("region", { name: "AI catalogue chat" });
  const input = chat.getByRole("textbox");
  const selected = page.getByTestId("selected-target");
  const start = await selected.innerText();
  await input.fill("Что самое красивое можешь посоветовать?");
  await input.press("Enter");
  await expect(chat.getByRole("button", { name: "Показать Saturn" })).toBeVisible();
  expect(await selected.innerText()).toBe(start);
  await input.fill("Покажи крабовую туманность");
  await input.press("Enter");
  await expect(chat.locator(".ai-query-content").last()).toContainText("Показываю Crab Nebula.", {
    timeout: 30_000,
  });
  await expect(selected).toContainText("Crab Nebula", { timeout: 30_000 });
  await expect(page.getByTestId("flight-mode")).toContainText(
    /TRAVELLING TO CRAB NEBULA|ORBITING CRAB NEBULA/i,
  );
});
