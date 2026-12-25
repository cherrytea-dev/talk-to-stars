import { expect, test } from "./fixtures/authorMode";

test("Kotika landing stays isolated from the Atlas and returns with the snapshot query", async ({
  page,
}) => {
  await page.goto("/easter-eggs/kotika?target=kotika");

  await expect(page.getByRole("heading", { name: "Планета Котика" })).toBeVisible();
  await expect(page.getByLabel("Закат у уютной хижины на Планете Котика")).toBeVisible();

  await page.getByRole("button", { name: "Помахать в ответ" }).click();
  await expect(page.getByText("Котики заметили твой привет!")).toBeVisible();
  const hand = page.locator(".kotika-landing__hand-entrance");
  await expect(hand).toBeVisible();
  const hearts = page.locator(".kotika-landing__hearts span");
  await expect(hearts).toHaveCount(2);
  expect(
    await hearts.evaluateAll(
      (nodes) => new Set(nodes.map((node) => node.getBoundingClientRect().x)).size,
    ),
  ).toBe(2);
  await expect(hearts).toHaveCount(0);
  await expect(hand).toHaveCount(0);
  await page.getByRole("button", { name: "Помахать в ответ" }).click();
  await expect(hand).toBeVisible();
  await expect(hearts).toHaveCount(2);
  await expect(page).toHaveURL(/\/easter-eggs\/kotika\?target=kotika$/);

  await page.getByRole("link", { name: "Назад к звёздам" }).click();
  await expect(page).toHaveURL(/\/lab\/solar\?target=kotika$/);
  await expect(page.getByLabel("Talk to Stars interactive 3D atlas")).toBeVisible();
});
