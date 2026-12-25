import { expect, test } from "@playwright/test";

for (const [name, shock, heliopause] of [
  ["Voyager 1", "2004-12-16", "2012-08-25"],
  ["Voyager 2", "2007-08-30", "2018-11-05"],
]) {
  test(`seeks ${name} through its outer boundary crossings on the shared timeline`, async ({
    page,
  }) => {
    await page.goto("/lab/solar?forceWebgl=1");
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30000 });
    await page.getByRole("searchbox", { name: "Search objects" }).fill(name);
    await page.getByRole("button", { name: `Replay ${name} mission`, exact: true }).click();
    const timeline = page.getByRole("slider", { name: "Replay timeline" });
    await expect(timeline).toHaveAttribute("aria-valuetext", /^1977-/);
    await expect(page.getByTestId("simulation-time")).toHaveCount(0);
    await expect(page.getByTestId("time-rate")).toHaveCount(0);
    for (const [event, expected] of [
      [new RegExp(`^${name} .*termination shock|^${name} enters the heliosheath`), shock],
      [`${name} enters interstellar space`, heliopause],
    ] as const) {
      const marker = page.getByRole("button", { name: event });
      await marker.hover();
      await expect(page.getByRole("tooltip")).toContainText(expected);
      await marker.click();
      await expect(marker).toHaveAttribute("aria-current", "step");
      await expect(timeline).toHaveAttribute("aria-valuetext", new RegExp(`^${expected}`));
      await expect(page.getByTestId("toggle-time")).toContainText("Play");
    }
    await page.getByRole("button", { name: "Replay information" }).click();
    await expect(page.getByText(/Trajectory samples cover/)).toContainText("cubic Hermite");
    await expect(
      page.getByRole("link", { name: `${name} enters interstellar space source` }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await timeline.press("Home");
    await expect(timeline).toHaveAttribute("aria-valuetext", /^1977-/);
    await page.getByRole("button", { name: "Exit replay" }).click();
    await expect(page.getByTestId("simulation-time")).toBeVisible();
  });
}

test("shows BepiColombo's journey from a fixed view and moves in for the separation", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    localStorage.setItem(
      "space-atlas:visual-settings:v1",
      JSON.stringify({ orbit: { trailEnabled: false } }),
    );
  });
  await page.route("**/src/engine/rendering/FlightLab.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        `
        const updateBepiReplayVisuals = FlightLab.prototype.updateSpacecraftVisuals;
        FlightLab.prototype.updateSpacecraftVisuals = function (...args) {
          window.bepiReplayFrame = () => {
            const id = "bepicolombo";
            const runtime = this.objectRuntimes.get(id);
            const part = runtime.spacecraftSeparablePart;
            const trajectory = this.spacecraftMotionTrails.get(id)?.find(({ path }) => path.kind === "trajectory");
            return {
              ...this.getSnapshot(),
              distance: this.getAbsoluteCameraPosition().distanceTo(this.getObjectDisplayPosition(runtime.definition)),
              trailVisible: this.spacecraftTrailsRoot.visible && Boolean(trajectory?.trail.mesh.visible),
              partVisible: Boolean(runtime.spacecraftModel?.visible && part?.node.visible),
              separation: part?.node.position.distanceTo(part.attachedPosition) ?? 0,
            };
          };
          return updateBepiReplayVisuals.apply(this, args);
        }`,
    });
  });
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("BepiColombo");
  await page.getByRole("button", { name: "Replay BepiColombo mission", exact: true }).click();
  const camera = page.getByRole("region", { name: "Camera controls" });
  await camera.evaluate((element) => (element.style.width = "460px"));
  await expect(page.getByTestId("replay-mission")).toContainText("Stop mission");
  const layout = await camera.evaluate((element) => {
    const target = element.querySelector<HTMLElement>(".selected-target")!;
    const range = document.createRange();
    range.selectNodeContents(target);
    const panel = element.getBoundingClientRect();
    return {
      targetLines: range.getClientRects().length,
      controlsFit: [...element.querySelectorAll(".telemetry-actions button")].every((button) => {
        const box = button.getBoundingClientRect();
        return box.left >= panel.left && box.right <= panel.right;
      }),
    };
  });
  expect(layout).toEqual({ targetLines: 1, controlsFit: true });
  const timeline = page.getByRole("slider", { name: "Replay timeline" });
  const play = page.getByTestId("toggle-time");
  const getFrame = () =>
    page.evaluate(() =>
      (
        window as unknown as {
          bepiReplayFrame: () => {
            position: number[];
            quaternion: number[];
            simulationTime: string;
            timeRate: number;
            distance: number;
            trailVisible: boolean;
            partVisible: boolean;
            separation: number;
          };
        }
      ).bepiReplayFrame(),
    );
  const coordinates = (values: number[]) => values.map((value) => value.toFixed(7));

  await page.getByRole("button", { name: "Start of trajectory", exact: true }).click();
  const launch = await getFrame();
  expect(launch.distance).toBeCloseTo(0.32);
  await play.click();
  await expect
    .poll(
      async () => Date.parse((await getFrame()).simulationTime) - Date.parse(launch.simulationTime),
      {
        timeout: 15_000,
      },
    )
    .toBeGreaterThan(2 * 86_400_000);
  await play.click();
  const overview = await getFrame();
  expect(overview.distance).toBeGreaterThan(100);
  expect(overview.trailVisible).toBe(true);

  await page.getByRole("button", { name: "Mercury flyby 4", exact: true }).click();
  await expect(timeline).toHaveAttribute("aria-valuetext", /^2024-09-04 · 21:48/);
  expect(coordinates((await getFrame()).position)).toEqual(coordinates(overview.position));
  await play.click();
  await expect.poll(async () => (await getFrame()).timeRate).toBe(90);
  expect(coordinates((await getFrame()).quaternion)).toEqual(coordinates(overview.quaternion));
  await page.getByRole("button", { name: "Mercury orbit insertion", exact: true }).click();
  await expect(timeline).toHaveAttribute("aria-valuetext", /^2026-11-21 · 18:24/);
  expect(coordinates((await getFrame()).position)).toEqual(coordinates(overview.position));
  await timeline.press("End");
  await expect(timeline).toHaveAttribute("aria-valuetext", /^2026-11-25/);
  expect(coordinates((await getFrame()).position)).toEqual(coordinates(overview.position));

  await page
    .getByRole("button", { name: "Mercury Transfer Module separates", exact: true })
    .click();
  await expect(timeline).toHaveAttribute("aria-valuetext", /^2026-09-03 · 12:00/);
  await expect.poll(async () => (await getFrame()).partVisible).toBe(true);
  const attached = await getFrame();
  expect(attached.distance).toBeLessThan(0.05);
  expect(attached.separation).toBe(0);
  await page.getByRole("button", { name: "View details for BepiColombo", exact: true }).click();
  await expect(timeline).toBeVisible();
  await play.click();
  await expect.poll(async () => (await getFrame()).separation).toBeGreaterThan(10);
  const separating = await getFrame();
  expect(separating.partVisible).toBe(true);
  expect(separating.distance).toBeLessThan(0.05);
  expect(separating.trailVisible).toBe(false);
  await expect
    .poll(async () => coordinates((await getFrame()).position), { timeout: 14_000 })
    .toEqual(coordinates(overview.position));
  expect((await getFrame()).partVisible).toBe(false);
  expect((await getFrame()).trailVisible).toBe(true);
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Jupiter");
  await page.getByRole("button", { name: "View details for Jupiter", exact: true }).click();
  await expect(timeline).toHaveCount(0);
  await expect(page.getByTestId("simulation-time")).toBeVisible();
  await expect(page.getByTestId("time-rate")).toBeVisible();
  await expect(page.getByTestId("toggle-time")).toContainText("Play");
});
