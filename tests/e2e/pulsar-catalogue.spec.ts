import { expect, test } from "@playwright/test";

test("keeps galactic pulsars as small points within the shared stellar source allowance", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem(
      "space-travel:panels",
      JSON.stringify({
        navigator: false,
        object: false,
        view: false,
        time: false,
        camera: false,
        guide: false,
        technical: false,
      }),
    );
  });
  await page.route("**/src/engine/rendering/FlightLab.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        `
      const pulsarAuditUpdate = FlightLab.prototype.updateStellarObjects;
      FlightLab.prototype.updateStellarObjects = function(...args) {
        window.__pulsarAudit = this;
        return pulsarAuditUpdate.apply(this, args);
      };
    `,
    });
  });
  const params = new URLSearchParams({
    forceWebgl: "1",
    p: [
      -13_956_214_655.649504,
      -24_949_378_077.63171,
      253_734_460_036.00552 + 3000 * 30_856_775.81491367,
    ].join(","),
    q: "0,0,0,1",
    s: "1",
    target: "milky-way",
    rate: "0",
  });
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 45_000 });
  const report = () =>
    page.evaluate(() => {
      const lab = (
        window as unknown as {
          __pulsarAudit: {
            pulsarCatalogueLayer: {
              visibleCount: number;
              objects: unknown[];
              mesh: { visible: boolean };
            };
            stellarSpriteLayers: { positions: unknown[] }[];
            promotedGaiaSourceIds: Set<string>;
            streamedGaiaRecords: readonly (readonly [string, ...unknown[]])[];
            stellarGalacticTransition: { toWeight: number };
          };
        }
      ).__pulsarAudit;
      return {
        points: lab.pulsarCatalogueLayer.visibleCount,
        visible: lab.pulsarCatalogueLayer.mesh.visible,
        galactic: lab.stellarGalacticTransition.toWeight,
        total:
          lab.stellarSpriteLayers.reduce((n, layer) => n + layer.positions.length, 0) +
          lab.promotedGaiaSourceIds.size +
          1 +
          lab.pulsarCatalogueLayer.objects.length +
          new Set(lab.streamedGaiaRecords.map((r) => r[0])).size,
      };
    });
  await expect.poll(async () => (await report()).points).toBeGreaterThan(100);
  await expect.poll(async () => (await report()).galactic).toBeGreaterThan(0.95);
  const result = await report();
  expect(result.visible).toBe(true);
  expect(result.total).toBeLessThanOrEqual(10_000);
  await page.screenshot({ path: test.info().outputPath("pulsar-galactic-points.png") });
  expect(errors).toEqual([]);
});
