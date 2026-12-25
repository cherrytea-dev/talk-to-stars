import { expect, test } from "./fixtures/authorMode";

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

test("two-finger spacing controls travel and twisting controls roll", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1&p=0,0,1000&q=0,0,0,1&s=1&rate=0&target=sun");
  await expect(page.getByTestId("lab-status")).toHaveText("READY", { timeout: 30_000 });
  await page.getByTestId("panel-menu").tap();
  await page.getByTestId("select-panel-camera").tap();

  const readPose = async () => {
    await page.getByRole("button", { name: "Copy link" }).tap();
    const params = new URL(page.url()).searchParams;
    return { position: params.get("p")!.split(",").map(Number), rotation: params.get("q") };
  };
  const initial = await readPose();
  const cdp = await page.context().newCDPSession(page);
  const gesture = async (start: number, end: number, twist = false) => {
    const points = (span: number, vertical: boolean) => [
      { x: 195 - (vertical ? 0 : span / 2), y: 430 - (vertical ? span / 2 : 0), id: 1 },
      { x: 195 + (vertical ? 0 : span / 2), y: 430 + (vertical ? span / 2 : 0), id: 2 },
    ];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(start, false) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(end, twist) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    return readPose();
  };
  const closer = await gesture(80, 160);
  expect(closer.position[2]).toBeCloseTo(initial.position[2] / 2);
  expect(closer.rotation).toBe(initial.rotation);
  const farther = await gesture(160, 80);
  expect(farther.position[2]).toBeCloseTo(initial.position[2]);
  expect(farther.rotation).toBe(initial.rotation);
  const turned = await gesture(100, 100, true);
  expect(turned.position).toEqual(initial.position);
  const [x, y, z, w] = turned.rotation!.split(",").map(Number);
  expect(x).toBeCloseTo(0);
  expect(y).toBeCloseTo(0);
  expect(z / w).toBeCloseTo(1);
});

test("tapping a body shows its name in the scene and preserves the camera pose", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1&p=1,0,20&q=0,0,0,1&s=1&rate=0&target=earth");
  await expect(page.getByTestId("lab-status")).toHaveText("READY", { timeout: 30_000 });
  await page.getByTestId("panel-menu").tap();
  await page.getByTestId("select-panel-scene").tap();
  const canvas = page.getByTestId("flight-canvas").locator("canvas");
  const box = (await canvas.boundingBox())!;
  // The Sun is off-axis so accidental centering changes the saved orientation.
  const x = box.x + box.width / 2 - (box.height / 2) / Math.tan(95 * Math.PI / 360) / 20;
  const y = box.y + box.height / 2;
  await page.touchscreen.tap(x, y);
  await expect(page.getByRole("status", { name: "Selected object" })).toHaveText("Sun");
  const info = page.getByRole("button", { name: "Object information for Sun" });
  await expect(info).toBeVisible();
  await page.getByRole("button", { name: "Open details for Sun" }).tap();
  await expect(info).toBeHidden();
  await page.getByTestId("close-panel-object").tap();
  await info.tap();
  await expect(page.getByRole("article", { name: "Sun information" })).toBeVisible();
  await page.getByTestId("close-panel-object").tap();
  await page.getByTestId("panel-menu").tap();
  await page.getByTestId("select-panel-camera").tap();
  await expect(page.getByTestId("selected-target")).toHaveText("Sun");
  await page.getByRole("button", { name: "Copy link" }).tap();
  const state = new URL(page.url()).searchParams;
  expect(state.get("p")!.split(",").map(Number)).toEqual([1, 0, 20]);
  expect(state.get("q")!.split(",").map(Number)).toEqual([0, 0, 0, 1]);
});

test("hides off-screen target info and offers it after flying without opening Object", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1&p=0,0,1000&q=0,1,0,0&s=1&rate=0&target=sun");
  await expect(page.getByTestId("lab-status")).toHaveText("READY", { timeout: 30_000 });
  const shortcuts = page.getByRole("group", { name: "Flight shortcuts" });
  await expect(shortcuts.getByRole("button", { name: /Object information/ })).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Mars");
  await page.getByRole("button", { name: "Fly to Mars", exact: true }).tap();
  await expect(page.getByTestId("close-panel-navigator")).toBeHidden();
  await expect(shortcuts.getByRole("button", { name: "Object information for Mars" }))
    .toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("close-panel-object")).toBeHidden();
  await page.getByRole("button", { name: "Open details for Mars" }).tap();
  await expect(page.getByRole("article", { name: "Mars information" })).toBeVisible();
  await expect(page.getByRole("button", { name: "← Navigator" })).toHaveCount(0);
  // Capture the share action without using the system clipboard.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (url: string) => sessionStorage.setItem("shared", url) },
    });
  });
  await page.getByRole("button", { name: "Copy object link for Mars" }).tap();
  const shared = await page.evaluate(() => sessionStorage.getItem("shared"));
  await page.getByTestId("close-panel-object").tap();
  await page.goto(shared!);
  await expect(page.getByRole("article", { name: "Mars information" })).toBeVisible({ timeout: 30_000 });
});

test("mobile flight shortcuts toggle the selected orbit and browser fullscreen", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toHaveText("READY", { timeout: 30_000 });
  const shortcuts = page.getByRole("group", { name: "Flight shortcuts" });
  const orbit = shortcuts.getByRole("switch", { name: "Orbit" });
  await orbit.tap();
  await expect(orbit).toBeChecked();
  await page.getByTestId("panel-menu").tap();
  await page.getByTestId("select-panel-camera").tap();
  const camera = page.getByRole("region", { name: "Camera controls" });
  await expect(camera.getByTestId("flight-mode")).toHaveText("ORBITING EARTH");
  await camera.getByRole("switch", { name: "Orbit" }).tap();
  await expect(orbit).not.toBeChecked();

  for (const [width, height] of [[320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const button = shortcuts.getByRole("button", { name: "Enter fullscreen" });
    const box = (await button.boundingBox())!;
    expect(box.x + box.width).toBeGreaterThan(width - 24);
    expect(box.y).toBeLessThan(24);
    await button.tap();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.tagName)).toBe("HTML");
    const exit = shortcuts.getByRole("button", { name: "Exit fullscreen" });
    await expect(exit).toBeVisible();
    if (width === 320) await exit.tap();
    else await page.evaluate(() => document.exitFullscreen());
    await expect(button).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
  }
});

test("expands the scene and restores its panels when native fullscreen is unavailable", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(document, "fullscreenEnabled", { value: false }));
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toHaveText("READY", { timeout: 30_000 });
  await page.getByTestId("panel-menu").tap();
  await page.getByTestId("select-panel-camera").tap();
  const camera = page.getByRole("region", { name: "Camera controls" });
  await expect(camera).toBeVisible();
  const shortcuts = page.getByRole("group", { name: "Flight shortcuts" });
  await shortcuts.getByRole("button", { name: "Enter fullscreen" }).tap();
  await expect(camera).toBeHidden();
  const canvas = page.getByTestId("flight-canvas");
  await expect.poll(() => canvas.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  await shortcuts.getByRole("switch", { name: "Orbit" }).tap();
  await shortcuts.getByRole("button", { name: "Exit fullscreen" }).tap();
  await expect(camera).toBeVisible();
  await expect(camera.getByRole("switch", { name: "Orbit" })).toBeChecked();
});
