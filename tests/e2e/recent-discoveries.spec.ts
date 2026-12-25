import { expect, test } from "@playwright/test";

test("Recent discoveries opens both lens models and flies to the new systems", async ({ page }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60000 });
  await page.getByRole("tab", { name: "Recent discoveries" }).click();
  const list = page.getByRole("region", { name: "Recent discoveries" });
  await expect(list.getByRole("option")).toHaveCount(23);
  await list.getByRole("button", { name: "Explore lens" }).last().click();
  const dialog = page.getByRole("dialog", { name: "Gravitational lensing" });
  await expect(dialog).toContainText("2.5″");
  await dialog.getByRole("slider").press("End");
  await expect(dialog).toContainText("0.85");
  await dialog.getByText("MG B2016+112").click();
  await dialog.getByText("Source close-up").click();
  await expect(dialog).toContainText("175 pc");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  for (const target of ["PDS 70", "Gaia-14 AB b", "Gaia BH27", "Gaia BH4"]) {
    await list.getByRole("button", { name: "Fly to " + target, exact: true }).click();
    await expect(page.getByTestId("selected-target")).toContainText(target.replace(" AB b", ""), {
      timeout: 20000,
    });
    await expect(page.getByTestId("flight-mode")).toContainText("ORBITING", { timeout: 40000 });
    await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2", { timeout: 15000 });
    await page.screenshot({ path: test.info().outputPath(target + ".png") });
  }
  expect(errors).toEqual([]);
});
