import { expect, test } from "@playwright/test";
import { inspectAtlasScene } from "./fixtures/atlasScene";

const viewpoints = [
  ["L1", "planetary", ""],
  ["L2", "solar", "&p=0,0,220000"],
  ["L3", "stellar", "&p=0,0,4000000"],
  ["L4", "galactic", "&p=0,0,30000000000"],
  ["L5", "local-group", "&p=0,0,1500000000000"],
] as const;

test("measures cold Atlas loads and settled frames at L1–L5", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(process.env.ATLAS_PERF_BASELINE !== "1", "Opt-in performance baseline");
  test.setTimeout(240_000);
  const rows = [];
  for (const [label, expectedLevel, position] of viewpoints) {
    const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
    try {
      const page = await context.newPage();
      await inspectAtlasScene(page);
      await page.addInitScript(() => performance.setResourceTimingBufferSize(10_000));
      const started = Date.now();
      await page.goto(
        "/lab/solar?forceWebgl=1&time=2026-03-01T00:00:00.000Z&rate=0" +
          (position ? position + "&q=0,0,0,1&s=1000&target=sun" : ""),
      );
      await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 45_000 });
      await expect
        .poll(() => page.evaluate(() => window.atlasScene?.state().level))
        .toBe(expectedLevel);
      const readyMs = Date.now() - started;
      const stats = await page.evaluate(async () => {
        await new Promise((resolve) => setTimeout(resolve, 2_500));
        const frames: number[] = [];
        const drawCalls: number[] = [];
        let previous = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
        for (let frame = 0; frame < 120; frame += 1) {
          const now = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
          frames.push(now - previous);
          previous = now;
          drawCalls.push(window.atlasScene.drawCalls());
        }
        const percentile = (values: number[], fraction: number) =>
          values.toSorted((a, b) => a - b)[Math.ceil(values.length * fraction) - 1];
        const resources = [
          ...performance.getEntriesByType("navigation"),
          ...performance.getEntriesByType("resource"),
        ] as PerformanceResourceTiming[];
        const bytes = resources.reduce((sum, resource) => sum + resource.transferSize, 0);
        const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
        const { rendererBytes, gaiaRecords } = window.atlasScene.state();
        return {
          medianMs: percentile(frames, 0.5),
          p95Ms: percentile(frames, 0.95),
          medianDrawCalls: percentile(drawCalls, 0.5),
          peakDrawCalls: Math.max(...drawCalls),
          networkRequests: resources.length,
          networkBytes: bytes,
          heapBytes: heap?.usedJSHeapSize ?? null,
          rendererBytes,
          gaiaRecords,
          ...window.atlasScene.telemetry(),
        };
      });
      const row = { level: label, readyMs, ...stats };
      rows.push(row);
      console.log("ATLAS_PERF " + JSON.stringify(row));
      expect(stats.medianDrawCalls).toBeGreaterThan(0);
    } finally {
      await context.close();
    }
  }
  await info.attach("atlas-performance-baseline", {
    body: JSON.stringify({ chromium: browser.version(), rows }, null, 2),
    contentType: "application/json",
  });
});
