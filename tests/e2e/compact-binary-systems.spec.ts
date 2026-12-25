import { expect, test } from "@playwright/test";
test.use({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 1 });
test("loads a catalogued V404 triple, navigates to its donor and restores the linked system", async ({
  page,
}) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/solar");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("V404 Cygni");
  await page.getByRole("button", { name: "Fly to V404 Cygni system", exact: true }).click();
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2", { timeout: 60000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("");
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING", { timeout: 45000 });
  await page.getByRole("slider", { name: "Field of view", exact: true }).press("Home");
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2");
  await page.screenshot({ path: test.info().outputPath("v404-projected-overview.png") });
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await page.screenshot({ path: test.info().outputPath("v404-projected-scientific.png") });
  await page.getByRole("radio", { name: "Visual", exact: true }).click();
  const transfer = page.getByRole("region", { name: "Mass transfer" });
  await expect(transfer).toContainText("Roche-lobe overflow");
  await transfer.getByRole("button", { name: "View transferring pair" }).click();
  await expect(page.getByTestId("selected-target")).toContainText("inner pair");
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING", { timeout: 45000 });
  await page.screenshot({ path: test.info().outputPath("v404-mass-transfer.png") });
  const donor = page.getByTestId("target-xrb:fortin-lmxb:v404cyg-f87e7469:donor");
  await expect(donor).toBeVisible();
  await expect(page.getByTestId("target-v404-cygni")).toBeVisible();
  await expect(page.getByTestId("target-xrb:fortin-lmxb:v404cyg-f87e7469:tertiary")).toBeVisible();
  await donor.click();
  await page.getByTestId("fly-to-target").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING", { timeout: 45000 });
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  expect(new URL(page.url()).searchParams.get("hosts")).toContain("v404-cygni-system");
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60000 });
  await expect(page.getByTestId("selected-target")).toContainText("donor");
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2", { timeout: 15000 });
  await expect(page.locator(".catalog-context")).toContainText("V404");
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await page.screenshot({ path: test.info().outputPath("v404-linked-system.png") });
  expect(errors).toEqual([]);
});

test("renders an imported accreting neutron star with catalogue provenance", async ({ page }) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Sco X-1");
  await page.getByRole("button", { name: "Fly to Sco X-1 system", exact: true }).click();
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2", { timeout: 60000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("");
  await page.getByRole("button", { name: "Fly to Sco X-1 compact object", exact: true }).click();
  await expect(page.getByTestId("neutron-star-display")).toBeVisible({ timeout: 45000 });
  await expect(
    page.getByRole("article", { name: "Sco X-1 compact object information", exact: true }),
  ).toContainText("Fortin");
  await expect(
    page.getByRole("article", { name: "Sco X-1 compact object information", exact: true }),
  ).toContainText("Radio beams are not inferred");
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await page.screenshot({ path: test.info().outputPath("sco-x1-remnant.png") });
  expect(errors).toEqual([]);
});

test("opens the focused wind of Cygnus X-1 at binary scale", async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && /shader|TSL|NodeMaterial/i.test(message.text()))
      errors.push(message.text());
  });
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Cygnus X-1");
  await page.getByRole("button", { name: "Fly to Cygnus X-1 system", exact: true }).click();
  const transfer = page.getByRole("region", { name: "Mass transfer" });
  await expect(transfer).toContainText("Focused stellar wind");
  await transfer.getByRole("button", { name: "View transferring pair" }).click();
  await expect(page.getByTestId("selected-target")).toContainText("inner pair");
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING", { timeout: 45000 });
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await page.screenshot({ path: test.info().outputPath("cygnus-x1-mass-transfer.png") });
  expect(errors).toEqual([]);
});

test("centers Her X-1 after arrival and keeps it centered during accelerated playback", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const record = "xrb:fortin-lmxb:hzher-fa51daaa";
  const params = new URLSearchParams({
    p: "-47237885207.31246,182261801645.44232,106101098196.68123",
    q: "-0.2090646129,0.2526840003,0.0560186942,0.9430295274",
    s: "1",
    hosts: `local-group,milky-way,solar-neighbourhood,${record}:system`,
    target: `${record}:compact`,
    time: "2000-01-01T12:00:00.000Z",
    rate: "30",
    forceWebgl: "1",
  });
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2");
  const play = page.getByTestId("toggle-time");
  if ((await play.innerText()).includes("Play")) await play.click();
  await page.getByTestId("fly-to-target").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING", { timeout: 45_000 });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Compact Object Vicinity (L1)");
  const distance = page.locator(".object-panel-heading output");
  const arrival = await distance.innerText();
  await expect(page.getByTestId("orbit-target")).toHaveAttribute("aria-checked", "true");
  const date = await page.getByTestId("simulation-time").inputValue();
  await expect(page.getByTestId("simulation-time")).not.toHaveValue(date);
  await expect(distance).toHaveText(arrival);
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L1");
});

test("opens the M33 X-7 donor with its model limitation and spectroscopy reference", async ({ page }) => {
  const params = new URLSearchParams({
    p: "0,0,8", q: "0,0,0,1", s: "1", forceWebgl: "1", target: "m33-x-7:donor", catalogSystem: "m33-x-7-system",
    hosts: "local-group,milky-way,solar-neighbourhood,m33-x-7-system",
  });
  await page.goto(`/lab/solar?${params}`);
  const details = page.getByRole("complementary", { name: "Selected object details" });
  await expect(details).toContainText("donor wind", { timeout: 30_000 });
  await expect(details.getByRole("link", { name: "Ramachandran et al. (2022)" })).toHaveAttribute(
    "href", "https://doi.org/10.1051/0004-6361/202243683",
  );
});
