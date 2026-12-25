import { expect, test } from "@playwright/test";
import { PerspectiveCamera, Quaternion, Vector3 } from "three/webgpu";

test.use({ viewport: { width: 1200, height: 800 } });

for (const [body, launchFrom] of [
  ["venus", "camera"],
  ["mercury", "navigator"],
  ["venus", "object"],
] as const) {
  test(`plays ${body}'s formation with the standard Atlas ${launchFrom} and Time controls`, async ({
    page,
  }) => {
    await page.addInitScript((panel) => {
      localStorage.setItem("space-travel:panels", JSON.stringify({ [panel]: true }));
    }, launchFrom);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (
        /THREE\.LineLoop|THREE\.AttributeNode.*(particle|debris|escaping|surfaceState|surfaceVelocity|surfaceMotion|crustSkin)|Shader Error|Shader compilation failed/i.test(
          message.text(),
        )
      ) {
        errors.push(message.text());
      }
    });
    await page.goto(`/lab/solar?forceWebgl=1&p=0,0,0&q=0,0,0,1&s=1&rate=0&target=${body}`);
    const camera = page.getByRole("region", { name: "Camera controls" });
    const details = page.getByRole("complementary", { name: "Selected object details" });
    if (launchFrom === "navigator")
      await page.getByRole("searchbox", { name: "Search objects" }).fill(body);
    const navigatorResult = page.getByTestId(`target-${body}`);
    const launcher = (
      launchFrom === "camera" ? camera : launchFrom === "object" ? details : navigatorResult
    )
      .getByRole("button", { name: /Play formation film/ })
      .first();
    await expect(launcher).toBeEnabled({ timeout: 25_000 });
    let atlasURL = page.url();
    const canvas = await page.getByTestId("flight-canvas").locator("canvas").elementHandle();
    await launcher.click();

    const time = page.getByRole("region", { name: "Simulation time" });
    const slider = time.getByRole("slider", { name: "Replay timeline" });
    await expect(slider).toBeVisible();
    await expect(page.getByRole("heading", { name: "Proto-Mercury × Venus" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Back to Atlas" })).toHaveCount(0);
    await expect(page.getByTestId("flight-mode")).toHaveText(/TRAVELLING TO/);
    await expect
      .poll(async () => Number(await slider.inputValue()), { timeout: 20_000 })
      .toBeGreaterThan(0);
    expect(await canvas?.evaluate((element) => element.isConnected)).toBe(true);
    await expect(page.locator("canvas")).toHaveCount(1);

    if (launchFrom === "camera") {
      await slider.fill("260000");
      await expect(slider).toHaveAttribute("aria-valuetext", "2.4 s");
      await time.getByRole("button", { name: "First contact" }).click();
      await expect(time.getByRole("button", { name: "First contact" })).toHaveAttribute(
        "aria-current",
        "step",
      );
      await expect(time.getByTestId("toggle-time")).toHaveText("▶ Play");
      await expect(slider).toHaveAttribute("aria-valuetext", "3.4 s");
      const follow = camera.getByRole("combobox", { name: "Follow formation body" });
      await follow.selectOption("mercury");
      await expect(follow).toHaveValue("mercury");
      await expect(slider).toHaveAttribute("aria-valuetext", "3.4 s");
      await time.getByRole("button", { name: "Debris flight" }).click();
      await expect(slider).toHaveAttribute("aria-valuetext", "8.9 s");
      await slider.fill("866667");
      await expect(slider).toHaveAttribute("aria-valuetext", "11.5 s");
      await slider.fill("933333");
      await expect(slider).toHaveAttribute("aria-valuetext", "12.3 s");
      await time.getByRole("button", { name: "Present-day orbits" }).click();
      await expect(slider).toHaveAttribute("aria-valuetext", "13.0 s");
      await expect(follow).toHaveValue("mercury");
      await camera.getByRole("button", { name: "Copy link" }).click();
      atlasURL = page.url();
      const { searchParams } = new URL(atlasURL);
      const positions = await page.evaluate(async (date) => {
        const ephemerisModule = "/src/features/solar/jplApproximate.ts";
        const catalogModule = "/src/features/solar/solarCatalog.ts";
        const scaleModule = "/src/features/solar/solarScale.ts";
        const [{ calculateSolarPositions }, { SOLAR_OBJECTS_BY_ID }, { getDisplayPosition }] =
          await Promise.all([import(ephemerisModule), import(catalogModule), import(scaleModule)]);
        const ephemeris = calculateSolarPositions(new Date(date));
        return ["sun", "venus", "mercury"].map((id) =>
          getDisplayPosition(SOLAR_OBJECTS_BY_ID.get(id), "overview", (body: string) =>
            ephemeris.get(body),
          ).toArray(),
        );
      }, searchParams.get("time")!);
      const position = new Vector3().fromArray(searchParams.get("p")!.split(",").map(Number));
      const rotation = new Quaternion().fromArray(searchParams.get("q")!.split(",").map(Number));
      expect(position.length()).toBeLessThan(230);
      const project = new PerspectiveCamera(95, 1200 / 800, 0.01, 100_000);
      project.position.copy(position);
      project.quaternion.copy(rotation);
      project.updateMatrixWorld();
      for (const point of positions) {
        const body = new Vector3().fromArray(point).project(project);
        expect(Math.abs(body.x)).toBeLessThan(1);
        expect(Math.abs(body.y)).toBeLessThan(1);
        expect(Math.abs(body.z)).toBeLessThan(1);
      }

      await follow.selectOption("venus");
      await camera.getByRole("button", { name: "Copy link" }).click();
      atlasURL = page.url();
      const venusView = new URL(atlasURL).searchParams;
      const venusPosition = new Vector3().fromArray(venusView.get("p")!.split(",").map(Number));
      const venusRotation = new Quaternion().fromArray(venusView.get("q")!.split(",").map(Number));
      expect(venusPosition.distanceTo(position)).toBeLessThan(1e-8);
      expect(Math.abs(venusRotation.dot(rotation))).toBeCloseTo(1, 10);
      await camera.getByRole("button", { name: "Stop replay", exact: true }).click();
    } else {
      if (launchFrom === "navigator") {
        await expect(slider).toHaveAttribute("aria-valuetext", "13.0 s", { timeout: 18_000 });
        await expect(time.getByTestId("toggle-time")).toHaveText("▶ Play");
      }
      await time.getByRole("button", { name: "Exit replay" }).click();
    }

    await expect(slider).toBeHidden();
    await expect(time.getByRole("button", { name: "Now", exact: true })).toBeVisible();
    expect(page.url()).toBe(atlasURL);
    expect(errors).toEqual([]);
  });
}

for (const [level, x] of [
  ["L3", "100000000"],
  ["L4", "30000000000"],
  ["L5", "1500000000000"],
] as const) {
  test(`formation Play flies from ${level} and starts after reaching Venus`, async ({ page }) => {
    test.setTimeout(75_000);
    await page.addInitScript(() => {
      localStorage.setItem("space-travel:panels", JSON.stringify({ navigator: true }));
    });
    await page.goto(`/lab/solar?forceWebgl=1&p=${x},0,0&q=0,0,0,1&s=50000000000&target=sun`);
    const levelStatus = page.getByTestId("top-bar-atlas-level");
    await expect(levelStatus).toContainText(`(${level})`);
    await page.getByRole("searchbox", { name: "Search objects" }).fill("Venus");
    await page
      .getByTestId("target-venus")
      .getByRole("button", { name: "Play formation film — Venus", exact: true })
      .click();
    const timeline = page.getByRole("slider", { name: "Replay timeline" });
    await expect(timeline).toBeVisible();
    await expect
      .poll(async () => Number(await timeline.inputValue()), { timeout: 35_000 })
      .toBeGreaterThan(0);
    await expect(levelStatus).toHaveText(/\(L[012]\)/);
    await page.getByRole("button", { name: "Exit replay" }).click();
    await expect(timeline).toBeHidden();
  });
}
