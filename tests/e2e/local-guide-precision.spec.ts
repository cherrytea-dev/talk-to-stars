import { expect, test } from "@playwright/test";

for (const forceWebGL of [true, false]) {
  test(`keeps cubes, orbits and pulsing cursors stable while circling (${forceWebGL ? "WebGL" : "default"})`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/tests/e2e/fixtures/local-guide-precision.html");
    await page.waitForFunction(() => "compareGuideFrames" in window);
    const results = await page.evaluate(async (force) => {
      const fixture = window as unknown as {
        compareGuideFrames(force: boolean): Promise<
          Array<{
            name: string;
            size: number;
            maximumChangedPixels: number;
            maximumMeanError: number;
            minimumVisiblePixels: number;
          }>
        >;
      };
      return fixture.compareGuideFrames(force);
    }, forceWebGL);
    for (const result of results) {
      // An almost end-on separation line covers only a few pixels.
      expect(result.minimumVisiblePixels, JSON.stringify(result)).toBeGreaterThan(
        result.name === "separation" ? 3 : 30,
      );
      expect(result.maximumChangedPixels, JSON.stringify(result)).toBeLessThan(20);
      expect(result.maximumMeanError, JSON.stringify(result)).toBeLessThan(0.05);
    }
    expect(errors).toEqual([]);
  });
}
