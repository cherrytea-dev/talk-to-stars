import { expect, openTechnicalPanel, test } from "./fixtures/authorMode";

test("keeps flight controls in Camera and guided journeys in Navigator", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  const controls = page.getByRole("region", { name: "Camera controls" });
  await expect(controls.getByTestId("selected-target")).toHaveText("Earth");
  await expect(controls.getByRole("button", { name: /roll|home|mouse look/i })).toHaveCount(0);
  await expect(controls).not.toContainText(/ATLAS LEVEL|DISPLAY POSITION|display u/i);
  await expect(controls.getByTestId("flight-mode")).toBeHidden();
  await expect(controls.getByRole("slider", { name: "Flight rate" })).toHaveCount(0);
  await expect(controls.getByRole("button", { name: "Copy link" })).toHaveAttribute(
    "title",
    "Copy link to this view",
  );
  const orbit = controls.getByRole("switch", { name: "Orbit", exact: true });
  await expect(orbit).toHaveAttribute("aria-checked", "false");
  await orbit.press("Space");
  await expect(orbit).toHaveAttribute("aria-checked", "true");
  await expect(controls.getByTestId("flight-mode")).toHaveText("ORBITING EARTH");
  await orbit.click();
  await expect(orbit).toHaveAttribute("aria-checked", "false");
  const fly = controls.getByTestId("fly-to-target");
  await fly.hover();
  await expect(fly).toHaveCSS("color", "rgb(2, 17, 22)");
  await expect(controls.getByText("Guided journey")).toHaveCount(0);

  const navigator = page.getByRole("complementary", { name: "Space navigator" });
  await navigator.getByText("Guided journey", { exact: true }).click();
  await navigator.getByRole("button", { name: "Start journey" }).click();
  await expect(controls.getByTestId("selected-target")).toContainText("Neptune");
  await expect(navigator.getByRole("button", { name: /^Continue/ })).toBeVisible();
});

test("uses one accessible hierarchy from the Solar System through the Local Group", async ({
  page,
}) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await expect(page.getByRole("button", { name: "Collapse Planets" })).toBeVisible();
  await page.getByTestId("target-jupiter").click();
  await expect(page.getByTestId("selected-target")).toContainText("Jupiter");
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");
  await page.getByRole("button", { name: "Expand Jupiter" }).click();
  await page.getByRole("button", { name: "Expand Major moons" }).click();
  await expect(page.getByTestId("target-europa")).toBeVisible();

  await page.getByRole("tab", { name: "L3 Stellar neighbourhood" }).click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("TRAPPIST-1 e");
  const result = page.locator(".navigator-search-result").filter({ hasText: "TRAPPIST-1 e" });
  await expect(result).toContainText(
    "Stellar neighbourhood › Catalogue stars › TRAPPIST-1 › Exoplanets",
  );
  await result.getByRole("button", { name: "View details for TRAPPIST-1 e", exact: true }).click();
  await expect(page.getByTestId("target-trappist-1-e")).toBeVisible();
  await expect(page.getByRole("button", { name: "All", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByRole("searchbox", { name: "Search objects" }).fill("");
  await page.getByRole("tab", { name: "L4 Galaxy" }).click();
  await page.getByRole("button", { name: "Expand Galactic centre" }).click();
  await expect(page.getByTestId("target-sagittarius-a-star")).toBeVisible();

  await page.getByRole("tab", { name: "L5 Galaxy group" }).click();
  await page.getByRole("button", { name: "Expand Milky Way subgroup" }).click();
  await expect(page.getByTestId("target-milky-way")).toBeVisible();
});

test("navigates the scientific Local Group census without inventing missing geometry", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await page.getByRole("tab", { name: "L5 Galaxy group" }).click();
  // Hierarchy totals also include nested compact objects; the scientific census is checked below.
  await expect(
    page.getByRole("treeitem", { name: /^Collapse Local Group Local Group \d+$/ }),
  ).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Search objects" });

  await search.fill("NGC 6822");
  const measuredModel = page.locator(".navigator-search-result").filter({ hasText: "NGC 6822" });
  await expect(measuredModel).toContainText("dIrr · half-light model");
  await measuredModel
    .getByRole("button", { name: "View details for NGC 6822", exact: true })
    .click();
  const measuredCard = page.getByRole("article", { name: "NGC 6822 information" });
  await expect(measuredCard).toContainText("2 × published projected half-light radius");
  await expect(measuredCard).toContainText("+17 kpc / −17 kpc");
  await page.getByRole("button", { name: "Fly to NGC 6822", exact: true }).click();
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Local Galaxy Group (L5)", {
    timeout: 20_000,
  });

  await search.fill("Andromeda XVIII");
  const marker = page.locator(".navigator-search-result").filter({ hasText: "Andromeda XVIII" });
  await expect(marker).toContainText("dSph · catalogue marker");
  await marker
    .getByRole("button", { name: "View details for Andromeda XVIII", exact: true })
    .click();
  const markerCard = page.getByRole("article", { name: "Andromeda XVIII information" });
  await expect(markerCard).toContainText("Symbolic marker only · no ellipse inferred");
  await expect(markerCard).toContainText("+81 kpc / −81 kpc");

  const panelMenu = page.getByTestId("panel-menu");
  if ((await panelMenu.getAttribute("aria-expanded")) !== "true") await panelMenu.click();
  await page.getByTestId("toggle-panel-technical").click();
  await expect(page.getByTestId("catalog-record-count")).toHaveText("102");
  await expect(page.getByTestId("aggregate-layer-count")).toHaveText("0");
});

test("exposes the L7 cluster catalogue without inventing member depth", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });
  await page.getByRole("tab", { name: "L7 Galaxy clusters" }).click();
  await expect(
    page.getByRole("treeitem", { name: /Nearby galaxy-cluster scale 86/ }),
  ).toBeVisible();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Virgo galaxy cluster");
  const clusterResult = page
    .locator(".navigator-search-result")
    .filter({ hasText: "Virgo Cluster" });
  await expect(clusterResult).toContainText("70 catalogue members · aggregate footprint");
  await clusterResult
    .getByRole("button", { name: "View details for Virgo Cluster", exact: true })
    .click();
  const clusterCard = page.getByRole("article", { name: "Virgo Cluster information" });
  await expect(clusterCard).toContainText("Displayed members70");
  await expect(clusterCard).toContainText("Catalogue member group · label and navigation anchor");

  await page.getByRole("searchbox", { name: "Search objects" }).fill("NGC 4486");
  const result = page.getByTestId("target-vcc-1316");
  await expect(result).toContainText("54468 kly · E0");
  await expect(result).toContainText("Nearby galaxy-cluster scale › Virgo Cluster");
  await result.click();
  await expect(page.getByTestId("selected-target")).toContainText("NGC 4486");

  const card = page.getByRole("article", { name: "NGC 4486 information" });
  await expect(card).toContainText("published individual SBF distance");
  await expect(card).toContainText("16.70 ±");
  await expect(card).toContainText("600 kpc");
  await expect(card).toContainText("Scientific retains a symbolic marker");
});

test("drills into the SMC as a resolved Cepheid L4 host", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await page.getByRole("tab", { name: "L5 Galaxy group" }).click();
  const search = page.getByRole("searchbox", { name: "Search objects" });
  await search.fill("Small Magellanic Cloud");
  const result = page.getByTestId("target-small-magellanic-cloud");
  await expect(result).toContainText("205 kly · irregular");
  await page.getByRole("button", { name: "Fly to Small Magellanic Cloud", exact: true }).click();

  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Galaxy (L4)", {
    timeout: 30_000,
  });
  await expect(page.getByTestId("top-bar-atlas-level")).toHaveAttribute(
    "title",
    /Small Magellanic Cloud/,
  );
  const card = page.getByRole("article", { name: "Small Magellanic Cloud information" });
  await expect(card).toContainText("4,158 Classical Cepheids · F/1O");
  await expect(card).toContainText("47.9–83.5 kpc");
  await expect(card).toContainText("Derived W(V,Ks) standard-candle distance");
  await expect(card).toContainText("8,316 derived KDE samples");
  const panelMenu = page.getByTestId("panel-menu");
  if ((await panelMenu.getAttribute("aria-expanded")) !== "true") await panelMenu.click();
  await page.getByTestId("toggle-panel-technical").click();
  await expect
    .poll(async () => Number((await page.getByTestId("catalog-record-count").innerText()).trim()))
    .toBeGreaterThanOrEqual(4_158);
  await expect(page.getByTestId("model-sample-count")).toHaveText("8316");
  await expect(page.getByTestId("aggregate-layer-count")).toHaveText("0");
  await page.getByText("Catalogue + reconstruction", { exact: true }).click();
  await expect(page.getByTestId("model-sample-count")).toHaveText("0");
  await expect
    .poll(async () => Number((await page.getByTestId("catalog-record-count").innerText()).trim()))
    .toBeGreaterThanOrEqual(4_158);
});

test("exposes the Kepler-16 circumbinary vertical slice", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await page.getByRole("tab", { name: "L3 Stellar neighbourhood" }).click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Kepler-16 b");
  await page.getByRole("button", { name: "Fly to Kepler-16 b", exact: true }).click();

  await expect(page.getByTestId("selected-target")).toContainText("Kepler-16 b");
  await expect(page.getByRole("complementary", { name: "Selected object details" })).toContainText(
    "Kepler-16 A + B barycentre",
  );
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Stellar System (L2)", {
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("target"))
    .toBe("kepler-16-b-planet");
});

test("opens the local hierarchy after flying to a catalogue multiple system", async ({ page }) => {
  test.setTimeout(120_000);
  // This navigation contract uses the offline catalogue. Live TAP availability
  // and optional photometry are covered separately from hierarchy and fly-to.
  await page.route("**/api/gaia/source/*", (route) =>
    route.fulfill({ status: 404, contentType: "application/json", body: "null" }),
  );
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });

  await page.getByRole("tab", { name: "L3 Stellar neighbourhood" }).click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("KELT-4");
  await page.getByRole("button", { name: "Fly to KELT-4", exact: true }).click();

  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Stellar System (L2)", {
    timeout: 60_000,
  });
  await expect(page.getByRole("tab", { name: "L2–L1 Stellar system" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByTestId("target-gaia-catalog-727624020367528576")).toContainText(
    "KELT-4 A",
  );
  await expect(page.getByTestId("target-msc:10283+2534:Ba")).toContainText("KELT-4 Ba");
  await expect(page.getByTestId("target-msc:10283+2534:Bb")).toContainText("KELT-4 Bb");
  await page.getByRole("searchbox", { name: "Search objects" }).fill("");
  await expect(page.getByRole("treeitem", { name: /KELT-4 A b/ })).toBeVisible();
});

test("toggles the center crosshair with the selection cursor", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  const toggle = page.getByRole("switch", { name: "Selection cursor" });
  const crosshair = page.locator(".crosshair");
  await expect(crosshair).toBeVisible();
  await toggle.click();
  await expect(crosshair).toBeHidden();
  await toggle.click();
  await expect(crosshair).toBeVisible();
});

test("toggles shadows while keeping the surface-texture view available", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  const shadowsToggle = page.getByTestId("shadows-layer");
  const shadowsControl = page.locator(".view-toggle").filter({ hasText: "Shadows" });
  await expect(shadowsToggle).toBeChecked();
  await shadowsControl.click();
  await expect(shadowsToggle).not.toBeChecked();
  await shadowsControl.click();
  await expect(shadowsToggle).toBeChecked();
});

test("shows one title and accessible controls in each open Atlas panel", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });
  await page.getByRole("button", { name: "Close Object panel" }).click();
  const panels = [
    [page.getByRole("complementary", { name: "Space navigator" }), "Navigator", "Explore"],
    [page.getByRole("region", { name: "View settings" }), "View", "Visual"],
    [page.getByRole("region", { name: "Camera controls" }), "Camera", "Copy link"],
    [page.getByRole("region", { name: "Simulation time" }), "Time", "Now"],
  ] as const;
  for (const [panel, title, control] of panels) {
    const visibleTitle =
      title === "Navigator"
        ? panel.getByRole("button", { name: title, exact: true, pressed: true })
        : panel.getByRole("heading", { name: title, level: 2, exact: true });
    await expect(visibleTitle).toBeInViewport({ ratio: 1 });
    await expect(panel.getByText(control, { exact: true }).first()).toBeInViewport({ ratio: 1 });
    expect(await panel.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true,
    );
  }
  await expect(panels[0][0].getByText("CATALOG", { exact: true })).toHaveCount(0);
  await expect(panels[1][0].getByText("DISPLAY", { exact: true })).toHaveCount(0);
});

test("toggles every Atlas scale guide from the general View controls", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  const scaleToggle = page.getByTestId("scale-indicators");
  await expect(scaleToggle).toHaveAttribute("aria-checked", "true");
  await scaleToggle.click();
  await expect(scaleToggle).toHaveAttribute("aria-checked", "false");
  await scaleToggle.click();
  await expect(scaleToggle).toHaveAttribute("aria-checked", "true");
});

test("loads the Solar Lab and completes an Earth-to-Jupiter flight", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/lab/solar?forceWebgl=1");

  await expect(page.getByTestId("flight-canvas")).toBeVisible();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });
  const headerLevel = page.getByTestId("top-bar-atlas-level");
  const panelMenu = page.getByTestId("panel-menu");
  await expect(headerLevel).toContainText("L1");
  await expect(panelMenu).toHaveText("Panels (5)");
  const header = page.locator("header.top-bar");
  const versionBox = await header.getByRole("button", { name: /^Version / }).boundingBox();
  const menuBox = await panelMenu.boundingBox();
  const levelBox = await headerLevel.boundingBox();
  expect(versionBox!.x + versionBox!.width).toBeLessThanOrEqual(menuBox!.x);
  expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(levelBox!.x);

  await page.setViewportSize({ width: 320, height: 568 });
  await expect(panelMenu).toHaveText("Panels (1)");
  await expect(headerLevel).toBeInViewport({ ratio: 1 });
  expect(await header.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await panelMenu.click();
  const panelMenuBounds = await page.locator(".panel-menu-popover").boundingBox();
  const viewport = page.viewportSize();
  expect(panelMenuBounds).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (panelMenuBounds && viewport) {
    expect(panelMenuBounds.x).toBeGreaterThanOrEqual(0);
    expect(panelMenuBounds.x + panelMenuBounds.width).toBeLessThanOrEqual(viewport.width);
  }
  await page.getByRole("radio", { name: "Show scene only" }).click();
  await expect(panelMenu).toHaveText("Panels (0)");
  await expect(page.getByRole("complementary", { name: "Space navigator" })).toBeHidden();
  await page.getByTestId("panel-menu").click();
  await page.getByRole("radio", { name: /^Navigator/ }).click();
  await expect(page.getByRole("complementary", { name: "Space navigator" })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.getByTestId("scale-true").click();
  await expect(page.getByRole("radio", { name: "Scientific" })).toBeChecked();
  await expect(page.getByTestId("selected-target")).toContainText("Earth");
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");
  await page.getByTestId("scale-overview").click();
  await expect(page.getByRole("radio", { name: "Visual" })).toBeChecked();
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");

  await page.getByTestId("axes-layer").click();
  await expect(page.getByTestId("axes-layer")).toBeChecked();
  await page.getByTestId("atmospheres-layer").click();

  await page.getByTestId("provenance-colours").click();
  await expect(page.getByTestId("provenance-colours")).toBeChecked();
  await expect(page.getByLabel("Data provenance legend")).toContainText("Observed");
  await page.getByTestId("provenance-colours").click();
  await expect(page.getByTestId("provenance-colours")).not.toBeChecked();
  await expect(page.getByTestId("atmospheres-layer")).not.toBeChecked();
  await page.getByTestId("atmospheres-layer").click();

  await page.getByTestId("simulation-time").fill("2026-01-01");
  await page.getByTestId("time-rate").selectOption("365");
  await page.getByTestId("toggle-time").click();
  await expect(page.getByTestId("toggle-time")).toContainText("Pause");
  await expect.poll(() => page.getByTestId("simulation-time").inputValue()).not.toBe("2026-01-01");
  await page.getByTestId("toggle-time").click();
  await expect(page.getByTestId("toggle-time")).toContainText("Play");

  await page.getByRole("searchbox", { name: "Search objects" }).fill("Neptune");
  await page
    .getByTestId("target-neptune")
    .getByRole("button", { name: /^View details for / })
    .click();
  await openTechnicalPanel(page);
  const positionBeforeOrbit = await page.getByTestId("absolute-position").innerText();
  const orbit = page.getByRole("switch", { name: "Orbit", exact: true });
  await expect(orbit).toHaveAttribute("aria-checked", "false");
  await orbit.click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING NEPTUNE");
  await expect(page.getByTestId("absolute-position")).toHaveText(positionBeforeOrbit);
  await expect(orbit).toHaveAttribute("aria-checked", "true");
  await orbit.click();
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Earth");
  await page
    .getByTestId("target-earth")
    .getByRole("button", { name: /^View details for / })
    .click();

  await page.getByRole("button", { name: "Close Technical panel" }).click();
  await page.getByRole("button", { name: "Copy link" }).click();
  const quaternionBeforeDrag = new URL(page.url()).searchParams.get("q");
  const canvasBounds = await page.getByTestId("flight-canvas").boundingBox();
  expect(canvasBounds).not.toBeNull();
  if (canvasBounds) {
    const startX = canvasBounds.x + canvasBounds.width * 0.65;
    const startY = canvasBounds.y + canvasBounds.height * 0.48;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX - 80, startY - 45, { steps: 5 });
    await page.mouse.up();
  }
  await page.getByRole("button", { name: "Copy link" }).click();
  expect(new URL(page.url()).searchParams.get("q")).not.toBe(quaternionBeforeDrag);
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");

  await openTechnicalPanel(page);
  const initialPosition = await page.getByTestId("absolute-position").innerText();
  await page.keyboard.down("w");
  await page.waitForTimeout(500);
  await page.keyboard.up("w");
  await expect(page.getByTestId("absolute-position")).not.toHaveText(initialPosition);

  await page.keyboard.press("r");
  await expect(page.getByTestId("selected-target")).toContainText("Earth");

  await page.getByRole("searchbox", { name: "Search objects" }).fill("Jupiter");
  await page
    .getByTestId("target-jupiter")
    .getByRole("button", { name: /^View details for / })
    .click();
  await expect(page.getByTestId("selected-target")).toContainText("Jupiter");
  await expect(page.getByRole("article", { name: "Jupiter information" })).toContainText(
    "Solar System Scope",
  );
  await expect(page.getByRole("article", { name: "Jupiter information" })).toContainText(
    "CC BY 4.0",
  );

  await page.getByTestId("fly-to-target").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING JUPITER", {
    timeout: 8_000,
  });
  const orbitDistance = await page.getByTestId("target-distance").innerText();
  await page.getByTestId("time-rate").selectOption("365");
  await page.getByTestId("toggle-time").click();
  await page.waitForTimeout(600);
  await expect(page.getByTestId("target-distance")).toHaveText(orbitDistance);
  await page.getByTestId("toggle-time").click();
  const positionBeforeWheel = await page.getByTestId("absolute-position").innerText();
  await page.getByRole("button", { name: "Close Technical panel" }).click();
  await page.getByRole("button", { name: "Copy link" }).click();
  const speedBeforeWheel = new URL(page.url()).searchParams.get("s");
  const flightCanvasBounds = await page.getByTestId("flight-canvas").boundingBox();
  expect(flightCanvasBounds).not.toBeNull();
  if (flightCanvasBounds) {
    await page.mouse.move(
      flightCanvasBounds.x + flightCanvasBounds.width * 0.5,
      flightCanvasBounds.y + flightCanvasBounds.height * 0.5,
    );
    await page.mouse.wheel(0, 420);
  }
  await openTechnicalPanel(page);
  await expect(page.getByTestId("absolute-position")).not.toHaveText(positionBeforeWheel);
  await page.getByRole("button", { name: "Close Technical panel" }).click();
  await page.getByRole("button", { name: "Copy link" }).click();
  expect(new URL(page.url()).searchParams.get("s")).toBe(speedBeforeWheel);

  await expect(orbit).toHaveAttribute("aria-checked", "true");
  await orbit.click();
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");

  await orbit.click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING JUPITER", {
    timeout: 8_000,
  });

  await page.getByRole("searchbox", { name: "Search objects" }).fill("Neptune");
  await page
    .getByTestId("target-neptune")
    .getByRole("button", { name: /^View details for / })
    .click();
  await expect(page.getByTestId("selected-target")).toHaveText("Neptune");
  const travel = page.getByTestId("fly-to-target");
  await expect(travel).toHaveAccessibleName("Fly to");
  const idleSlot = await travel.boundingBox();
  await travel.click();
  await expect(travel).toHaveAccessibleName("Cancel travel");
  expect(await travel.boundingBox()).toEqual(idleSlot);
  await expect(orbit).toBeEnabled();
  await travel.click();
  await expect(travel).toHaveAccessibleName("Fly to");
  await expect(orbit).toHaveAttribute("aria-checked", "false");
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");
});

test("takes manual Orbit control during travel", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });
  const camera = page.getByRole("region", { name: "Camera controls" });
  const orbit = camera.getByRole("switch", { name: "Orbit", exact: true });
  const travel = camera.getByTestId("fly-to-target");
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Neptune");
  await page.getByRole("button", { name: "Fly to Neptune", exact: true }).click();
  await expect(travel).toHaveAccessibleName("Cancel travel");
  await orbit.click();
  await expect(travel).toHaveAccessibleName("Fly to");
  await expect(camera.getByTestId("flight-mode")).toHaveText("ORBITING NEPTUNE");
});

test("closes the Panels popover outside while keeping inside controls usable", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await page.getByTestId("panel-menu").click();
  await expect(page.locator(".panel-menu-popover")).toBeVisible();
  await page.getByRole("heading", { name: /Talk to Stars/ }).click();
  await expect(page.locator(".panel-menu-popover")).toBeHidden();
  await expect(page.getByTestId("panel-menu")).toHaveAttribute("aria-expanded", "false");

  await page.getByTestId("panel-menu").click();
  await page.getByTestId("toggle-panel-technical").click();
  await expect(page.locator(".panel-menu-popover")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".panel-menu-popover")).toBeHidden();
});

test("returns home and removes the query link from the Talk to Stars brand", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await page.getByRole("tab", { name: "Queries", exact: true }).click();
  await page.getByRole("button", { name: "Run query", exact: true }).click();
  await expect(page.getByTestId("query-result-count")).toContainText("82 systems found", {
    timeout: 15_000,
  });
  expect(new URL(page.url()).searchParams.has("catalogQuery")).toBe(true);
  await page.getByRole("tab", { name: "Explore", exact: true }).click();

  await page.getByRole("searchbox", { name: "Search objects" }).fill("Jupiter");
  await page
    .getByTestId("target-jupiter")
    .getByRole("button", { name: /^View details for / })
    .click();
  await expect(page.getByTestId("selected-target")).toContainText("Jupiter");

  await page.getByRole("button", { name: "Talk to Stars · Home: Earth and Moon" }).click();
  const homeUrl = new URL(page.url());
  expect(homeUrl.searchParams.has("catalogQuery")).toBe(false);
  expect(homeUrl.searchParams.get("forceWebgl")).toBe("1");
  expect(homeUrl.pathname).toBe("/lab/solar");
  await expect(page.getByTestId("selected-target")).toContainText("Earth");
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText(/L1|L2/, {
    timeout: 5_000,
  });
});

test("persists centralized panel visibility across reloads", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await page.getByTestId("panel-menu").click();
  await page.getByTestId("toggle-panel-navigator").click();
  await expect(page.getByRole("complementary", { name: "Space navigator" })).toBeHidden();

  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });
  await expect(page.getByRole("complementary", { name: "Space navigator" })).toBeHidden();

  await page.getByTestId("panel-menu").click();
  await page.getByRole("button", { name: "Essentials" }).click();
  await expect(page.getByRole("complementary", { name: "Space navigator" })).toBeVisible();

  await page.getByTestId("close-panel-navigator").click();
  await expect(page.getByRole("complementary", { name: "Space navigator" })).toBeHidden();
});

test("maps number keys to logarithmic camera speed presets", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await page.keyboard.press("1");
  await page.getByRole("button", { name: "Copy link" }).click();
  expect(new URL(page.url()).searchParams.get("s")).toBe("0.25");
  await page.keyboard.press("9");
  await page.getByRole("button", { name: "Copy link" }).click();
  expect(new URL(page.url()).searchParams.get("s")).toBe("50000000000");
});

test("opens Navigator details without flying and keeps the explicit Fly action", async ({
  page,
}) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  const search = page.getByRole("searchbox", { name: "Search objects" });
  await search.fill("Mars");
  await page
    .getByTestId("target-mars")
    .getByRole("button", { name: /^View details for / })
    .click();
  await expect(page.getByTestId("selected-target")).toContainText("Mars");
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");

  await search.fill("Neptune");
  await page
    .getByTestId("target-neptune")
    .getByRole("button", { name: /^View details for / })
    .click();
  await page.getByRole("button", { name: "Fly to Neptune", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toContainText("Neptune");
  await expect(page.getByTestId("flight-mode")).toContainText("TRAVELLING TO NEPTUNE");
});

test("uses true proportions and rebases during a flight to Neptune", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await page.getByTestId("scale-true").click();
  await page.getByTestId("panel-menu").click();
  await page.getByTestId("toggle-panel-technical").click();
  await page.getByTestId("panel-menu").click();
  await expect(page.getByTestId("scale-description")).toContainText("1 million km");
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Neptune");
  await page
    .getByTestId("target-neptune")
    .getByRole("button", { name: /^View details for / })
    .click();
  await expect(page.getByTestId("selected-target")).toContainText("Neptune");
  await page.getByTestId("fly-to-target").click();

  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING NEPTUNE", {
    timeout: 8_000,
  });
  await expect(page.getByTestId("origin-offset")).not.toHaveText("0.0  /  0.0  /  0.0");
});

test("exposes the key-moon catalog and asteroid context layer", async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await expect(page.getByTestId("small-bodies-layer")).toBeChecked();
  await page.getByTestId("small-bodies-layer").click();
  await expect(page.getByTestId("small-bodies-layer")).not.toBeChecked();

  await page.getByRole("searchbox", { name: "Search objects" }).fill("Titan");
  await expect(page.getByTestId("target-titan")).toBeVisible();
  await expect(page.getByTestId("target-titan")).toContainText("moon of Saturn");
  await page
    .getByTestId("target-titan")
    .getByRole("button", { name: /^View details for / })
    .click();
  await expect(page.getByTestId("selected-target")).toContainText("Titan");
  await expect(page.getByRole("article", { name: "Titan information" })).toContainText(
    "DISPLAY MODEL",
  );
  await expect(page.getByRole("article", { name: "Titan information" })).toContainText(
    "Visual orbit",
  );

  await page.getByRole("searchbox", { name: "Search objects" }).fill("Pluto");
  await expect(page.getByTestId("target-pluto")).toContainText("dwarf-planet");
  await page
    .getByTestId("target-pluto")
    .getByRole("button", { name: /^View details for / })
    .click();
  await expect(page.getByRole("article", { name: "Pluto information" })).toContainText(
    "barycentre",
  );
  await expect(page.getByRole("article", { name: "Pluto information" })).toContainText(
    "NASA/JHUAPL/SwRI",
  );
  await page.getByTestId("fly-to-target").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING PLUTO", {
    timeout: 9_000,
  });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Planetary System (L1)");
  const canvas = await page.getByTestId("flight-canvas").boundingBox();
  expect(canvas).not.toBeNull();
  if (canvas) {
    await page.mouse.move(canvas.x + canvas.width * 0.5, canvas.y + canvas.height * 0.5);
    await page.mouse.wheel(0, -900);
    await page.mouse.wheel(0, -900);
  }
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L0");

  await page.getByRole("searchbox", { name: "Search objects" }).fill("Charon");
  await expect(page.getByTestId("target-charon")).toContainText("moon of Pluto");
  await page
    .getByTestId("target-charon")
    .getByRole("button", { name: /^View details for / })
    .click();
  await expect(page.getByRole("article", { name: "Charon information" })).toContainText(
    "phase is illustrative",
  );
});

test("opens minor-moon inspection from Navigator and exits it at L1", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await page.getByRole("searchbox", { name: "Search objects" }).fill("Telesto");
  await page.getByRole("button", { name: "Inspect Telesto up close", exact: true }).click();
  await expect(page.getByTestId("small-body-appearance-disclosure")).toContainText(
    "ILLUSTRATIVE APPEARANCE",
  );
  await expect(page.getByRole("article", { name: "Telesto information" })).toContainText(
    /Radius\s*Unknown/,
  );

  await expect(page.locator(".small-body-encounter-badge")).toContainText("Simulation time paused");
  await expect(page.getByTestId("toggle-time")).toBeDisabled();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING TELESTO", {
    timeout: 8_000,
  });
  const orbit = page.getByRole("switch", { name: "Orbit", exact: true });
  await orbit.click();
  await expect(orbit).toHaveAttribute("aria-checked", "false");
  await expect(page.locator(".small-body-encounter-badge")).toBeVisible();
  await orbit.click();
  await expect(orbit).toHaveAttribute("aria-checked", "true");

  const canvas = await page.getByTestId("flight-canvas").boundingBox();
  expect(canvas).not.toBeNull();
  if (canvas) {
    await page.mouse.move(canvas.x + canvas.width * 0.5, canvas.y + canvas.height * 0.5);
    await page.mouse.wheel(0, 600);
  }
  await expect(page.locator(".small-body-encounter-badge")).toHaveCount(0);
  await expect(page.getByTestId("toggle-time")).toBeEnabled();
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Planetary System (L1)");

  await page.getByRole("searchbox", { name: "Search objects" }).fill("Pan");
  await expect(
    page.getByRole("button", { name: "Inspect Pan up close", exact: true }),
  ).toBeVisible();
});

test("makes the outer Solar System landmarks selectable and navigable", async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await expect(page.getByTestId("kuiper-layer")).toBeChecked();
  await expect(page.getByTestId("heliosphere-layer")).not.toBeChecked();
  await page.getByTestId("heliosphere-layer").click();
  await expect(page.getByTestId("heliosphere-layer")).toBeChecked();
  await expect(page.getByTestId("oort-layer")).toBeChecked();
  await expect(page.getByTestId("human-made-layer")).toBeChecked();
  await page.getByTestId("human-made-layer").click();
  await expect(page.getByTestId("human-made-layer")).not.toBeChecked();
  await page.getByTestId("human-made-layer").click();

  const search = page.getByRole("searchbox", { name: "Search objects" });
  await search.fill("Eris");
  await page
    .getByTestId("target-eris")
    .getByRole("button", { name: /^View details for / })
    .click();
  await expect(page.getByTestId("selected-target")).toContainText("Eris");

  await search.fill("Voyager 1");
  await page
    .getByTestId("target-voyager-1")
    .getByRole("button", { name: /^View details for / })
    .click();
  await expect(page.getByRole("article", { name: "Voyager 1 information" })).toContainText(
    "Navigation marker",
  );
  await page.getByTestId("fly-to-target").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING VOYAGER 1", {
    timeout: 8_000,
  });

  await search.fill("Heliopause");
  await expect(page.getByTestId("target-heliopause-nose")).toHaveCount(0);

  await search.fill("Oort Cloud");
  await page
    .getByTestId("target-oort-inner-edge")
    .getByRole("button", { name: /^View details for / })
    .click();
  await expect(page.getByTestId("selected-target")).toContainText("Oort Cloud");
});

test("starts a recorded mission directly from Navigator", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  const search = page.getByRole("searchbox", { name: "Search objects" });
  await search.fill("Jupiter");
  await expect(
    page.getByRole("button", { name: "Replay Jupiter mission", exact: true }),
  ).toHaveCount(0);

  await search.fill("Voyager 1");
  await page.getByRole("button", { name: "Replay Voyager 1 mission", exact: true }).click();

  await expect(page.getByTestId("selected-target")).toContainText("Voyager 1");
  await expect(page.getByTestId("replay-mission")).toContainText("Stop mission");
  const timeline = page.getByRole("slider", { name: "Replay timeline" });
  const orbit = page.getByRole("switch", { name: "Orbit", exact: true });
  const travel = page.getByTestId("fly-to-target");
  await expect(travel).toHaveAccessibleName("Cancel travel");
  await orbit.click();
  await expect(page.getByTestId("flight-mode")).toHaveText("ORBITING VOYAGER 1");
  await expect(travel).toHaveAccessibleName("Fly to");

  const share = page.getByRole("button", { name: "Copy link", exact: true });
  await share.click();
  const orientation = new URL(page.url()).searchParams.get("q");
  await page.getByRole("button", { name: "Voyager 1 at Jupiter", exact: true }).click();
  await expect(timeline).toHaveAttribute("aria-valuetext", /^1979-03-05/);
  await expect(orbit).toHaveAttribute("aria-checked", "true");
  await share.click();
  expect(new URL(page.url()).searchParams.get("q")).toBe(orientation);

  const paused = await timeline.inputValue();
  await orbit.click();
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");
  await expect(timeline).toHaveValue(paused);
  await expect(page.getByTestId("replay-mission")).toContainText("Stop mission");
  await page.getByTestId("toggle-time").click();
  await expect(timeline).not.toHaveValue(paused);
  await page.getByTestId("replay-mission").click();
  await expect(page.getByTestId("replay-mission")).toContainText("Mission");
  await expect(timeline).toHaveCount(0);
  await expect(page.getByTestId("simulation-time")).toBeVisible();
});

test("does not restore the removed heliopause body from a legacy URL", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1&target=heliopause-nose");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await expect(page.getByTestId("selected-target")).toContainText("Earth");
  await expect(page.getByTestId("target-heliopause-nose")).toHaveCount(0);
});

test("keeps a tiny Scientific moon centred while model time advances", async ({ page }) => {
  test.setTimeout(30_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await page.getByTestId("scale-true").click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Kerberos");
  await page.getByRole("button", { name: "Fly to Kerberos", exact: true }).click();

  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING KERBEROS", {
    timeout: 8_000,
  });
  await expect(page.locator(".object-panel-heading output")).toHaveText("36.0 km");
  await page.getByTestId("time-rate").selectOption("30");
  await page.getByTestId("toggle-time").click();
  await page.waitForTimeout(800);
  await expect(page.locator(".object-panel-heading output")).toHaveText("36.0 km");
});

test("frames Xiangliu after an inward flight from the Local Volume", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(
    "/lab/solar?forceWebgl=1&p=40000000000000%2C0%2C0&q=0%2C0%2C0%2C1&s=50000000000&target=sun",
  );
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L6", {
    timeout: 30_000,
  });

  await page.getByRole("searchbox", { name: "Search objects" }).fill("Xiangliu");
  await page.getByRole("button", { name: "Fly to Xiangliu", exact: true }).click();

  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING XIANGLIU", {
    timeout: 60_000,
  });
  await expect(page.getByTestId("selected-target")).toHaveText("Xiangliu");
  await openTechnicalPanel(page);
  // Five Visual radii for Xiangliu round to 0.03 display units, well inside its orbit.
  const distance = page.getByTestId("target-distance");
  await expect(distance).toHaveText("0.03 display u");
  const date = page.getByTestId("simulation-time");
  const arrivalDate = await date.inputValue();
  await page.getByTestId("toggle-time").click();
  await expect(date).not.toHaveValue(arrivalDate);
  await expect(distance).toHaveText("0.03 display u");
});

test("flies from the Solar System to the Alpha Centauri system and returns to the Sun", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await page.getByTestId("stellar-catalog").click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Proxima");
  await page
    .getByTestId("target-alpha-centauri")
    .getByRole("button", { name: /^View details for / })
    .click();
  await expect(page.getByTestId("selected-target")).toContainText("Alpha Centauri");
  await expect(page.getByRole("article", { name: "Alpha Centauri information" })).toContainText(
    "Proxima Centauri",
  );

  await page.getByTestId("fly-to-target").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING ALPHA CENTAURI", {
    timeout: 25_000,
  });
  // The overview includes the wide companion and resolves to its physical system host.
  const overviewDistance = page
    .getByRole("complementary", { name: "Selected object details" })
    .getByRole("status");
  await expect(overviewDistance).toHaveText(/^\d+(?:\.\d+)? ly$/);
  const distanceLightYears = parseFloat(await overviewDistance.innerText());
  expect(distanceLightYears).toBeGreaterThan(0.1);
  expect(distanceLightYears).toBeLessThan(1);
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Stellar System (L2)");
  await expect(page.getByTestId("top-bar-atlas-level")).toHaveAttribute("title", /Alpha Centauri/);
  await expect(page.getByTestId("orbits-layer")).toBeVisible();
  await page.getByTestId("panel-menu").click();
  await page.getByTestId("toggle-panel-technical").click();
  await page.getByTestId("panel-menu").click();
  await expect(page.getByTestId("atlas-level")).toHaveText("L2 · STELLAR SYSTEM");
  await expect(page.getByTestId("atlas-host")).toHaveText("Alpha Centauri");
  // At this overview distance A/B share one pick target. Proxima and its two planets
  // are the other three visible records.
  await expect(page.getByTestId("catalog-record-count")).toHaveText("4");

  await page.getByRole("tab", { name: "L2–L1 Stellar system" }).click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Sun");
  await page
    .getByTestId("target-sun")
    .getByRole("button", { name: /^View details for / })
    .click();
  await page.getByTestId("fly-to-target").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING SUN", {
    timeout: 25_000,
  });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Planetary System (L1)");
  await expect(page.getByTestId("orbits-layer")).toBeVisible();
  await expect(page.getByTestId("atlas-level")).toHaveText("L1 · PLANETARY");
  await expect(page.getByTestId("atlas-blend")).toHaveText("0% STELLAR NEIGHBOURHOOD");
});

test("enters the derived L4 Galactic context with catalog telemetry", async ({ page }) => {
  await page.goto(
    "/lab/solar?forceWebgl=1&p=30000000000%2C0%2C0&q=0%2C0%2C0%2C1&s=50000000000&target=sun",
  );
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Galaxy (L4)", {
    timeout: 10_000,
  });
  await expect(page.getByTestId("level-layer-note")).toContainText(
    "Gaia points are observed sources",
  );
  await expect(page.getByTestId("oort-layer")).toBeHidden();

  await page.getByTestId("panel-menu").click();
  await page.getByTestId("toggle-panel-technical").click();
  await page.getByTestId("panel-menu").click();
  await expect(page.getByTestId("atlas-level")).toHaveText("L4 · GALAXY");
  await expect
    .poll(async () => Number(await page.getByTestId("model-sample-count").innerText()))
    .toBeGreaterThan(0);
  await expect
    .poll(async () => Number(await page.getByTestId("catalog-record-count").innerText()))
    .toBeGreaterThan(20);
});

test("suspends Solar orbit work outside the stellar neighbourhood and restores Home", async ({
  page,
}) => {
  test.setTimeout(75_000);
  await page.goto(
    "/lab/solar?forceWebgl=1&p=1500000000000%2C0%2C0&q=0%2C0%2C0%2C1&s=50000000000&target=sun",
  );
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Local Galaxy Group (L5)", {
    timeout: 10_000,
  });

  await page.getByTestId("panel-menu").click();
  await page.getByTestId("toggle-panel-technical").click();
  await page.getByTestId("panel-menu").click();
  const trailReallocations = await page.getByTestId("trail-buffer-reallocations").innerText();
  await page.getByTestId("time-rate").selectOption("365");
  await page.getByTestId("toggle-time").click();
  await page.waitForTimeout(1_200);
  await expect(page.getByTestId("trail-buffer-reallocations")).toHaveText(trailReallocations);
  await page.getByTestId("toggle-time").click();

  await page.getByRole("button", { name: "Talk to Stars · Home: Earth and Moon" }).click();
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Stellar System (L2)", {
    timeout: 5_000,
  });
  await expect(page.getByTestId("orbits-layer")).toBeVisible();
});

test("flies from the Milky Way context to the observed Local Group", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 15_000 });

  await page.getByTestId("galaxy-catalog").click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Andromeda");
  await expect(page.getByTestId("target-andromeda-galaxy")).toContainText("2495 kly");
  await page
    .getByTestId("target-andromeda-galaxy")
    .getByRole("button", { name: /^View details for / })
    .click();
  await expect(page.getByRole("article", { name: "Andromeda Galaxy information" })).toContainText(
    "2.495 Mly",
  );
  await expect(page.getByRole("article", { name: "Andromeda Galaxy information" })).toContainText(
    "NASA/IPAC NED",
  );

  await page.getByTestId("fly-to-target").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING ANDROMEDA GALAXY", {
    timeout: 25_000,
  });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Local Galaxy Group (L5)");
  await expect(page.getByTestId("level-layer-note")).toContainText(
    "Galaxy centres and distances are observed",
  );

  await page.getByTestId("panel-menu").click();
  await page.getByTestId("toggle-panel-technical").click();
  await page.getByTestId("panel-menu").click();
  await expect(page.getByTestId("atlas-level")).toHaveText("L5 · GALAXY GROUP");
  await expect(page.getByTestId("atlas-blend")).toHaveText("100% GALAXY GROUP");

  await page.getByRole("button", { name: "Talk to Stars · Home: Earth and Moon" }).click();
  await expect(page.getByTestId("selected-target")).toContainText("Earth");
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L1", { timeout: 5_000 });
});
