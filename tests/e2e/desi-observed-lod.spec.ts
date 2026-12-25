import { expect, test } from "@playwright/test";

test("loads the full-source DESI cells for a distant view and restores individual tracers near a beam", async ({
  page,
}) => {
  test.setTimeout(120_000);
  for (const [position, rotation, label] of [
    ["154284000000000000,0,0", "0,0.70710678,0,0.70710678", "Grouped counts"],
    [
      "-74954226532770144,-11531184193028716,-40752341276260968",
      "-0.05769436,0.50989483,0.03430220,0.85761412",
      "Individual catalogue positions",
    ],
  ]) {
    const params = new URLSearchParams({
      forceWebgl: "1",
      rate: "0",
      scale: "true",
      p: position,
      q: rotation,
      s: "1",
    });
    await page.goto(`/lab/solar?${params}`);
    await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L10", { timeout: 45_000 });
    await expect(page.getByTestId("desi-observed-detail")).toContainText(label);
    await expect(page.getByText("Luminous red galaxies (LRG)", { exact: true })).toHaveCount(0);
  }
});
