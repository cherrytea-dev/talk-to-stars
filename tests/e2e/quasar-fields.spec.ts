import { expect, test } from "@playwright/test";

test("selects DESI records from real sky positions and preserves the spectrum identity", async ({
  page,
}) => {
  await page.route("**/viewer/jpeg-cutout?**", (route) => route.abort());
  await page.goto("/lab/quasars");
  await page.getByRole("combobox", { name: "Survey field" }).selectOption("1");
  const target = page.getByRole("combobox", { name: "Catalogue target" });
  const id = (await target.locator("option").first().innerText()).split(" ")[0];
  const chart = page.getByRole("img", { name: "Quasar sky map, DESI field 1" });
  await chart.locator("circle").first().click({ force: true });
  await expect(page.getByRole("heading", { name: id })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open observed spectrum" })).toHaveAttribute(
    "href",
    `https://www.legacysurvey.org/viewer/desi-spectrum/edr/targetid${id}`,
  );
  await expect(page.getByRole("link", { name: /Image unavailable/ })).toBeVisible();
  await target.selectOption("1");
  await expect(target).toHaveValue("1");
  await expect(page.getByRole("heading", { name: id })).toHaveCount(0);
  await expect(page.locator('a[href^="/lab/visuals"]')).toHaveCount(0);
});
