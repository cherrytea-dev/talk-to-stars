import { readFileSync } from "node:fs";
import { expect, test } from "./fixtures/authorMode";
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
  radialCoordinate: { distanceMpc: number };
  photometry: { apparentBMagnitude: number };
}[];

for (const target of [
  { id: "vcc-1316", distanceMpc: 16.7, morphology: "elliptical", webgl: false },
  { id: "fcc-121", distanceMpc: 20, morphology: "barred-spiral", webgl: true },
]) {
  test(`resolves ${target.id} in 3D with the shared galaxy renderer`, async ({ page }) => {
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
    const row = rows.find((row) => row.id === target.id)!;
    const ra = (row.astrometry.raDegrees * Math.PI) / 180,
      dec = (row.astrometry.decDegrees * Math.PI) / 180;
    const ob = (23.4392911 * Math.PI) / 180;
    const icrs = (ra: number, dec: number) =>
      new Vector3(
        Math.cos(dec) * Math.cos(ra),
        -Math.sin(ob) * Math.cos(dec) * Math.sin(ra) + Math.cos(ob) * Math.sin(dec),
        -Math.cos(ob) * Math.cos(dec) * Math.sin(ra) - Math.sin(ob) * Math.sin(dec),
      );
    const radial = icrs(ra, dec);
    const offset = radial
      .clone()
      .addScaledVector(icrs(ra + Math.PI / 2, 0), 0.6)
      .normalize();
    const diameter = 18_000 + Math.max(0, 13 - row.photometry.apparentBMagnitude) * 6_000;
    const position = radial
      .clone()
      .multiplyScalar(target.distanceMpc * 1e6)
      .addScaledVector(offset, diameter * 1.6)
      .multiplyScalar((3.261563777 * 9460730472580.8) / 1e6);
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), offset.negate());
    const params = new URLSearchParams({
      p: position.toArray().join(","),
      q: q.toArray().join(","),
      s: "1",
      target: target.id,
    });
    if (target.webgl) params.set("forceWebgl", "1");
    await page.goto(`/lab/solar?${params}`);
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: row.name, exact: true })).toBeVisible();
    await expect(page.getByRole("article", { name: `${row.name} information` })).toContainText(
      "statistical 3D",
    );
    const samples = page.getByTestId("galaxy-model-sample-count");
    await expect.poll(async () => Number(await samples.innerText())).toBeGreaterThanOrEqual(32768);
    await expect.poll(async () => Number(await samples.innerText())).toBeLessThanOrEqual(8 * 32768);
    await expect(page.getByTestId("gpu-status")).toContainText("OK");
    const details = page.getByTestId("object-data");
    await details.locator("summary").click();
    await expect(details).toContainText(`3D ${target.morphology}`);
    await expect(details).toContainText("Illustrative size proxy");
    await expect(details).toContainText("Sky position angle is unavailable");
    await details.locator("summary").click();
    await page.getByRole("radio", { name: "Scientific", exact: true }).click();
    await expect(samples).toHaveText("0");
    await page.getByRole("radio", { name: "Visual", exact: true }).click();
    await expect.poll(async () => Number(await samples.innerText())).toBeGreaterThanOrEqual(32768);
    await page.getByRole("switch", { name: "Catalogue + reconstruction", exact: true }).click();
    await expect(samples).toHaveText("0");
    await page.getByRole("switch", { name: "Catalogue + reconstruction", exact: true }).click();
    await expect.poll(async () => Number(await samples.innerText())).toBeGreaterThanOrEqual(32768);
    await page.getByRole("button", { name: "Close Technical panel", exact: true }).click();
    await page.getByRole("button", { name: "Close View panel", exact: true }).click();
    await page.screenshot({ path: test.info().outputPath(`${target.id}-3d.png`) });
    expect(errors).toEqual([]);
  });
}

for (const cluster of [
  {
    id: "virgo-cluster",
    name: "Virgo Cluster",
    p: "-373303939200070.25,95855665394557.06,15094080414277.93",
    q: "0.17927125191645837,0.6981607633756212,0,0.6931330079566804",
  },
  {
    id: "fornax-cluster",
    name: "Fornax Cluster",
    p: "253515408538932.78,-417989504137885.06,-190219214046829.06",
    q: "-0.4826842320409592,-0.292753499955823,0,0.825415846953913",
  },
]) {
  test(`renders the ${cluster.name} overview without a glowing area`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() =>
      localStorage.setItem(
        "space-travel:panels",
        JSON.stringify({
          navigator: false,
          object: true,
          view: false,
          time: false,
          camera: false,
          guide: false,
          technical: true,
        }),
      ),
    );
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const params = new URLSearchParams({
      forceWebgl: "1",
      p: cluster.p,
      q: cluster.q,
      s: "1",
      target: cluster.id,
    });
    await page.goto(`/lab/solar?${params}`);
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
    await expect
      .poll(async () => Number(await page.getByTestId("draw-call-count").innerText()), {
        timeout: 15_000,
      })
      .toBeGreaterThan(10);
    await expect(page.getByTestId("gpu-status")).toHaveText("OK");
    const card = page.getByRole("article", { name: `${cluster.name} information` });
    await expect(card).toContainText("no glowing area");
    await expect(card).toContainText("Catalogue member group");
    await page.getByRole("button", { name: "Close Technical panel", exact: true }).click();
    await page.screenshot({ path: test.info().outputPath(`${cluster.id}-overview.png`) });
    await expect(page.getByRole("heading", { name: cluster.name, exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  });
}
