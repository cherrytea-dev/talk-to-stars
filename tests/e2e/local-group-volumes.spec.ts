import { readFileSync } from "node:fs";
import { expect, test } from "./fixtures/authorMode";
import { Quaternion, Vector3 } from "three";

test.use({ channel: "chromium" });

interface Row {
  id: string;
  name: string;
  astrometry: { raDegrees: number; decDegrees: number };
  radialCoordinate: { distanceParsecs: number };
  morphology: { halfLightRadiusParsecs: number | null };
}
const rows = (
  JSON.parse(
    readFileSync(
      new URL(
        "../../src/features/extragalactic/data/localGroupCatalog.snapshot.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as { records: Row[] }
).records;
const targets = [
  "mcconnachie-andromeda-i",
  "mcconnachie-sagittarius-dsph",
  "large-magellanic-cloud",
  "mcconnachie-andromeda-xviii",
];

for (const id of targets) {
  test(`shows a volume for ${id} and preserves the Scientific representation`, async ({ page }) => {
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
    const row = rows.find((row) => row.id === id);
    const ra = ((row?.astrometry.raDegrees ?? 80.89375) * Math.PI) / 180;
    const dec = ((row?.astrometry.decDegrees ?? -69.75611) * Math.PI) / 180;
    const distance = row?.radialCoordinate.distanceParsecs ?? 50_000;
    const diameter = row
      ? row.morphology.halfLightRadiusParsecs
        ? row.morphology.halfLightRadiusParsecs * 2
        : 1000
      : 14_000 / 3.261563777;
    const obliquity = (23.4392911 * Math.PI) / 180;
    const y = Math.cos(dec) * Math.sin(ra),
      z = Math.sin(dec);
    const radial = new Vector3(
      Math.cos(dec) * Math.cos(ra),
      -Math.sin(obliquity) * y + Math.cos(obliquity) * z,
      -Math.cos(obliquity) * y - Math.sin(obliquity) * z,
    );
    const camera = radial
      .clone()
      .multiplyScalar((distance + diameter * 1.1) * ((3.261563777 * 9460730472580.8) / 1e6));
    const rotation = new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), radial.negate());
    const params = new URLSearchParams({
      forceWebgl: "1",
      p: camera.toArray().join(","),
      q: rotation.toArray().join(","),
      s: "1",
      target: id,
    });
    await page.goto(`/lab/solar?${params}`);
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
    await expect(
      page.getByRole("heading", { name: row?.name ?? "Large Magellanic Cloud", exact: true }),
    ).toBeVisible();
    const samples = page.getByTestId("galaxy-model-sample-count");
    await expect.poll(async () => Number(await samples.innerText())).toBeGreaterThanOrEqual(32768);
    await expect(page.getByTestId("gpu-status")).toContainText("OK");
    await page.getByRole("radio", { name: "Scientific", exact: true }).click();
    await expect(samples).toHaveText("0");
    await page.getByRole("radio", { name: "Visual", exact: true }).click();
    await expect.poll(async () => Number(await samples.innerText())).toBeGreaterThanOrEqual(32768);
    expect(errors).toEqual([]);
  });
}
