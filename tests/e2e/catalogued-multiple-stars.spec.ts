import { expect, test } from "@playwright/test";

test("opens a planet-free seven-star system and restores its selected component", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30000 });
  await page.getByRole("tab", { name: "L3 Stellar neighbourhood" }).click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Castor");
  await page.getByRole("button", { name: "Fly to Castor", exact: true }).click();
  // A wide-system overview may retain an L2/L3 blend; its physical host must
  // still be Castor before a component can be selected and restored.
  await expect(page.getByTestId("top-bar-atlas-level")).toHaveAttribute("title", /07346\+3153/, {
    timeout: 60000,
  });
  const target = page.getByTestId("target-msc:07346+3153:Aa");
  await expect(target).toBeVisible();
  await target.click();
  await expect(page.getByTestId("selected-target")).toContainText("Castor Aa");
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("target")).toBe("msc:07346+3153:Aa");
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30000 });
  await expect(page.getByTestId("selected-target")).toContainText("Castor Aa");
});
