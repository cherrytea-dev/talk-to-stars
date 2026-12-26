import { expect, test } from "@playwright/test";

const atlas = "/lab/solar?forceWebgl=1&p=0,0,20&q=0,0,0,1&s=1&rate=0";

for (const [target, mass] of [
  ["ungc-ngc4945", "1.4"],
  ["ngc-4945-black-hole", "1.4"],
  ["sagittarius-a-star", "4.3"],
  ["m32-black-hole", "2.5"],
]) {
  test(`opens the shared encounter from ${target} and restores the original card`, async ({
    page,
  }) => {
    await page.goto(atlas + "&target=" + target);
    const object = page.getByRole("complementary", { name: "Selected object details" });
    const card = object.getByRole("button", { name: /Death of a star/ });
    await expect(card).toBeVisible({ timeout: 30000 });
    await expect(card).toContainText(mass + " million Suns");
    await expect(card).toContainText("1 million Suns");
    const title = await object.getByRole("heading", { level: 2 }).innerText();
    await card.click();
    const time = page.getByRole("region", { name: "Simulation time" });
    await expect(time.getByText("NGC 4945 · illustrative setting")).toBeVisible();
    await time.getByRole("button", { name: "Skip flight" }).click();
    await expect(time.getByRole("combobox", { name: "Encounter" }).getByRole("option")).toHaveCount(
      3,
    );
    await expect(page.getByText(/× tidal radius/)).toBeVisible({ timeout: 15000 });
    if (target === "sagittarius-a-star") {
      await time.getByRole("button", { name: /AT2019qiz/ }).click();
      await expect(object).toContainText("partial disruption");
      await time.getByRole("button", { name: /Compare 3 passes/ }).click();
      await expect(time.getByRole("button", { name: "Skip flight" })).toBeVisible();
    }
    await time.getByRole("button", { name: "Exit replay" }).click();
    await expect(object.getByRole("heading", { level: 2 })).toHaveText(title);
    await expect(card).toBeVisible();
  });
}

test("finds the simulation in Playable without attaching it to a stellar black hole", async ({
  page,
}) => {
  await page.goto(atlas + "&target=cygnus-x-1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await expect(page.getByRole("region", { name: "Explore phenomena" })).toHaveCount(0);
  const nav = page.getByRole("complementary", { name: "Space navigator" });
  await nav.getByRole("tab", { name: "Playable" }).click();
  await nav.getByRole("searchbox").fill("NGC 4945");
  await nav.getByRole("button", { name: "Play Death of a star" }).click();
  await expect(page.getByRole("button", { name: "Exit replay" })).toBeVisible();
});
