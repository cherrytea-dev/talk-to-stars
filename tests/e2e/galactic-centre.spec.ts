import { expect, test } from "@playwright/test";
import { openTechnicalPanel, test as authorTest } from "./fixtures/authorMode";

test("discovers Sgr A's system during a cold inward flight from outside the Milky Way", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Existing 8275 pc atlas anchor in ECLIPJ2000 display units; camera looks along -Z.
  const centre = [-13_956_214_655.649504, -24_949_378_077.63171, 253_734_460_036.00552];
  const position = [centre[0], centre[1], centre[2] + 90_000 * 30_856_775.813329633];
  const params = new URLSearchParams({
    forceWebgl: "1",
    p: position.join(","),
    q: "0,0,0,1",
    s: "50000000000",
    target: "milky-way",
  });
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L5", { timeout: 15_000 });
  await expect(page.getByTestId("target-gc-s29")).toHaveCount(0);
  const canvas = await page.getByTestId("flight-canvas").boundingBox();
  expect(canvas).not.toBeNull();
  const x = canvas!.x + canvas!.width / 2;
  const y = canvas!.y + canvas!.height / 2;
  // Follow the same physical ray inward; no catalogue search, visit or system preload.
  // Deliver every input to the canvas instead of waiting for native wheel-frame acknowledgements.
  await page
    .getByTestId("flight-canvas")
    .locator("canvas")
    .evaluate((element) => {
      for (let step = 0; step < 18; step += 1)
        element.dispatchEvent(new WheelEvent("wheel", { deltaY: -600, cancelable: true }));
    });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Stellar System (L2)", {
    timeout: 60_000,
  });
  for (const id of ["gc-s2", "gc-s29", "gc-s38", "gc-s55"])
    await expect(page.getByTestId(`target-${id}`)).toBeVisible();
  await page.mouse.click(x, y);
  await expect(page.getByTestId("selected-target")).toContainText("Sagittarius A*");
  await page.getByTestId("fly-to-target").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING SAGITTARIUS A*", {
    timeout: 20_000,
  });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Compact Object Vicinity (L1)");
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("hosts")?.split(",")[3])
    .toBe("sgr-a-star-system");
  expect(errors).toEqual([]);
});

test("finds the S-star system, resolves its black-hole anchor and restores a star without invented photometry", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page.getByRole("tab", { name: "L3 Stellar neighbourhood" }).click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("S29");
  await page
    .getByRole("button", { name: "Fly to Sagittarius A* · S-star system", exact: true })
    .click();
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Stellar System (L2)", {
    timeout: 60_000,
  });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("");
  for (const id of ["gc-s2", "gc-s29", "gc-s38", "gc-s55"])
    await expect(page.getByTestId(`target-${id}`)).toBeVisible();
  await page.getByTestId("target-gc-s29").click();
  await expect(page.getByTestId("selected-target")).toContainText("S29");
  const card = page.getByRole("article", { name: "S29 information", exact: true });
  await expect(card).toContainText("Keplerian approximation");
  await expect(card).toContainText("Unknown");
  await expect(card).toContainText("system anchor");
  await expect(card.getByRole("region", { name: "Size compared with the Sun" })).toHaveCount(0);
  await expect(card).not.toContainText("NaN");
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("target")).toBe("gc-s29");
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await expect(page.getByTestId("selected-target")).toContainText("S29");
  await expect(page.getByRole("article", { name: "S29 information", exact: true })).toContainText(
    "Keplerian approximation",
  );
  await page.getByRole("tab", { name: "L4 Galaxy", exact: true }).click();
  await page.getByRole("button", { name: "Expand Galactic centre", exact: true }).click();
  await page.getByTestId("target-sagittarius-a-star").click();
  await expect(
    page.getByRole("article", { name: "Sagittarius A* information", exact: true }),
  ).toContainText("supermassive black hole");
  expect(errors).toEqual([]);
});

authorTest("plays S-star orbits from the Sagittarius A* row and pauses them with the shared clock", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("/lab/solar?forceWebgl=1&time=2016-01-01T12:00:00.000Z&rate=0");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page.getByRole("button", { name: "Close Time panel" }).click();
  await page.getByRole("tab", { name: "L4 Galaxy", exact: true }).click();
  await page.getByRole("button", { name: "Expand Galactic centre", exact: true }).click();
  const play = page.getByTestId("target-sagittarius-a-star").getByRole("button", {
    name: "Play S-star orbits at 1 year/s",
  });
  await play.press("Enter");
  await expect(page.getByRole("region", { name: "Simulation time", exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByTestId("time-rate")).toHaveValue("365");
  const pause = page.getByTestId("toggle-time");
  await expect(pause).toContainText("Pause");
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Stellar System (L2)", {
    timeout: 45_000,
  });
  await expect(page.getByTestId("flight-mode")).not.toContainText("TRAVELLING");
  await page.getByTestId("target-gc-s2").click();
  await expect(page.getByTestId("selected-target")).toContainText("S2");
  await openTechnicalPanel(page);
  const distance = page.getByTestId("target-distance");
  const date = page.getByTestId("simulation-time");
  await expect(distance).not.toHaveText(await distance.innerText());
  await pause.click();
  await expect(pause).toContainText("Play");
  const pausedDate = await date.inputValue();
  const pausedDistance = await distance.innerText();
  // Observe multiple telemetry updates while the camera and clock are stationary.
  await page.waitForTimeout(500);
  expect(await date.inputValue()).toBe(pausedDate);
  expect(await distance.innerText()).toBe(pausedDistance);
});
