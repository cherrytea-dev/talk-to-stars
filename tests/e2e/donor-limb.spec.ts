import { expect, test } from "./fixtures/authorMode";

test("orbits the production V404 donor and inspects its Roche tip in the Stars group", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /shader|NodeMaterial|TSL|WebGLProgram/i.test(m.text()))
      errors.push(m.text());
  });
  await page.goto("/lab/visuals?group=stars&forceWebgl=1");
  await expect(page.locator(".visual-lab__status")).toHaveText("Scene ready", { timeout: 45_000 });
  await page.getByRole("button", { name: /V404 Cygni · donor/ }).click();
  await page.screenshot({ path: test.info().outputPath("donor-side.png") });
  await page.mouse.move(300, 240);
  await page.mouse.down();
  await page.mouse.move(435, 275, { steps: 12 });
  await page.mouse.up();
  await page.screenshot({ path: test.info().outputPath("donor-orbit.png") });
  await page.getByRole("button", { name: "Limb close-up" }).click();
  await page.screenshot({ path: test.info().outputPath("donor-tip.png") });
  expect(errors).toEqual([]);
});
