import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1000, height: 720 }, deviceScaleFactor: 0.5 });
for (const backend of ["webgl", "default"] as const) {
  test(`resolves Sgr A* in the Atlas and preserves both display modes (${backend})`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error" && /shader|WebGL|WebGPU|TSL|NodeMaterial/.test(message.text()))
        errors.push(message.text());
    });
    const centre = [-13_956_214_655.649504, -24_949_378_077.63171, 253_734_460_036.00552];
    const params = new URLSearchParams({
      p: [centre[0], centre[1], centre[2] + 381].join(","),
      q: "0,0,0,1",
      s: "2",
      target: "sagittarius-a-star",
      hosts: "local-group,milky-way,solar-neighbourhood,sgr-a-star-system",
      rate: "0",
    });
    if (backend === "webgl") params.set("forceWebgl", "1");
    await page.goto(`/lab/solar?${params}`);
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
    await expect(page.getByTestId("flight-canvas").locator("canvas")).toHaveCount(1);
    await expect(page.getByTestId("selected-target")).toContainText("Sagittarius A*");
    const card = page.getByRole("article", { name: "Sagittarius A* information", exact: true });
    await expect(card).toContainText("Schwarzschild");
    await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L1");
    await page.screenshot({ path: `/tmp/space-travel-atlas-black-hole/atlas-${backend}.png` });
    await page.getByRole("radio", { name: "Scientific", exact: true }).click();
    await expect(card).toContainText("Schwarzschild");
    await page.getByRole("radio", { name: "Visual", exact: true }).click();
    await page.getByRole("button", { name: "Copy link", exact: true }).click();
    expect(new URL(page.url()).searchParams.get("target")).toBe("sagittarius-a-star");
    await page.reload();
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
    await expect(page.getByTestId("selected-target")).toContainText("Sagittarius A*");
    expect(errors).toEqual([]);
  });
}
