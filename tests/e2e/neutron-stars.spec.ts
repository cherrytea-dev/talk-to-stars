import { expect, test } from "@playwright/test";

test("flies to a catalogued pulsar, changes display mode and restores the selected remnant", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 45_000 });
  await page.getByRole("tab", { name: "L3 Stellar neighbourhood" }).click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("B0531+21");
  await page.getByRole("button", { name: "Fly to Crab Pulsar", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toContainText("Crab Pulsar", {
    timeout: 30_000,
  });
  await expect(page.getByTestId("neutron-star-display")).toContainText("3.00 s per turn");
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Compact Object Vicinity (L1)", {
    timeout: 60_000,
  });
  await page.screenshot({ path: test.info().outputPath("neutron-star-visual.png") });
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await expect(page.getByTestId("neutron-star-display")).toContainText("catalogue period");
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("target")).toBe("atnf:J0534+2200");
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 45_000 });
  await expect(page.getByTestId("selected-target")).toContainText("Crab Pulsar");
  await expect(page.getByTestId("neutron-star-display")).toContainText("catalogue period");
  expect(errors).toEqual([]);
});

test("switches the J0030 surface band independently of size mode", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 45_000 });
  await page.getByRole("tab", { name: "L3 Stellar neighbourhood" }).click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("J0030+0451");
  await page.getByRole("button", { name: "Fly to PSR J0030+0451", exact: true }).click();
  const optical = page.getByRole("button", { name: "Visible light", exact: true });
  const xray = page.getByRole("button", { name: "X-ray model · NICER" });
  await expect(optical).toHaveAttribute("aria-pressed", "true", { timeout: 45_000 });
  await xray.click();
  await expect(xray).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await expect(xray).toHaveAttribute("aria-pressed", "true");
  await optical.click();
  await expect(optical).toHaveAttribute("aria-pressed", "true");
});
