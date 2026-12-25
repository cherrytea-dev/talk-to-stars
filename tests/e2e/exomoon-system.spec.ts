import { expect, test } from "@playwright/test";

test("flies to an exomoon candidate and returns to the planetary host", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("экзолуны");
  for (const suffix of ["i", "ii", "iii"]) {
    await expect(page.getByTestId(`target-storm-58-${suffix}`)).toContainText(/Exomoon candidate/i);
  }
  await page.getByRole("button", { name: "Fly to STORM 58 i", exact: true }).click();
  const card = page.getByRole("article", { name: "STORM 58 i information" });
  await expect(card.getByRole("region", { name: "Size compared with the Moon" })).toContainText(
    "16.72× Moon diameter",
  );
  await expect(card.getByTestId("exoplanet-appearance-disclosure")).toContainText("gaseous");
  await card.getByText("Catalogue measurements and uncertainties").click();
  await expect(card.getByText(/1.2256 or 2.4512/)).toBeVisible();
  await expect(card.getByRole("button", { name: /STORM 58/ })).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Search objects" }).fill("STORM 58");
  await page.getByRole("button", { name: "Fly to STORM 58", exact: true }).click();
  const host = page.getByRole("article", { name: "STORM 58 information" });
  await expect(host).toContainText("Orion Nebula Cluster");
  await expect(host).toContainText("1,100 AU");
  await expect(host.getByRole("region", { name: "Size compared with Earth" })).toBeVisible();
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Planetary System (L1)", {
    timeout: 30_000,
  });
  const appearance = host.getByTestId("exoplanet-appearance-disclosure");
  await expect(appearance).toContainText("gaseous");
  await expect(appearance).toContainText("scarlet cloud edges");
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await expect(appearance).toContainText("Artistic surface textures are disabled");
  await page.getByRole("radio", { name: "Visual", exact: true }).click();
  await expect(appearance).toContainText("gaseous");
});
