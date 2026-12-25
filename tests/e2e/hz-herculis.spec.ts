import { expect, test, type Page } from "@playwright/test";

import { PerspectiveCamera, Vector3 } from "three";

test("HZ Herculis shows the heated and unheated faces half an orbit apart", async ({ page }) => {
  test.setTimeout(150_000);
  const recordId = "xrb:fortin-lmxb:hzher-fa51daaa";
  // Fortin catalogue anchor in renderer units. At the two quadratures of the
  // display orbit the donor is 2.569 units behind or ahead of the barycentre.
  const anchor = [-47237885210.12202, 182261801642.82208, 106101098191.81494];
  const periodMs = 1.70016779 * 86400000;
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && /shader|TSL|NodeMaterial/i.test(message.text()))
      errors.push(message.text());
  });
  const samples: number[] = [];
  for (const phase of [0.25, 0.75]) {
    const time = new Date(Date.UTC(2000, 0, 1, 12) + periodMs * phase);
    const donorZ = anchor[2] + (phase === 0.25 ? -2.569 : 2.569);
    const eye = [anchor[0], anchor[1], donorZ + 3 * 0.6957];
    const params = new URLSearchParams({
      p: eye.join(","),
      q: "0,0,0,1",
      s: "1",
      target: recordId + ":donor",
      rate: "0",
      hosts: `local-group,milky-way,solar-neighbourhood,${recordId}:system`,
      time: time.toISOString(),
      scale: "true",
      forceWebgl: "1",
    });
    await page.goto(`/lab/solar?${params}`);
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
    await expect(page.getByTestId("selected-target")).toContainText("HZ Herculis");
    const canvas = page.getByTestId("flight-canvas").locator("canvas");
    const bounds = (await canvas.boundingBox())!;
    // Average a small patch of photosphere away from the centre reticle.
    const patch = await page.screenshot({
      clip: {
        x: bounds.x + bounds.width / 2 + 25,
        y: bounds.y + bounds.height / 2 + 20,
        width: 16,
        height: 16,
      },
    });
    samples.push(await meanPatch(page, patch));
  }
  expect(samples[1]).toBeGreaterThan(20);
  // The intrinsic photosphere stays luminous even when the X-ray source is behind it.
  expect(samples[0]).toBeGreaterThan(1.02 * samples[1]);
  expect(samples[0]).toBeLessThan(1.2 * samples[1]);
  expect(errors).toEqual([]);
});

async function meanPatch(page: Page, image: Buffer, x = 0, y = 0, size = 16, circular = false) {
  return page.evaluate(
    async ({ base64, x, y, size, circular }) => {
      const img = new Image();
      img.src = "data:image/png;base64," + base64;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, x, y, size, size, 0, 0, size, size);
      const pixels = ctx.getImageData(0, 0, size, size).data;
      let sum = 0;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const col = ((i / 4) % size) + 0.5 - size / 2;
        const row = Math.floor(i / 4 / size) + 0.5 - size / 2;
        if (circular && Math.hypot(col, row) > size / 2) continue;
        sum += pixels[i] + pixels[i + 1] + pixels[i + 2];
        count++;
      }
      return sum / (count * 3);
    },
    { base64: image.toString("base64"), x, y, size, circular },
  );
}

test("shows both X-ray cones and a visible disk-integrated pulse from HZ Herculis", async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  const params = new URLSearchParams({
    p: "-47237885207.31246,182261801645.44232,106101098196.68123",
    q: "-0.2090646129,0.2526840003,0.0560186942,0.9430295274",
    s: "1",
    hosts: "local-group,milky-way,solar-neighbourhood,xrb:fortin-lmxb:hzher-fa51daaa:system",
    target: "xrb:fortin-lmxb:hzher-fa51daaa:system",
    time: "2000-01-01T12:00:00.000Z",
    rate: "0",
    forceWebgl: "1",
  });
  await page.clock.setFixedTime(new Date(params.get("time")!));
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await page.getByTestId("time-rate").selectOption(String(1 / 86400));
  const before = await page.screenshot({ path: info.outputPath("xray-contact.png") });
  // Keep the saved oblique camera for the donor photometry.
  await page.getByTestId("toggle-time").click();
  await expect(page.getByTestId("toggle-time")).toContainText("Pause");
  await expect(page.getByTestId("time-rate")).toHaveValue(String(1 / 86400));
  await page.waitForTimeout(1600);
  await page.getByTestId("toggle-time").click();
  const after = await page.screenshot({ path: info.outputPath("xray-sweep.png") });
  await page.getByRole("button", { name: "Now", exact: true }).click();
  await expect(page.getByTestId("toggle-time")).toContainText("Play");
  await page.waitForTimeout(850);
  const reset = await page.screenshot();
  const box = (await page.getByTestId("flight-canvas").locator("canvas").boundingBox())!;
  const camera = new PerspectiveCamera(95, box.width / box.height, 0.001, 100);
  camera.quaternion.fromArray(params.get("q")!.split(",").map(Number));
  camera.position.set(0, 0, 6.2).applyQuaternion(camera.quaternion);
  camera.updateMatrixWorld();
  // The sub-pulsar point, the incoming beam and its opposite beyond the pulsar.
  for (const worldX of [-2.57 + 0.6957, -0.9, 4.9]) {
    const ndc = new Vector3(worldX, 0, 0).project(camera);
    const x = Math.round(box.x + ((ndc.x + 1) * box.width) / 2) - 2;
    const y = Math.round(box.y + ((1 - ndc.y) * box.height) / 2) - 2;
    const on = await meanPatch(page, before, x, y, 5);
    const off = await meanPatch(page, after, x, y, 5);
    if (worldX === -0.9) {
      const held = await meanPatch(page, reset, x, y, 5);
      expect(Math.abs(held - on), "Now holds the beam on the donor").toBeLessThan(6);
    }
    expect(on, `beam contact at x=${worldX}, sampled at ${x},${y}`).toBeGreaterThan(off + 8);
  }
  const donor = new Vector3(-2.57, 0, 0);
  const depth = -donor.clone().applyMatrix4(camera.matrixWorldInverse).z;
  const radius = Math.round(
    (box.height * 0.6957) / (2 * depth * Math.tan((camera.fov * Math.PI) / 360)),
  );
  const centre = donor.project(camera);
  const left = Math.round(box.x + ((centre.x + 1) * box.width) / 2) - radius;
  const top = Math.round(box.y + ((1 - centre.y) * box.height) / 2) - radius;
  const bright = await meanPatch(page, before, left, top, 2 * radius, true);
  const quiet = await meanPatch(page, after, left, top, 2 * radius, true);
  await info.attach("donor-disk-brightness", {
    body: JSON.stringify({ bright, quiet }),
    contentType: "application/json",
  });
  expect(bright).toBeGreaterThan(quiet * 1.1);
});

test("the open X-ray cone fades gradually beyond the binary", async ({ page }) => {
  test.setTimeout(90_000);
  // Look down on the orbit, with the free pole pointing to the right at the saved phase.
  const params = new URLSearchParams({
    p: "-47237885205.12202,182261801666.82208,106101098191.81494",
    q: "-0.7071067812,0,0,0.7071067812",
    s: "1",
    hosts: "local-group,milky-way,solar-neighbourhood,xrb:fortin-lmxb:hzher-fa51daaa:system",
    target: "xrb:fortin-lmxb:hzher-fa51daaa:system",
    time: "2000-01-01T12:00:00.000Z",
    rate: "0",
    forceWebgl: "1",
  });
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  const box = (await page.getByTestId("flight-canvas").locator("canvas").boundingBox())!;
  await page.getByTestId("time-rate").selectOption(String(1 / 86400));
  const aligned = await page.screenshot({ path: test.info().outputPath("extended-xray-tail.png") });
  await page.getByTestId("toggle-time").click();
  await page.waitForTimeout(1400);
  await page.getByTestId("toggle-time").click();
  const sky = await page.screenshot();
  const pixelsPerUnit = box.height / (2 * 24 * Math.tan((95 * Math.PI) / 360));
  const gains: number[] = [];
  for (const separations of [1.35, 2.15, 2.9, 3.5]) {
    const x = Math.round(box.x + box.width / 2 + (3.94 + separations * 6.51 - 5) * pixelsPerUnit);
    const y = Math.round(box.y + box.height / 2 + 3);
    gains.push((await meanPatch(page, aligned, x, y, 3)) - (await meanPatch(page, sky, x, y, 3)));
  }
  expect(gains[0]).toBeGreaterThan(gains[1] + 8);
  expect(gains[1]).toBeGreaterThan(gains[2] + 5);
  expect(gains[2]).toBeGreaterThan(1);
  expect(Math.abs(gains[3])).toBeLessThan(3);
});

for (const { title, eyeOffset, sampleX } of [
  {
    title: "the free cone remains luminous through its projected end at an oblique angle",
    eyeOffset: new Vector3(-4, 0.7, 0),
    sampleX: 3.5 * 6.51,
  },
  {
    title: "the approaching cone stays visible just outside the receiver aperture",
    eyeOffset: new Vector3(10, 1, 0), // 5.7° from the free pole at the model epoch
    sampleX: 6,
  },
]) {
  test(title, async ({ page }) => {
    test.setTimeout(90_000);
    const anchor = new Vector3(-47237885210.12202, 182261801642.82208, 106101098191.81494);
    const source = new Vector3(3.94, 0, 0);
    const eye = source.clone().add(eyeOffset);
    const camera = new PerspectiveCamera(95);
    camera.position.copy(eye);
    camera.lookAt(source);
    camera.updateMatrixWorld();
    const systemId = "xrb:fortin-lmxb:hzher-fa51daaa:system";
    const params = new URLSearchParams({
      p: anchor.add(eye).toArray().join(","),
      q: camera.quaternion.toArray().join(","),
      s: "1",
      target: systemId,
      hosts: "local-group,milky-way,solar-neighbourhood," + systemId,
      time: "2000-01-01T12:00:00.000Z",
      rate: "0",
      forceWebgl: "1",
    });
    await page.goto("/lab/solar?" + params);
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60000 });
    const box = (await page.getByTestId("flight-canvas").locator("canvas").boundingBox())!;
    camera.aspect = box.width / box.height;
    camera.updateProjectionMatrix();
    const centre = source
      .clone()
      .add(new Vector3(sampleX, 0, 0))
      .project(camera);
    const x = Math.round(box.x + ((1 + centre.x) * box.width) / 2) - 2,
      y = Math.round(box.y + ((1 - centre.y) * box.height) / 2) - 2;
    const on = await page.screenshot({ path: test.info().outputPath("beam-on.png") });
    await page.getByTestId("time-rate").selectOption(String(1 / 86400));
    await page.getByTestId("toggle-time").click();
    await page.waitForTimeout(1500);
    await page.getByTestId("toggle-time").click();
    const off = await page.screenshot();
    expect(await meanPatch(page, on, x, y, 5)).toBeGreaterThan(
      (await meanPatch(page, off, x, y, 5)) + 8,
    );
  });
}

test("starts the shared clock and visits Her X-1 from a cold catalogue search", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("HZ Herculis");
  await page
    .getByTestId("target-xrb:fortin-lmxb:hzher-fa51daaa:system")
    .getByRole("button", { name: "Play Her X-1 rotation" })
    .click();
  await expect(page.getByTestId("toggle-time")).toContainText("Pause");
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2", { timeout: 45_000 });
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING", { timeout: 45_000 });
  await expect(page.getByTestId("selected-target")).toContainText(/Her X-1|HZ Her/i);
  await expect(page.getByTestId("toggle-time")).toContainText("Pause");
});

for (const entry of [
  {
    query: "4U 1626-67",
    systemId: "xrb:fortin-lmxb:kztra-31758b88:system",
    donorId: "xrb:fortin-lmxb:kztra-31758b88:donor",
    action: "Play 4U 1626-67 rotation",
    rate: 1 / 86400,
  },
  {
    query: "Black Widow",
    systemId: "atnf:J1959+2048",
    donorId: "atnf:J1959+2048:companion",
    action: "Play Black Widow orbit",
    rate: 1 / 24,
  },
]) {
  test(`plays the irradiated pair from a cold search for ${entry.query}`, async ({ page }) => {
    test.setTimeout(100_000);
    await page.goto("/lab/solar?forceWebgl=1");
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
    if (entry.query === "4U 1626-67")
      await page.getByTestId("time-rate").selectOption(String(1 / 24));
    await page.getByRole("searchbox", { name: "Search objects" }).fill(entry.query);
    await page
      .getByTestId("target-" + entry.systemId)
      .getByRole("button", { name: entry.action })
      .click();
    await expect(page.getByTestId("toggle-time")).toContainText("Pause");
    await expect(page.getByTestId("time-rate")).toHaveValue(String(entry.rate));
    await expect(page.getByTestId("flight-mode")).toContainText("ORBITING", { timeout: 45_000 });
    await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2");
    await expect(page.getByTestId("target-" + entry.donorId)).toBeVisible();
    await page.getByRole("button", { name: "Now", exact: true }).click();
    await expect(page.getByTestId("toggle-time")).toContainText("Play");
    await page.screenshot({ path: test.info().outputPath("pair.png") });
  });
}

test("Black Widow's visible companion brightens across half its orbit", async ({ page }) => {
  test.setTimeout(100_000);
  const samples: number[] = [];
  const systemId = "atnf:J1959+2048";
  // ATNF anchor, modelled donor barycentric semimajor axis and Roche radius in display units.
  const anchor = [20132322589.853806, 28002137612.386845, 26014716583.49208];
  for (const phase of [0.25, 0.75]) {
    const donorZ = anchor[2] + (phase === 0.25 ? -1 : 1) * 1.704337;
    const time = new Date(Date.UTC(2000, 0, 1, 12) + phase * 9.17 * 3600_000);
    const params = new URLSearchParams({
      p: [anchor[0], anchor[1], donorZ + 3 * 0.174308].join(","),
      q: "0,0,0,1",
      s: "1",
      target: systemId + ":companion",
      hosts: "local-group,milky-way,solar-neighbourhood," + systemId,
      time: time.toISOString(),
      rate: "0",
      forceWebgl: "1",
    });
    await page.goto("/lab/solar?" + params);
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
    await expect(page.getByTestId("selected-target")).toContainText("companion");
    const box = (await page.getByTestId("flight-canvas").locator("canvas").boundingBox())!;
    const image = await page.screenshot({ path: test.info().outputPath("face-" + phase + ".png") });
    samples.push(
      await meanPatch(
        page,
        image,
        Math.round(box.x + box.width / 2 + 23),
        Math.round(box.y + box.height / 2 + 18),
      ),
    );
  }
  expect(samples[1]).toBeGreaterThan(20);
  expect(samples[0]).toBeGreaterThan(samples[1] * 1.15);
});

test("4U 1626-67 visibly brightens the donor disk as the beam crosses it", async ({ page }) => {
  test.setTimeout(90_000);
  const recordId = "xrb:fortin-lmxb:kztra-31758b88";
  const time = new Date(Date.UTC(2000, 0, 1, 12) + 0.25 * 0.028761575 * 86400_000);
  // At quadrature the observer sits between the donor and the pulsar, facing the heated surface.
  const params = new URLSearchParams({
    p: [
      -30824743032.785378,
      -152007743106.18323,
      149350503333.29147 - 0.270173 + 3 * 0.038191,
    ].join(","),
    q: "0,0,0,1",
    s: "1",
    target: recordId + ":donor",
    hosts: "local-group,milky-way,solar-neighbourhood," + recordId + ":system",
    time: time.toISOString(),
    rate: "0",
    forceWebgl: "1",
  });
  await page.goto("/lab/solar?" + params);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await expect(page.getByTestId("selected-target")).toContainText("donor");
  const box = (await page.getByTestId("flight-canvas").locator("canvas").boundingBox())!;
  const x = Math.round(box.x + box.width / 2),
    y = Math.round(box.y + box.height / 2);
  const on = await page.screenshot({ path: test.info().outputPath("donor-contact.png") });
  await page.getByTestId("time-rate").selectOption(String(1 / 86400));
  await page.getByTestId("toggle-time").click();
  await page.waitForTimeout(1100);
  await page.getByTestId("toggle-time").click();
  const off = await page.screenshot({ path: test.info().outputPath("donor-clear.png") });
  const atSpot =
    (await meanPatch(page, on, x + 16, y + 8, 6)) - (await meanPatch(page, off, x + 16, y + 8, 6));
  const outside =
    (await meanPatch(page, on, x + 70, y + 8, 6)) - (await meanPatch(page, off, x + 70, y + 8, 6));
  expect(atSpot).toBeGreaterThan(6);
  expect(outside).toBeGreaterThan(8);
  // The subtended half-angle of a disk viewed from three radii is asin(1/3).
  const radius = Math.round(
    (box.height * Math.tan(Math.asin(1 / 3))) / (2 * Math.tan((95 * Math.PI) / 360)),
  );
  const bright = await meanPatch(page, on, x - radius, y - radius, 2 * radius, true);
  const quiet = await meanPatch(page, off, x - radius, y - radius, 2 * radius, true);
  expect(bright).toBeGreaterThan(1.1 * quiet);
  await test.info().attach("donor-disk-brightness", {
    body: JSON.stringify({ bright, quiet }),
    contentType: "application/json",
  });
});

test("4U 1626-67 briefly lights the observer's view as its free beam crosses the camera", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const system = "xrb:fortin-lmxb:kztra-31758b88:system";
  const anchor = new Vector3(-30824743032.785378, -152007743106.18323, 149350503333.29147);
  // The free pole starts along +X, then sweeps past this sight line after 1/8 turn.
  const source = new Vector3(0.007025, 0, 0);
  const camera = new PerspectiveCamera(95);
  camera.position.copy(source).add(new Vector3(0.36, 0, -0.36));
  camera.lookAt(source);
  const params = new URLSearchParams({
    p: anchor.add(camera.position).toArray().join(","),
    q: camera.quaternion.toArray().join(","),
    s: "1",
    target: system,
    hosts: "local-group,milky-way,solar-neighbourhood," + system,
    time: "2000-01-01T12:00:00.000Z",
    rate: "0",
    forceWebgl: "1",
  });
  await page.goto("/lab/solar?" + params);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60000 });
  await page.getByTestId("time-rate").selectOption(String(1 / 86400));
  const box = (await page.getByTestId("flight-canvas").locator("canvas").boundingBox())!;
  // Sample sky above the orbital plane, away from the changing donor and both beams.
  const clip = {
    x: Math.round(box.x + box.width / 2 + 38),
    y: Math.round(box.y + box.height / 2 - 70),
    width: 16,
    height: 16,
  };
  const sample = async () => meanPatch(page, await page.screenshot({ clip }));
  const baseline = await sample();
  await page.getByTestId("toggle-time").click();
  const samples: number[] = [];
  const start = Date.now();
  do {
    samples.push(await sample());
  } while (Date.now() - start < 2600);
  await page.getByTestId("toggle-time").click();
  expect(Math.max(...samples)).toBeGreaterThan(baseline + 18);
  expect(samples.at(-1)!).toBeLessThan(baseline + 8);
});

test("View from beam shows a flash and recovery from the saved oblique Her X-1 view", async ({
  page,
}, info) => {
  test.setTimeout(100_000);
  const system = "xrb:fortin-lmxb:hzher-fa51daaa:system";
  const params = new URLSearchParams({
    p: "-47237885207.31246,182261801645.44232,106101098196.68123",
    q: "-0.2090646129,0.2526840003,0.0560186942,0.9430295274",
    s: "1",
    target: system,
    hosts: "local-group,milky-way,solar-neighbourhood," + system,
    time: "2000-01-01T12:00:00.000Z",
    rate: String(1 / 86400),
  });
  await page.goto("/lab/solar?" + params);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60000 });
  await page.getByRole("button", { name: "View from beam" }).click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING");
  await expect(page.getByTestId("toggle-time")).toContainText("Pause");
  await page.getByTestId("panel-menu").click();
  await page.getByRole("button", { name: "Hide all", exact: true }).click();
  const box = (await page.getByTestId("flight-canvas").boundingBox())!;
  const x = Math.round(box.x + box.width * 0.58);
  const y = Math.round(box.y + box.height * 0.4);
  // A sky patch well above the cones and companion samples the receiver flash only.
  const frames: { mean: number; image: Buffer }[] = [];
  const start = Date.now();
  do {
    const image = await page.screenshot();
    frames.push({ image, mean: await meanPatch(page, image, x, y) });
  } while (Date.now() - start < 7500);
  const peak = frames.reduce((a, b) => (a.mean > b.mean ? a : b));
  const quiet = frames.reduce((a, b) => (a.mean < b.mean ? a : b));
  await info.attach("beam-crossing", { body: peak.image, contentType: "image/png" });
  await info.attach("between-crossings", { body: quiet.image, contentType: "image/png" });
  // Measure the same exposure at the centre and all four edges after the vignette.
  // Normalize by the brightness headroom of each sky patch under the pale flash.
  const tintMean = (238 + 246 + 255) / 3;
  const centreExposure = (peak.mean - quiet.mean) / (tintMean - quiet.mean);
  for (const fx of [0.02, 0.96]) {
    for (const fy of [0.17, 0.95]) {
      const left = Math.round(box.x + box.width * fx);
      const top = Math.round(box.y + box.height * fy);
      const before = await meanPatch(page, quiet.image, left, top);
      const during = await meanPatch(page, peak.image, left, top);
      expect(Math.abs((during - before) / (tintMean - before) - centreExposure)).toBeLessThan(0.06);
    }
  }
  expect(peak.mean).toBeGreaterThan(quiet.mean + 30);
  expect(
    frames.some(
      (frame, i) =>
        frame.mean > quiet.mean + 30 &&
        frames.slice(i + 1).some(({ mean }) => mean < quiet.mean + 8),
    ),
  ).toBe(true);
});
