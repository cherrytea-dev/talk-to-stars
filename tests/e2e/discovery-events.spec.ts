import { expect, test } from "@playwright/test";

test("the seven discovery events render, seek and switch observers", async ({ page }) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" && /WebGL|shader/i.test(msg.text())) errors.push(msg.text());
  });
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60000 });
  await page.getByRole("tab", { name: "Recent discoveries" }).click();
  const list = page.getByRole("region", { name: "Recent discoveries" });
  await list.getByRole("button", { name: "Discovery of the month" }).click();
  const player = page.getByRole("dialog");
  await player.getByText("Minimum", { exact: true }).click();
  await expect(player.locator("output")).toContainText("3.0% light");
  await page.keyboard.press("Escape");
  const filter = list.getByRole("button", { name: /3D events/ });
  if (await filter.count()) await filter.click();
  const cards = list.getByRole("article");
  await expect(cards).toHaveCount(7);
  for (const [i, title] of [
    "Planetary collisions",
    "Betelgeuse",
    "HD 80606 b",
    "M87*",
    "WISPIT 2",
    "C/2025 K1 (ATLAS)",
    "ASASSN-24fw",
  ].entries()) {
    await cards
      .nth(i)
      .getByRole("button", { name: "Watch event " + title, exact: true })
      .click();
    await expect(player).toHaveAccessibleName(title);
    await expect(player.getByText(/Preparing 3D|Unable to start/)).toHaveCount(0);
    const timeline = player.getByRole("slider", { name: "Event timeline" });
    await timeline.press("Home");
    await timeline.press("End");
    await expect(timeline).toHaveValue("1");
    await expect(player.getByRole("button", { name: "Play", exact: true })).toBeVisible();
    if (title === "M87*" || title === "Betelgeuse" || title === "Planetary collisions") {
      await player
        .locator(".event-stops button")
        .nth(title === "Planetary collisions" ? 2 : 1)
        .click();
      await player.screenshot({ path: test.info().outputPath("orbit-" + i + ".png") });
    }
    await player.getByRole("navigation").getByRole("button").nth(1).click();
    if (title === "M87*") {
      await expect(player.locator("output")).toContainText("4.962 c");
      await player.screenshot({ path: test.info().outputPath("jet-earth.png") });
      await player.getByRole("slider", { name: "Angle" }).press("End");
      await expect(player.locator("output")).toContainText("0.985 c");
    }
    const tour = player.getByRole("button", { name: "Fly through" });
    if (await tour.count()) {
      await tour.click();
      await expect(player.getByRole("button", { name: "Pause" })).toBeVisible();
    }
    await player.screenshot({ path: test.info().outputPath("event-" + i + ".png") });
    await page.keyboard.press("Escape");
    await expect(player).toHaveCount(0);
  }
  await list.getByRole("button", { name: "Watch event HD 80606 b", exact: true }).click();
  await player.getByRole("button", { name: "Hot phase" }).click();
  await expect(player.locator("output")).toContainText("+610 °C");
  await player.getByRole("button", { name: "Fly to Atlas" }).click();
  await expect(page.getByTestId("selected-target")).toContainText("HD 80606 b", { timeout: 20000 });
  expect(errors).toEqual([]);
});
