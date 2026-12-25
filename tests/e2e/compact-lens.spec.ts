import { expect, test } from "@playwright/test";

for (const forceWebGL of [true, false]) {
  test(`co-rotates the two NICER hot regions on J0030 (${forceWebGL ? "WebGL" : "default"})`, async ({
    page,
  }) => {
    await page.goto("/tests/e2e/fixtures/local-object-precision.html");
    await page.waitForFunction(() => "sampleJ0030Surface" in window);
    const [optical, halfTurn, initial, restoredOptical] = await page.evaluate(async (force) => {
      type Region = { area: number; x: number; y: number };
      return (
        window as unknown as { sampleJ0030Surface(force: boolean): Promise<Region[][]> }
      ).sampleJ0030Surface(force);
    }, forceWebGL);
    for (const band of ["optical", "xray"]) {
      await page.locator(`canvas[data-band="${band}"]`).screenshot({
        path: test.info().outputPath(`j0030-${band}.png`),
      });
    }
    expect(optical).toEqual([]);
    expect(restoredOptical).toEqual([]);
    expect(initial).toHaveLength(2);
    expect(halfTurn).toHaveLength(2);
    expect(initial[1].area).toBeGreaterThan(initial[0].area * 2);
    for (const [i, region] of initial.entries()) {
      // Looking down the spin axis, a half-turn mirrors both centroids about the image centre.
      expect(Math.abs(region.x + halfTurn[i].x - 319)).toBeLessThan(2);
      expect(Math.abs(region.y + halfTurn[i].y - 319)).toBeLessThan(2);
      expect(Math.hypot(region.x - halfTurn[i].x, region.y - halfTurn[i].y)).toBeGreaterThan(10);
    }
  });

  test(`resolves a larger luminous neutron-star disk and bends the background (${forceWebGL ? "WebGL" : "default"})`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto("/tests/e2e/fixtures/local-object-precision.html");
    await page.waitForFunction(() => "sampleCompactLens" in window);
    const { flat, curved } = await page.evaluate(async (force) => {
      type Sample = {
        surfacePixels: number;
        reversedSkyPixels: number;
        outerFieldVisible: boolean;
      };
      return (
        window as unknown as {
          sampleCompactLens(force: boolean): Promise<{ flat: Sample; curved: Sample }>;
        }
      ).sampleCompactLens(force);
    }, forceWebGL);
    expect(errors).toEqual([]);
    expect(flat.outerFieldVisible).toBe(true);
    expect(curved.outerFieldVisible).toBe(true);
    expect(flat.surfacePixels).toBeGreaterThan(25);
    expect(curved.surfacePixels / flat.surfacePixels).toBeCloseTo(1.21, 1);
    expect(flat.reversedSkyPixels).toBe(0);
    expect(curved.reversedSkyPixels).toBeGreaterThan(2);
  });
}
