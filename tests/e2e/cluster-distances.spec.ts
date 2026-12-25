import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { Quaternion, Vector3 } from "three";

test.use({ channel: "chromium" });
const rows = JSON.parse(
  readFileSync(
    new URL(
      "../../src/features/extragalactic/data/clusterScaleCatalog.snapshot.json",
      import.meta.url,
    ),
    "utf8",
  ),
).records as {
  id: string;
  name: string;
  astrometry: { raDegrees: number; decDegrees: number };
}[];

for (const target of [
  { id: "vcc-1316", distanceMpc: 16.7, uncertaintyKpc: 600 },
  { id: "fcc-213", distanceMpc: 20.9, uncertaintyKpc: 900 },
  { id: "vcc-92", distanceMpc: 16.5, uncertaintyKpc: null },
]) {
  test(`uses the published cluster distance or disclosed fallback for ${target.id}`, async ({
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
          camera: true,
          guide: false,
          technical: false,
        }),
      ),
    );
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const row = rows.find((row) => row.id === target.id)!;
    const ra = (row.astrometry.raDegrees * Math.PI) / 180,
      dec = (row.astrometry.decDegrees * Math.PI) / 180;
    const ob = (23.4392911 * Math.PI) / 180,
      y = Math.cos(dec) * Math.sin(ra),
      z = Math.sin(dec);
    const direction = new Vector3(
      Math.cos(dec) * Math.cos(ra),
      -Math.sin(ob) * y + Math.cos(ob) * z,
      -Math.cos(ob) * y - Math.sin(ob) * z,
    );
    const position = direction
      .clone()
      .multiplyScalar((target.distanceMpc + 1) * 1e6 * ((3.261563777 * 9460730472580.8) / 1e6));
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), direction.negate());
    const params = new URLSearchParams({
      forceWebgl: "1",
      p: position.toArray().join(","),
      q: q.toArray().join(","),
      s: "1",
      target: target.id,
    });
    await page.goto(`/lab/solar?${params}`);
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: row.name, exact: true })).toBeVisible();
    const card = page.getByRole("article", { name: `${row.name} information` });
    const cameraDistance = page.locator(".object-panel-heading output");
    await expect(cameraDistance).toHaveText("3261563.78 ly");
    await expect(page.locator(".object-panel-heading")).toContainText(
      target.uncertaintyKpc == null ? "CLUSTER MEAN DISTANCE" : "INDIVIDUAL SBF DISTANCE",
    );
    if (target.uncertaintyKpc != null) {
      await expect(card).toContainText("published individual SBF distance");
      await expect(card).toContainText(`${target.distanceMpc.toFixed(2)} ±`);
      await expect(card).toContainText(`${target.uncertaintyKpc} kpc`);
    } else {
      await expect(card).toContainText("cluster mean");
      await expect(card).toContainText("NGVS q3");
      await expect(card).not.toContainText("Distance uncertainty");
    }
    await page.getByRole("radio", { name: "Scientific", exact: true }).click();
    await expect(card).toContainText(
      target.uncertaintyKpc == null ? "cluster mean" : "published individual SBF distance",
    );
    await page.getByRole("radio", { name: "Visual", exact: true }).click();
    await expect(cameraDistance).toHaveText("3261563.78 ly");
    if (target.id === "vcc-1316") {
      const details = page.getByTestId("object-data");
      await details.locator("summary").click();
      await expect(details).toContainText("0.15 mag calibration systematic");
      await expect(details).toContainText("not averaged");
      await details.locator("summary").click();
      await page.getByTestId("fly-to-target").click();
      await expect(page.getByTestId("flight-mode")).toContainText(
        `ORBITING ${row.name.toUpperCase()}`,
        { timeout: 20_000 },
      );
      expect(parseFloat(await cameraDistance.innerText())).toBeLessThan(500_000);
      await page.screenshot({ path: test.info().outputPath("m87-distance.png") });
    }
    expect(errors).toEqual([]);
  });
}
