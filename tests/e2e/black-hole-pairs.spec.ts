import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 0.5 });

test("navigates mass-unknown radio cores and restores the observed NGC 7727 pair", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("THREE.LineLoop"))
      errors.push(message.text());
  });
  await page.goto("/lab/solar");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  const search = page.getByRole("searchbox", { name: "Search objects" });
  await search.fill("0402+379");
  await page
    .getByTestId("target-bh-pair:0402+379")
    .getByText("0402+379 black-hole binary candidate", { exact: true })
    .click();
  await expect(search).toHaveValue("0402+379");
  await search.fill("");
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING", { timeout: 60_000 });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2", { timeout: 30_000 });
  await page.getByRole("button", { name: "Expand 0402+379 C1", exact: true }).click();
  await expect(page.getByTestId("target-bh-pair:0402+379:c2")).toBeVisible();
  await page.getByTestId("target-bh-pair:0402+379:c2").click();
  const candidate = page.getByRole("article", { name: "0402+379 C2 information", exact: true });
  await expect(candidate).toContainText("Individual mass");
  await expect(candidate).toContainText("Unknown");
  await expect(candidate).toContainText("Comoving radial display distance");
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  expect(new URL(page.url()).searchParams.get("hosts")?.split(",")[1]).toBe("0402+379");
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await expect(page.getByTestId("selected-target")).toContainText("0402+379 C2");
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2");
  await page.screenshot({ path: test.info().outputPath("0402-pair-scientific.png") });
  await page.getByRole("radio", { name: "Visual", exact: true }).click();

  await search.fill("NGC 7727");
  await page.getByRole("button", { name: "Fly to NGC 7727 black-hole pair", exact: true }).click();
  await search.fill("");
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING", { timeout: 60_000 });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2", {
    timeout: 30_000,
  });
  await page
    .getByRole("button", { name: "Expand NGC 7727 Nucleus 1 black hole", exact: true })
    .click();
  for (const n of [1, 2])
    await expect(page.getByTestId(`target-bh-pair:ngc-7727:nucleus-${n}`)).toBeVisible();
  await page.getByTestId("target-bh-pair:ngc-7727:nucleus-2").click();
  await expect(page.getByTestId("selected-target")).toContainText("Nucleus 2 black hole");
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  expect(new URL(page.url()).searchParams.get("hosts")?.split(",").slice(0, 2)).toEqual([
    "unassigned-galaxy-group",
    "ngc-7727",
  ]);
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await expect(page.getByTestId("selected-target")).toContainText("Nucleus 2 black hole");
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2");
  await page.screenshot({ path: test.info().outputPath("ngc7727-pair-scientific.png") });
  expect(errors).toEqual([]);
});
