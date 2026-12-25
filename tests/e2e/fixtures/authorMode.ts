import { test as base, type Page } from "@playwright/test";
import { AUTHOR_MODE_KEY } from "../../../src/app/authorMode";

export { expect, type Page } from "@playwright/test";

export const test = base.extend({
  storageState: async ({ baseURL }, provideState) => {
    await provideState({
      cookies: [],
      origins: [
        {
          origin: new URL(baseURL!).origin,
          localStorage: [{ name: AUTHOR_MODE_KEY, value: "on" }],
        },
      ],
    });
  },
});

export async function openTechnicalPanel(page: Page) {
  const panel = page.getByRole("complementary", { name: "Technical telemetry" });
  if (await panel.isVisible()) return;
  const menu = page.getByTestId("panel-menu");
  if ((await menu.getAttribute("aria-expanded")) !== "true") await menu.click();
  await page.getByTestId("toggle-panel-technical").click();
  await menu.click();
}
