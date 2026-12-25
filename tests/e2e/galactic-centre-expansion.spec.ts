import { expect, test } from "@playwright/test";

test("navigates a newly imported orbit and restores an unsupported member as catalogue inspection", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await page.getByRole("tab", { name: "L3 Stellar neighbourhood" }).click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("R44");
  await page
    .getByRole("button", { name: "Fly to Sagittarius A* · S-star system", exact: true })
    .click();
  await expect(page.getByTestId("target-gc-r44")).toBeVisible({ timeout: 90_000 });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2");
  await page.getByTestId("target-gc-r44").click();
  await expect(page.getByTestId("selected-target")).toContainText("R44");
  await expect(page.getByRole("article", { name: "R44 information", exact: true })).toContainText(
    "Gillessen et al. 2017",
  );
  await page.getByRole("button", { name: "Copy link" }).click();
  expect(new URL(page.url()).searchParams.get("target")).toBe("gc-r44");
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await expect(page.getByTestId("selected-target")).toContainText("R44");
  await expect(page.getByRole("button", { name: "Fly to S111", exact: true })).toBeDisabled();
  await page.getByTestId("target-gc-s111").click();
  const information = page.getByRole("article", { name: "S111 information", exact: true });
  await expect(information).toContainText("spatial navigation unavailable");
  await expect(information).toContainText("1.092 ± 0.064");
  await expect(page.getByTestId("selected-target")).toContainText("R44");
  await page.getByRole("button", { name: "Copy link" }).click();
  expect(new URL(page.url()).searchParams.get("catalogue")).toBe("gc-s111");
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await expect(information).toContainText("1.092 ± 0.064");
  await expect(page.getByTestId("selected-target")).toContainText("R44");
  expect(errors).toEqual([]);
});
