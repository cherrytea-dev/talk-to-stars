import { expect, openTechnicalPanel, test } from "./fixtures/authorMode";

test("reports the new camera scale on the first position update after a wheel jump", async ({
  page,
}) => {
  await page.goto("/lab/solar?forceWebgl=1&p=0,0,220000&q=0,0,0,1&s=1&rate=0&target=sun");
  const level = page.getByTestId("top-bar-atlas-level");
  await openTechnicalPanel(page);
  const position = page.getByTestId("absolute-position");
  await expect(position).toHaveText("0.00 / 0.00 / 220.00k", { timeout: 30_000 });
  await expect(level).toHaveText("Stellar System (L2)", { timeout: 30_000 });

  const jump = async (deltaY: number, expected: string) => {
    const before = await position.textContent();
    await page.getByTestId("flight-canvas").locator("canvas").dispatchEvent("wheel", { deltaY });
    await page.waitForFunction(
      (previous) =>
        document.querySelector('[data-testid="absolute-position"]')?.textContent !== previous,
      before,
    );
    expect(await level.innerText()).toBe(expected);
  };

  await jump(600, "L2 → L3 · 30%");
  await jump(600, "L2 → L3 · 85%");
  await jump(600, "Stellar Neighbourhood (L3)");
  await jump(-600, "L3 → L2 · 15%");
  await jump(-600, "L3 → L2 · 70%");
  await jump(-600, "Stellar System (L2)");
});
