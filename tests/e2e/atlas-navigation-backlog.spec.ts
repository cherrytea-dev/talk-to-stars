import { expect, test, type Page } from "@playwright/test";
import { inspectAtlasScene } from "./fixtures/atlasScene";

async function openAtlas(page: Page, query = "") {
  await inspectAtlasScene(page);
  await page.goto("/lab/solar?forceWebgl=1" + query);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 40_000 });
  await page.waitForFunction(() => window.atlasScene);
}

async function fly(page: Page, name: string) {
  await page.getByRole("searchbox", { name: "Search objects" }).fill(name);
  await page
    .getByRole("button", { name: "Fly to " + name, exact: true })
    .click({ timeout: 15_000 });
  await expect(page.getByTestId("selected-target")).toHaveText(name);
  await expect.poll(() => page.evaluate(() => window.atlasScene.state().mode), {
    timeout: 35_000,
  }).not.toBe("fly-to");
}

async function wheelToLevel(page: Page, deltaY: number, level: string) {
  const canvas = page.getByTestId("flight-canvas").locator("canvas");
  for (let step = 0; step < 48; step += 1) {
    const before = await page.evaluate(() => window.atlasScene.state());
    if (before.level === level) return;
    await canvas.dispatchEvent("wheel", { deltaY });
    await page.waitForFunction(
      (position) => window.atlasScene.state().position.some((value, i) => value !== position[i]),
      before.position,
      { timeout: 5_000 },
    );
  }
  expect(await page.evaluate(() => window.atlasScene.state().level)).toBe(level);
}

test("undoes selection without intercepting text edits, then restores it with redo", async ({
  page,
}) => {
  await openAtlas(page);
  const search = page.getByRole("searchbox", { name: "Search objects" });
  await search.fill("Mars");
  await page.getByRole("button", { name: "View details for Mars", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toHaveText("Mars");
  await search.focus();
  await search.press("ControlOrMeta+z");
  await expect(page.getByTestId("selected-target")).toHaveText("Mars");
  await search.blur();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.getByTestId("selected-target")).toHaveText("Earth");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(page.getByTestId("selected-target")).toHaveText("Mars");
  const before = await page.evaluate(() => window.atlasScene.state());
  await search.fill("Jupiter");
  await page.getByRole("button", { name: "Fly to Jupiter", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.atlasScene.state().mode)).toBe("fly-to");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.getByTestId("selected-target")).toHaveText("Mars");
  expect(await page.evaluate(() => window.atlasScene.state())).toMatchObject({
    position: before.position,
    quaternion: before.quaternion,
    mode: "flight",
  });
});

test("reverses a Milky Way route from the group to a stellar system and restores its URL", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await openAtlas(page, "&p=0,0,1500000000000&q=0,0,0,1&s=1000&rate=0&target=sun&fov=62");
  await expect.poll(() => page.evaluate(() => window.atlasScene.state().level)).toBe("local-group");
  await wheelToLevel(page, -600, "galactic");
  await wheelToLevel(page, -600, "stellar");
  const parent = await page.evaluate(() => window.atlasScene.state());
  await fly(page, "Alpha Centauri");
  await expect(page.getByTestId("top-bar-atlas-level")).toHaveText("Stellar System (L2)");
  const system = await page.evaluate(() => window.atlasScene.state());
  expect(system.hostChain?.stellarSystemId).toBe("alpha-centauri");

  await page.keyboard.press("ControlOrMeta+z");
  const restored = await page.evaluate(() => window.atlasScene.state());
  expect(restored).toMatchObject({
    position: parent.position,
    quaternion: parent.quaternion,
    fieldOfView: 62,
    scaleMode: parent.scaleMode,
    hostChain: parent.hostChain,
    selectedId: parent.selectedId,
    level: "stellar",
  });
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING ALPHA CENTAURI", {
    timeout: 35_000,
  });
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  const shared = await page.evaluate(() => window.atlasScene.state());
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 40_000 });
  await page.waitForFunction(() => window.atlasScene);
  await expect(page.getByTestId("top-bar-atlas-level")).toHaveText("Stellar System (L2)", {
    timeout: 35_000,
  });
  const fromLink = await page.evaluate(() => window.atlasScene.state());
  expect(fromLink).toMatchObject({
    position: shared.position,
    quaternion: shared.quaternion,
    fieldOfView: 62,
    scaleMode: shared.scaleMode,
    hostChain: shared.hostChain,
    selectedId: shared.selectedId,
  });
  await page.keyboard.press("ControlOrMeta+z"); // A reload starts with a fresh history.
  expect(await page.evaluate(() => window.atlasScene.state().selectedId)).toBe(shared.selectedId);
});

test("restores a promoted Gaia detail source after its tile leaves the active set", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.route("**/api/gaia/source/*", (route) => route.abort());
  await openAtlas(page, "&p=0,0,220000&q=0,0,0,1&s=1&rate=0&target=sun");
  await wheelToLevel(page, 600, "stellar");
  const point = await (
    await page.waitForFunction(() => window.atlasScene.detailPoint(), undefined, {
      timeout: 25_000,
    })
  ).jsonValue();
  const id = "gaia-catalog-" + point.id;
  await page.mouse.click(point.x, point.y);
  await expect.poll(() => page.evaluate(() => window.atlasScene.state().selectedId)).toBe(id);
  await fly(page, "TRAPPIST-1 e");
  await expect
    .poll(() => page.evaluate((id) => window.atlasScene.hasResidentSource(id), point.id))
    .toBe(false);
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => page.evaluate(() => window.atlasScene.state().selectedId)).toBe(id);
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("source")).toBe(point.id);
  await page.reload();
  await expect(page.getByTestId("selected-target")).toContainText(point.id, { timeout: 35_000 });
});

test("opens Sagittarius, selects a figure star and flies to the Galactic Centre", async ({
  page,
}, info) => {
  test.setTimeout(100_000);
  await openAtlas(page);
  const search = page.getByRole("searchbox", { name: "Search objects" });
  await search.fill("Sagittarius");
  const figure = page.getByTestId("target-constellation-sgr");
  await expect(figure).toBeVisible();
  await figure.getByRole("button", { name: "Fly to Sagittarius", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.atlasScene.constellation().id))
    .toBe("constellation-sgr");
  await expect
    .poll(() => page.evaluate(() => window.atlasScene.constellation().labels))
    .toBeGreaterThan(3);
  const active = await page.evaluate(() => window.atlasScene.constellation());
  expect(active.segments).toBeGreaterThan(5);
  await info.attach("Sagittarius figure", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await expect.poll(() => page.evaluate(() => window.atlasScene.state().mode)).toBe("flight");
  await wheelToLevel(page, -600, "stellar");
  await expect.poll(() => page.evaluate(() => window.atlasScene.constellation())).toMatchObject({
    id: active.id,
    segments: active.segments,
  });
  await expect.poll(() => page.evaluate(() => window.atlasScene.constellation().labels)).toBeGreaterThan(3);
  await info.attach("Sagittarius at L3", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await search.fill("Kaus Australis");
  await page.getByRole("button", { name: "View details for Kaus Australis", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toHaveText("Kaus Australis");
  await fly(page, "Sagittarius A*");
  await expect(page.getByTestId("selected-target")).toHaveText("Sagittarius A*");
});
