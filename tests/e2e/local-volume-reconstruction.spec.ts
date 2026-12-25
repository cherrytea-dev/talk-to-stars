import { expect, test } from "./fixtures/authorMode";
// Full Chromium exercises the hardware GPU; the headless shell uses SwiftShader.
test.use({ channel: "chromium" });

for (const fallback of [false, true]) {
  test(`resolves Local Volume density and preserves catalogue-only geometry (${fallback ? "WebGL" : "preferred GPU"})`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    page.setDefaultTimeout(15_000);
    await page.addInitScript(() => {
      localStorage.setItem(
        "space-travel:panels",
        JSON.stringify({
          navigator: false,
          object: true,
          view: true,
          time: false,
          camera: false,
          guide: false,
          technical: true,
        }),
      );
    });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.text().includes("Gaia Sky Milky Way visual failed to load"))
        errors.push(message.text());
    });
    // Saved ICRS-derived camera state, 1.1 optical diameters outside M81.
    const params = new URLSearchParams({
      p: "-34588804860704.58,88592982369959.81,-61161024973917.03",
      q: "-0.8176431725098466,-0.31922731781992864,0,0.4791174824670117",
      s: "1",
      target: "m81-pilot",
    });
    if (fallback) params.set("forceWebgl", "1");
    await page.goto(`/lab/solar?${params}`);
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
    await expect(page.getByRole("article", { name: "Bode's Galaxy information" })).toContainText(
      "statistical 3D",
    );
    const samples = page.getByTestId("galaxy-model-sample-count");
    await expect.poll(async () => Number(await samples.innerText())).toBeGreaterThanOrEqual(32_768);
    await expect
      .poll(async () => Number(await samples.innerText()))
      .toBeLessThanOrEqual(8 * 32_768);
    // A resolved, selected M81 exposes its nucleus M81* alongside the 604 census galaxies.
    await expect(page.getByTestId("catalog-record-count")).toHaveText("605");
    const catalogueCount = await page.getByTestId("catalog-record-count").innerText();
    const visualCount = Number(await samples.innerText());
    await page.getByRole("radio", { name: "Scientific", exact: true }).click();
    await expect(samples).toHaveText("0");
    await page.getByRole("radio", { name: "Visual", exact: true }).click();
    await expect.poll(async () => Number(await samples.innerText())).toBe(visualCount);
    await page.getByRole("switch", { name: "Catalogue + reconstruction", exact: true }).click();
    await expect(samples).toHaveText("0");
    await expect(page.getByTestId("catalog-record-count")).toHaveText(catalogueCount);
    expect(errors).toEqual([]);
  });
}

test("keeps Maffei2 luminous across distant and resolved LOD from an off-axis viewpoint", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.addInitScript(() =>
    localStorage.setItem(
      "space-travel:panels",
      JSON.stringify({
        navigator: false,
        object: true,
        view: true,
        time: false,
        camera: false,
        guide: false,
        technical: true,
      }),
    ),
  );
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const params = new URLSearchParams({
    forceWebgl: "1",
    p: "31748305608503.875,66807744250928.12,-80219340873110.77",
    q: "-0.9703152835194478,-0.15025238128297885,0,0.18950586399203637",
    s: "1",
    target: "ungc-maffei2",
  });
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Maffei2", exact: true })).toBeVisible();
  await expect(page.getByTestId("catalog-record-count")).toHaveText("604");
  await expect(page.getByTestId("galaxy-model-sample-count")).toHaveText("0");
  await expect(page.getByTestId("gpu-status")).toHaveText("OK");
  params.set("p", "33216246711877.992,57327923194197.484,-56293648680720.22");
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await expect
    .poll(async () => Number(await page.getByTestId("galaxy-model-sample-count").innerText()))
    .toBeGreaterThanOrEqual(32768);
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await expect(page.getByTestId("galaxy-model-sample-count")).toHaveText("0");
  await page.getByRole("radio", { name: "Visual", exact: true }).click();
  await expect
    .poll(async () => Number(await page.getByTestId("galaxy-model-sample-count").innerText()))
    .toBeGreaterThanOrEqual(32768);
  await expect(page.getByTestId("gpu-status")).toHaveText("OK");
  expect(errors).toEqual([]);
  await page.getByRole("button", { name: "Close Technical panel", exact: true }).click();
  await page.getByRole("button", { name: "Close View panel", exact: true }).click();
  await page.screenshot({ path: test.info().outputPath("maffei2-light.png") });
});
