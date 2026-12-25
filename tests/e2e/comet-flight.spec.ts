import { expect, test } from "@playwright/test";

test("flies from L5 to a comet replay without losing the target or timeline", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(
    "/lab/solar?forceWebgl=1&p=1500000000000%2C0%2C0&q=0%2C0%2C0%2C1&s=50000000000&target=sun",
  );
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Local Galaxy Group (L5)", {
    timeout: 15_000,
  });
  const navigator = page.getByRole("complementary", { name: "Space navigator" });
  await navigator.getByRole("searchbox", { name: /^Search (saved )?objects$/ }).fill("67P");
  await navigator
    .getByTestId("target-67p")
    .getByRole("button", { name: /Replay 67P.*flyby/ })
    .click();
  await expect(page.getByRole("button", { name: "Exit replay" })).toBeVisible();
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Stellar System (L2)", {
    timeout: 20_000,
  });
  await expect(page.getByRole("button", { name: "Exit replay" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Near perihelion" })).toBeVisible();
});
