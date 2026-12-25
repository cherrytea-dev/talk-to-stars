// Run against the local Atlas dev server. Measure the same cached index used by FlightLab.
import { chromium } from "@playwright/test";

const browser = await chromium.launch({ channel: "chromium" });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  // Load a small same-origin resource to avoid measuring the Atlas animation loop.
  await page.goto("http://127.0.0.1:4173/favicon-atlas.svg");
  const results = await page.evaluate(async () => {
    const { GaiaScreenIndex } = await import("/src/features/stellar/gaiaScreenIndex.ts");
    let seed = 123456;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const p95 = (values) => values.toSorted((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1];
    const results = [];
    for (const count of [10000, 100000, 250000]) {
      const points = Array.from({ length: count }, (_, i) => ({
        record: [
          String(i),
          0,
          0,
          0,
          0,
          0,
          10,
          0.1,
          null,
          null,
          null,
          random() * 15,
          1,
          null,
          0,
          0,
          1,
        ],
        x: random() * 1440,
        y: random() * 900,
      }));
      const grid = new GaiaScreenIndex();
      grid.rebuild(points);
      const rebuild = [];
      for (let i = 0; i < 15; i++) {
        const start = performance.now();
        grid.rebuild(points);
        rebuild.push(performance.now() - start);
      }
      const picks = [];
      let hits = 0;
      for (let batch = 0; batch < 100; batch++) {
        const start = performance.now();
        for (let i = 0; i < 200; i++) if (grid.pick(random() * 1440, random() * 900, 8)) hits++;
        picks.push(((performance.now() - start) * 1000) / 200);
      }
      results.push({ count, rebuildP95Ms: p95(rebuild), cachedPickBatchP95Us: p95(picks), hits });
    }
    return results;
  });
  console.log(JSON.stringify({ chromium: browser.version(), results }, null, 2));
} finally {
  await browser.close();
}
