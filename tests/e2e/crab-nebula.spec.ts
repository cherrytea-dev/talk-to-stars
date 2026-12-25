import { expect, test, type Locator } from "@playwright/test";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { getReplayProgress } from "../../src/features/replay/replayTimelineLayout";

test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 0.75 });

async function seekCrabTimeline(timeline: Locator, iso: string) {
  // Crab includes both endpoints among the displayed milestones.
  const anchors = await timeline.evaluate((slider) =>
    Array.from(slider.closest(".replay-timeline")!.querySelectorAll("time"), (time) =>
      Date.parse(time.dateTime),
    ),
  );
  expect(anchors[0]).toBe(Date.parse("1054-07-04T00:00:00Z"));
  expect(anchors.at(-1)).toBe(Date.parse("2016-11-26T00:00:00Z"));
  const fraction = getReplayProgress(Date.parse(iso), anchors);
  await timeline.evaluate((element, position) => {
    const input = element as HTMLInputElement;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setValue.call(input, String(Math.round(position * Number(input.max))));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, fraction);
}

test("replays Crab evolution through the common scenario clock, seeks and restores paused links", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const startupErrors: string[] = [];
  page.on("requestfailed", (request) =>
    startupErrors.push(`${request.url()}: ${request.failure()?.errorText}`),
  );
  page.on("console", (message) => {
    if (message.type() === "error") startupErrors.push(message.text());
  });
  const expectReady = async () => {
    try {
      await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
    } catch (error) {
      throw new Error(
        `${String(error)}\nStartup: ${[...errors, ...startupErrors].join("\n")}\nBody: ${(await page.locator("body").innerText()).slice(0, 1500)}`,
        { cause: error },
      );
    }
  };
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && /shader|WebGL|WebGPU|TSL|NodeMaterial/.test(message.text()))
      errors.push(message.text());
  });
  const centre = new Vector3(6342274461.243064, -1393430202.5264003, -61370973279.76223);
  const camera = new PerspectiveCamera();
  camera.position.copy(centre).add(
    centre
      .clone()
      .normalize()
      .negate()
      .multiplyScalar(115070715.47548038 * 0.8),
  );
  camera.up.set(-0.041553401450358955, 0.9987721748467199, -0.026971421539445126);
  camera.lookAt(centre);
  const params = new URLSearchParams({
    forceWebgl: "1",
    target: "crab-nebula",
    rate: "0",
    s: "10000",
    p: camera.position.toArray().join(","),
    q: camera.quaternion.toArray().join(","),
  });
  await page.goto(`/lab/solar?${params}`);
  await expectReady();
  const date = page.getByTestId("simulation-time");
  const play = page.getByTestId("toggle-time");
  const panel = page.getByRole("region", { name: "Simulation time", exact: true });
  await date.fill("1990-06-15");
  const previousDate = await date.inputValue();
  await page.getByTestId("close-panel-time").click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("crab");
  const replay = page.getByRole("button", { name: "Replay Crab Nebula evolution", exact: true });
  const result = page.getByTestId("target-crab-nebula");
  await result.getByRole("button", { name: "Save Crab Nebula to Saved", exact: true }).click();
  const saved = result.locator(".navigator-bookmark-button");
  await expect(saved.locator("svg")).toHaveCSS(
    "fill",
    await saved.evaluate((button) => getComputedStyle(button).color),
  );
  await saved.click();
  await expect(saved.locator("svg")).toHaveCSS("fill", "rgba(0, 0, 0, 0)");
  await expect(replay).toHaveCSS("color", "rgb(255, 208, 120)");
  await expect(replay).toHaveCSS("font-weight", "700");
  await replay.click();
  const timeline = panel.getByRole("slider", { name: "Replay timeline" });
  await expect(timeline).toBeVisible();
  await expect(date).toHaveCount(0);
  await expect(page.getByTestId("time-rate")).toHaveCount(0);
  await expect(play).toContainText("Pause");
  await expect(timeline).not.toHaveValue("0", { timeout: 30_000 });
  await play.click();
  const pausedTime = await timeline.getAttribute("aria-valuetext");
  await expect(play).toHaveCSS("color", "rgb(255, 208, 120)");
  await expect(play).toHaveCSS("font-weight", "700");
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let frames = 0;
        const tick = () => (++frames >= 10 ? resolve() : requestAnimationFrame(tick));
        requestAnimationFrame(tick);
      }),
  );
  expect(await timeline.getAttribute("aria-valuetext")).toBe(pausedTime);
  const marker = (name: string) => panel.getByRole("button", { name, exact: true });
  const glare = () =>
    page
      .locator(".canvas-host")
      .evaluate((host) => Number(getComputedStyle(host, "::after").opacity));
  await marker("Flash peak").click();
  await expect.poll(glare).toBeGreaterThan(0.4);
  const peak = await glare();
  await marker("Fading flash").click();
  await expect.poll(glare).toBe(0);
  await marker("Flash peak").click();
  await expect.poll(glare).toBeCloseTo(peak, 2);
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await expect(timeline).toHaveAttribute("aria-valuetext", /^1054-07-09/);
  await play.click();
  await expect(timeline).not.toHaveAttribute("aria-valuetext", "1054-07-09 · 00:00 UTC");
  await play.click();
  for (const name of ["view", "navigator", "object", "camera", "technical", "guide"]) {
    const close = page.getByTestId(`close-panel-${name}`);
    if (await close.count()) await close.click();
  }
  for (const [milestone, name] of [
    ["Supernova", "flash"],
    ["Flash peak", "peak"],
    ["Fading flash", "afterglow"],
    ["Expanding ejecta", "ejecta"],
    ["Differential expansion", "wind"],
    ["Maturing remnant", "filaments"],
    ["SITELLE reference", "reference"],
  ]) {
    await marker(milestone).click();
    await expect(marker(milestone)).toHaveAttribute("aria-current", "step");
    await page.screenshot({ path: `/tmp/space-travel-crab/evolution-${name}.png` });
  }
  await panel.getByRole("button", { name: "Exit replay", exact: true }).click();
  await expect(date).toHaveValue(previousDate);
  await page.getByTestId("panel-menu").click();
  await page.getByTestId("toggle-panel-camera").click();
  await page.getByTestId("panel-menu").click();
  await page.getByTestId("replay-mission").click();
  await expect(timeline).not.toHaveValue("0", { timeout: 30_000 });
  await play.click();
  const earlyIso = "1535-02-03T12:00:00Z";
  await seekCrabTimeline(timeline, earlyIso);
  await expect(timeline).toHaveAttribute("aria-valuetext", /^1535-02-03/);
  const share = page.getByRole("button", { name: "Copy link", exact: true });
  await share.click();
  const earlyPosition = new Vector3().fromArray(
    new URL(page.url()).searchParams.get("p")!.split(",").map(Number),
  );
  const earlyScale = Math.pow(
    (Date.parse(earlyIso) - Date.parse("1054-07-04")) /
      (Date.parse("2016-11-26") - Date.parse("1054-07-04")),
    1.06,
  );
  await marker("SITELLE reference").click();
  await share.click();
  const latePosition = new Vector3().fromArray(
    new URL(page.url()).searchParams.get("p")!.split(",").map(Number),
  );
  // Actual assisted camera must not cancel the physical growth in the second half.
  // The catalogue anchor is sufficiently close to the expansion centre at these epochs.
  const apparentGrowth =
    earlyPosition.distanceTo(centre) / (earlyScale * latePosition.distanceTo(centre));
  expect(apparentGrowth).toBeGreaterThan(1.2);
  expect(earlyPosition.distanceTo(latePosition)).toBeLessThan(115070715.47548038 * 0.00001);
  expect(latePosition.distanceTo(centre)).toBeLessThan(115070715.47548038 * 0.13);
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Remnant Interior (L2)");
  await seekCrabTimeline(timeline, earlyIso);
  await share.click();
  expect(new URL(page.url()).searchParams.get("scenario")).toBe("crab-nebula");
  expect(new URL(page.url()).searchParams.has("crabYear")).toBe(false);
  await page.reload();
  await expectReady();
  await expect(timeline).toHaveAttribute("aria-valuetext", /^1535-02-03/);
  await expect(play).toContainText("Play");
  await expect(timeline).toBeVisible();
  await panel.getByRole("button", { name: "Exit replay", exact: true }).click();
  await expect(timeline).toHaveCount(0);
  expect(Number((await date.inputValue()).slice(0, 4))).toBeGreaterThanOrEqual(1800);
  expect(errors).toEqual([]);
});

test("finds, approaches and orbits the Crab with disclosed depth in both modes", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && /shader|WebGL|WebGPU|TSL|NodeMaterial/.test(message.text()))
      errors.push(message.text());
  });
  await page.goto("/lab/solar?forceWebgl=1&rate=0");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await page.getByRole("tab", { name: "L4 Galaxy", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Крабовидная");
  const image = page.waitForResponse(
    (response) => response.url().endsWith("/crab-hubble.jpg") && response.ok(),
  );
  await page.getByRole("button", { name: "Fly to Crab Nebula", exact: true }).click();
  const card = page.getByRole("article", { name: "Crab Nebula information", exact: true });
  await expect(card).toContainText("supernova remnant");
  await expect(card).toContainText("1054");
  await expect(card).toContainText("not measured tomography");
  await expect(card).toContainText("Allison Loll/Jeff Hester");
  await image;
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING CRAB NEBULA", {
    timeout: 60_000,
  });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L3");
  await page.screenshot({ path: "/tmp/space-travel-crab/earth-view.png" });

  await expect(page.getByTestId("orbit-target")).toHaveAttribute("aria-checked", "true");
  const canvas = page.getByTestId("flight-canvas").locator("canvas");
  const bounds = (await canvas.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width * 0.45, bounds.y + bounds.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.45 + 240, bounds.y + bounds.height * 0.5 - 60, {
    steps: 15,
  });
  await page.mouse.up();
  await page.screenshot({ path: "/tmp/space-travel-crab/orbit-view.png" });
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await expect(card).toContainText("Hubble colours are projected");
  await page.screenshot({ path: "/tmp/space-travel-crab/scientific-view.png" });
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  expect(new URL(page.url()).searchParams.get("target")).toBe("crab-nebula");
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await expect(page.getByTestId("selected-target")).toContainText("Crab Nebula");
  await expect(card).toContainText("assumed");

  // Reproduce the nearly edge-on view that exposed mirrored, wavy curtains.
  // Keep a matched Earth view so arbitrary depth changes cannot replace its photo.
  // ESA/Hubble image centre in the atlas ECLIPJ2000 frame, at the adopted 2 kpc.
  const centre = new Vector3(6342274461.243064, -1393430202.5264003, -61370973279.76223);
  const north = new Vector3(-0.041553401450358955, 0.9987721748467199, -0.026971421539445126);
  const towardEarth = centre.clone().normalize().negate();
  const right = north.clone().cross(towardEarth).normalize();
  for (const angle of [0, 8, 85]) {
    const radians = (angle * Math.PI) / 180;
    const offset = towardEarth
      .clone()
      .multiplyScalar(Math.cos(radians))
      .addScaledVector(right, Math.sin(radians))
      .multiplyScalar(115070715.47548038 * 0.8);
    const camera = new PerspectiveCamera();
    camera.position.copy(centre).add(offset);
    camera.up.copy(north);
    camera.lookAt(centre);
    const params = new URLSearchParams({
      forceWebgl: "1",
      target: "crab-nebula",
      rate: "0",
      s: "10000",
      p: camera.position.toArray().join(","),
      q: camera.quaternion.toArray().join(","),
    });
    await page.goto(`/lab/solar?${params}`);
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
    await expect(page.getByTestId("flight-canvas").locator("canvas")).toBeVisible();
    for (const panel of ["navigator", "object", "view", "time", "camera", "technical", "guide"]) {
      const close = page.getByTestId(`close-panel-${panel}`);
      if (await close.count()) await close.click();
    }
    await page.screenshot({ path: `/tmp/space-travel-crab/depth-fix-${angle}.png` });
  }
  expect(errors).toEqual([]);
});
