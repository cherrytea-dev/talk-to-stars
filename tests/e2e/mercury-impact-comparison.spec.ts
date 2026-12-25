import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });

test("compares the previous and high-resolution runs at one Visual Lab playhead", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (/Shader Error|Shader compilation failed|WebGLProgram: Shader Error/i.test(message.text())) {
      errors.push(message.text());
    }
  });
  await page.addInitScript(() => localStorage.setItem("space-travel:author-mode", "on"));
  await page.goto("/lab/visuals?group=mercury-impact");

  const run = page.getByRole("combobox", { name: "Run", exact: true });
  const timeline = page.getByRole("slider", { name: "Film timeline" });
  await expect(run).toHaveValue("size");
  await expect(timeline).toBeEnabled();
  await expect(page.getByRole("img", { name: "Previous size trial viewport" })).toHaveCount(0);

  await run.selectOption("compare");
  const previous = page
    .getByRole("img", { name: "Previous size trial viewport" })
    .locator("canvas");
  const deep = page.getByRole("img", { name: "High-resolution SPH viewport" }).locator("canvas");
  await expect(page.getByText("Previous size trial · 333 frames")).toBeVisible();
  await expect(page.getByText("High-resolution SPH · 665 frames")).toBeVisible();
  await expect(timeline).toBeEnabled();
  await expect(previous).toBeVisible();
  await expect(deep).toBeVisible();
  expect((await previous.boundingBox())!.x).toBeLessThan((await deep.boundingBox())!.x);

  const renderedProgress = () =>
    Promise.all([
      previous.getAttribute("data-film-progress"),
      deep.getAttribute("data-film-progress"),
    ]);
  const compareAt = async (label: string) => {
    await page
      .getByRole("group", { name: "Film chapters" })
      .getByRole("button", { name: label, exact: true })
      .click();
    await expect
      .poll(async () => {
        const [oldPosition, newPosition] = await renderedProgress();
        const playhead = Number(await timeline.inputValue()) / 1000;
        return (
          Number(oldPosition) > 0 &&
          oldPosition === newPosition &&
          Math.abs(Number(newPosition) - playhead) < 0.00051
        );
      })
      .toBe(true);
  };
  await compareAt("+0.12 h");
  await expect(timeline).toHaveAttribute("aria-valuetext", "+0.120 h");
  const density = page.getByText("SPH density mesh · iron, olivine and basalt", { exact: true });
  await expect(density).toBeVisible();
  const startTick = Number(await timeline.inputValue());
  for (const tick of [startTick + 5, startTick + 8, startTick - 5, startTick]) {
    await timeline.fill(String(tick));
    // Both directions should keep a surface while the worker queues the exact contour.
    await expect(
      page.getByText("Reconstructing 3D surface…", { exact: true }),
    ).toHaveCount(0, { timeout: 0 });
  }
  await expect(density).toBeVisible();
  await page.getByRole("combobox", { name: "Follow", exact: true }).selectOption("second");
  await expect(page.getByRole("combobox", { name: "Follow", exact: true })).toHaveValue("second");
  const start = Number((await renderedProgress())[0]);
  await page.getByRole("button", { name: "Play film" }).click();
  await expect
    .poll(async () => Number(await timeline.inputValue()) / 1000, { timeout: 7_000 })
    .toBeGreaterThan(start + 0.04);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect
    .poll(async () => {
      const [oldPosition, newPosition] = await renderedProgress();
      return Number(oldPosition) > start && oldPosition === newPosition;
    })
    .toBe(true);

  await compareAt("Compare today");
  await expect(previous).toHaveAttribute("data-film-progress", "1.0000000");
  await expect(deep).toHaveAttribute("data-film-progress", "1.0000000");
  await expect(timeline).toHaveAttribute("aria-valuetext", "Compare today");
  await page.getByRole("combobox", { name: "Follow", exact: true }).selectOption("all");
  await expect(page.getByText("Model / observed")).toBeVisible();
  await expect(page.getByText("Venus 5,929 km · Mercury 2,526 km", { exact: true })).toBeVisible();
  await expect(page.getByText("Venus 5,963 km · Mercury 2,809 km", { exact: true })).toBeVisible();
  const screenshot = testInfo.outputPath("comparison.png");
  await page.screenshot({ path: screenshot, animations: "disabled" });
  await testInfo.attach("comparison", { path: screenshot, contentType: "image/png" });

  await run.selectOption("size");
  await expect(previous).toHaveCount(0);
  await expect(timeline).toBeEnabled();
  expect(errors).toEqual([]);
});
