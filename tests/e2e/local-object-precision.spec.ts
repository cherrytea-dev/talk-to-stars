import { expect, test } from "@playwright/test";

for (const backend of ["webgl", "default"] as const) {
  test(`keeps rotating pulsar geometry stable across coordinate frames (${backend})`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error" && /shader|WebGL|WebGPU|TSL|NodeMaterial/.test(message.text()))
        errors.push(message.text());
    });
    await page.goto("/tests/e2e/fixtures/local-object-precision.html");
    await page.waitForFunction(() => "compareLocalFrames" in window);
    const result = await page.evaluate(async (forceWebGL) => {
      const fixture = window as unknown as {
        compareLocalFrames(force: boolean): Promise<{
          maximumChangedPixels: number;
          maximumMeanError: number;
          referenceVisiblePixels: number;
          patchyCut: number[];
          scientificCut: number[];
          receiverSamples: [number, number, number];
        }>;
      };
      return fixture.compareLocalFrames(forceWebGL);
    }, backend === "webgl");
    expect(result.referenceVisiblePixels).toBeGreaterThan(500);
    expect(result.maximumChangedPixels).toBeLessThan(20);
    expect(result.maximumMeanError).toBeLessThan(0.05);
    const asymmetry = (cut: number[]) =>
      Math.max(...cut.map((value, i) => Math.abs(value - cut[cut.length - 1 - i])));
    expect(asymmetry(result.patchyCut)).toBeGreaterThan(5);
    expect(asymmetry(result.scientificCut)).toBeLessThan(3);
    const [before, peak, after] = result.receiverSamples;
    expect(peak).toBeGreaterThan(Math.max(before, after) + 0.5);
    const marker = await page.evaluate(async (forceWebGL) => {
      const fixture = window as unknown as {
        samplePulsarMarker(
          force: boolean,
        ): Promise<{
          minimum: number;
          maximum: number;
          maximumLitPixels: number;
          hidden: number;
          picked: boolean;
        }>;
      };
      return fixture.samplePulsarMarker(forceWebGL);
    }, backend === "webgl");
    expect(marker.maximum - marker.minimum).toBeGreaterThan(30);
    expect(marker.maximum).toBeGreaterThan(70);
    expect(marker.maximumLitPixels).toBeGreaterThan(0);
    expect(marker.maximumLitPixels).toBeLessThanOrEqual(9);
    expect(marker.hidden).toBe(0);
    expect(marker.picked).toBe(true);
    expect(errors).toEqual([]);
  });
}
