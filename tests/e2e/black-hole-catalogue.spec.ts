import { expect, test } from "@playwright/test";
// Independent ICRS fixtures exercise the public shared-state boundary. Avoid
// importing the browser graph (which includes JSON modules) into Playwright's Node runner.
const destinations = {
  "gaia-bh1": {
    name: "Gaia BH1",
    ra: 262.17120816,
    dec: -0.58109202,
    distance: 477,
    mass: 9.62,
    host: "milky-way",
    hostName: "Milky Way",
  },
  "cygnus-x-1": {
    name: "Cygnus X-1",
    ra: 299.5903156,
    dec: 35.2016068,
    distance: 2220,
    mass: 21.2,
    host: "milky-way",
    hostName: "Milky Way",
  },
  "m33-x-7": {
    name: "M33 X-7",
    ra: 23.3922083,
    dec: 30.5364722,
    distance: 840000,
    mass: 15.65,
    host: "triangulum-galaxy",
    hostName: "Triangulum Galaxy",
  },
};
function position(ra: number, dec: number, distance: number) {
  const radians = Math.PI / 180;
  const x = Math.cos(dec * radians) * Math.cos(ra * radians);
  const y = Math.cos(dec * radians) * Math.sin(ra * radians);
  const z = Math.sin(dec * radians);
  const tilt = 23.4392911 * radians;
  const scale = distance * 30_856_775.813329633;
  return [
    x * scale,
    (-Math.sin(tilt) * y + Math.cos(tilt) * z) * scale,
    -(Math.cos(tilt) * y + Math.sin(tilt) * z) * scale,
  ];
}

test.use({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 0.5 });

test("flies to a nested Andromeda black hole and restores its host and scientific evidence", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await page.getByRole("tab", { name: "L5 Galaxy group" }).click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("M31*");
  const result = page.locator(".navigator-search-result").filter({ hasText: "M31*" });
  await expect(result).toContainText("Andromeda Galaxy › Black holes");
  await result.getByRole("button", { name: "Fly to M31*", exact: true }).click();
  const card = page.getByRole("article", { name: "M31* information", exact: true });
  await expect(card).toContainText("100 million Suns");
  await expect(card).toContainText("depth is unresolved");
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING M31*", {
    timeout: 45_000,
  });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L1");
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await expect(card).toContainText("no luminous accretion disk");
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  expect(new URL(page.url()).searchParams.get("hosts")?.split(",").slice(0, 4)).toEqual([
    "local-group",
    "andromeda-galaxy",
    "andromeda-galaxy-black-hole-field",
    "m31-star-system",
  ]);
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await expect(page.getByTestId("selected-target")).toContainText("M31*");
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L1");
  await page.screenshot({ path: "/tmp/space-travel-black-holes/m31-scientific.png" });
  expect(errors).toEqual([]);
});

for (const [id, backend] of [
  ["gaia-bh1", "webgl"],
  ["cygnus-x-1", "default"],
  ["m33-x-7", "webgl"],
] as const) {
  test(`approaches ${id} at its own mass scale (${backend})`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error" && /shader|WebGL|WebGPU|TSL|NodeMaterial/.test(message.text()))
        errors.push(message.text());
    });
    const object = destinations[id];
    const centre = position(object.ra, object.dec, object.distance);
    const radius = (2 * 6.6743e-11 * object.mass * 1.98847e30) / (299792458 ** 2 * 1000 * 1e6);
    const arrival = Math.max(
      radius * 30,
      object.distance * 30_856_775.813329633 * Number.EPSILON * 16,
    );
    const params = new URLSearchParams({
      p: [centre[0], centre[1], centre[2] + arrival].join(","),
      q: "0,0,0,1",
      s: "0.00001",
      target: id,
      rate: "0",
      hosts: `local-group,${object.host},black-hole-field,${id}-system`,
    });
    if (backend === "webgl") params.set("forceWebgl", "1");
    await page.goto(`/lab/solar?${params}`);
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
    await expect(page.getByTestId("selected-target")).toContainText(object.name);
    // The shared coordinates locate the catalogue system. Fly to its current component.
    await page.getByTestId("fly-to-target").click();
    await expect(page.getByTestId("flight-mode")).toContainText("ORBITING", { timeout: 45_000 });
    if (id === "m33-x-7") {
      // At M33 the precision floor sets a wider arrival. Dolly within the local orbit frame.
      await expect(page.getByTestId("orbit-target")).toHaveAttribute("aria-checked", "true");
      const canvas = page.getByTestId("flight-canvas").locator("canvas");
      // Twelve wheel ticks shrink the orbit to about 1/75 of the arrival distance.
      for (let step = 0; step < 12; step++) {
        await canvas.dispatchEvent("wheel", { deltaY: -240 });
      }
    }
    await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L1");
    const card = page.getByRole("article", { name: `${object.name} information`, exact: true });
    await expect(card).toContainText(object.hostName);
    if (id === "gaia-bh1") {
      await expect(card).toContainText("9.62 Suns");
      await expect(card).toContainText("dormant");
      await expect(card).toContainText("no luminous accretion disk");
    }
    if (id === "cygnus-x-1") {
      const distance = page.locator(".object-panel-heading output");
      const arrivalDistance = await distance.innerText();
      const date = await page.getByTestId("simulation-time").inputValue();
      await page.getByTestId("time-rate").selectOption("30");
      await page.getByTestId("toggle-time").click();
      await expect(page.getByTestId("simulation-time")).not.toHaveValue(date);
      await expect(distance).toHaveText(arrivalDistance);
      await page.getByTestId("toggle-time").click();
    }
    await page.getByRole("radio", { name: "Scientific", exact: true }).click();
    await page.getByRole("radio", { name: "Visual", exact: true }).click();
    await page.screenshot({ path: `/tmp/space-travel-black-holes/${id}-${backend}.png` });
    expect(errors).toEqual([]);
  });
}
