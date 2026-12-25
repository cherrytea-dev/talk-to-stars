import { expect, test } from "@playwright/test";

test.use({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 0.75,
  video: { mode: "on", size: { width: 1440, height: 900 } },
});

test("plays the full explosion scenario to the exact reference and keeps orbit inspection in the scenario", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/solar?forceWebgl=1&target=crab-nebula&rate=0");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("crab");
  await page.getByRole("button", { name: "Replay Crab Nebula evolution", exact: true }).click();
  for (const panel of ["view", "navigator", "object", "camera", "technical", "guide"]) {
    const close = page.getByTestId(`close-panel-${panel}`);
    if (await close.count()) await close.click();
  }
  const timeline = page.getByRole("slider", { name: "Replay timeline" });
  await expect(timeline).toHaveAttribute("aria-valuetext", /^2016-11-26/, { timeout: 100_000 });
  await expect(page.getByTestId("toggle-time")).toContainText("Play");
  await expect(page.getByRole("button", { name: "SITELLE reference" })).toHaveAttribute(
    "aria-current",
    "step",
  );
  await expect(
    page.getByRole("status", { name: "Current atlas level", exact: true }),
  ).toContainText("L2");
  await page.screenshot({ path: "/tmp/space-travel-crab/evolution-complete.png" });
  await page.getByTestId("panel-menu").click();
  await page.getByTestId("toggle-panel-camera").click();
  await page.getByTestId("panel-menu").click();
  await page.getByTestId("orbit-target").click();
  await expect(timeline).toBeVisible();
  await expect(timeline).toHaveAttribute("aria-valuetext", /^2016-11-26/);
  await page.getByTestId("panel-menu").click();
  await page.getByTestId("toggle-panel-navigator").click();
  await page.getByTestId("panel-menu").click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("");
  await page.getByRole("tab", { name: "L2 Remnant structure", exact: true }).click();
  const navigator = page.getByRole("complementary", { name: "Space navigator" });
  await expect(navigator).toContainText("Crab Nebula · Remnant structure");
  await expect(navigator.getByTestId("target-earth")).toHaveCount(0);
  expect(errors).toEqual([]);
  const video = page.video();
  await page.close();
  await video?.saveAs("/tmp/space-travel-crab/evolution-complete.webm");
});
