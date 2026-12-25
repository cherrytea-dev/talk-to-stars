import { expect, test } from "@playwright/test";

test("restores the banded DENIS-P J0255-4700 surface at L2 in both display modes", async ({ page }) => {
  await page.route("**/src/engine/rendering/FlightLab.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + `
      const update = FlightLab.prototype.updateStellarObjects;
      FlightLab.prototype.updateStellarObjects = function (...args) {
        const result = update.apply(this, args);
        const visual = this.stellarRuntimes.get("gaia-catalog-4752399493622045696")?.visual;
        window.denisSurface = visual?.photosphere.visible ? {
          mode: this.scaleMode,
          model: visual.photosphere.userData.visualModel,
          opaque: visual.photosphere.material === visual.photosphereMaterials.opaque,
          coronaOpacity: visual.corona.material.opacity,
        } : null;
        return result;
      };
    ` });
  });
  // Restored system overview with the camera 0.2 display units from its L9 component.
  const params = new URLSearchParams({
    p: "73950452.02364457,-128999655.64197311,-21290271.712697532",
    q: "-0.47351441982410475,-0.45267634499561904,-0.18134237981043877,0.7334733547885263",
    s: "0.5", target: "nearby-dwarf-system:03260000", catalogSystem: "nearby-dwarf-system:03260000",
    hosts: "local-group,milky-way,solar-neighbourhood,nearby-dwarf-system:03260000", rate: "0",
  });
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await expect(page.getByTestId("selected-target")).toContainText("DENIS-P J0255-4700");
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L2");
  for (const [label, mode] of [["Visual", "overview"], ["Scientific", "true"]]) {
    await page.getByRole("radio", { name: label, exact: true }).click();
    await expect.poll(() => page.evaluate(() => Reflect.get(window, "denisSurface"))).toEqual({
      mode, model: "brown-dwarf-banded-scarlet", opaque: true, coronaOpacity: 0,
    });
  }
});

test("flies to a cold brown dwarf and restores its offline catalogue identity", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const duplicateKeys: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("same key"))
      duplicateKeys.push(message.text());
  });
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("WISE 0855");
  await page.getByRole("button", { name: "Fly to WISE 0855-0714", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toContainText("WISE 0855-0714", {
    timeout: 60_000,
  });
  await expect(page.getByTestId("top-bar-atlas-level")).toHaveAttribute("title", /10020000/, {
    timeout: 60_000,
  });
  // The same component is reachable through the local stellar hierarchy.
  await page.getByRole("searchbox", { name: "Search objects" }).fill("");
  await page.getByRole("tab", { name: "L2–L1 Stellar system", exact: true }).click();
  await page.getByTestId("target-nearby-dwarf:10020000").click();
  await expect(
    page.getByText("Illustrative visibility (G unavailable)", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("ICRS · catalogue epoch", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("target"))
    .toBe("nearby-dwarf:10020000");
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await expect(page.getByTestId("selected-target")).toContainText("WISE 0855-0714");
  expect(duplicateKeys).toEqual([]);
});

test("enters the vicinity of the white dwarf Sirius B independently of its binary overview", async ({
  page,
}) => {
  const systemId = "wds:system:06451-1643:ab";
  const params = new URLSearchParams({
    p: "0,0,8",
    q: "0,0,0,1",
    s: "1",
    hosts: `local-group,milky-way,solar-neighbourhood,${systemId}`,
    target: "gaia-sirius-b",
    forceWebgl: "1",
  });
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await expect(page.getByTestId("selected-target")).toContainText("Sirius B");
  await page.getByTestId("fly-to-target").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING SIRIUS B", { timeout: 30_000 });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText(
    "Compact Object Vicinity (L1)",
  );
});

test("selects named dwarf components directly from Navigator search", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  const search = page.getByRole("searchbox", { name: "Search objects" });
  for (const [query, name, id, kind] of [
    ["Van Maanen's Star", "van Maanen's Star", "gaia-van-maanens-star", "White dwarf"],
    ["WISE 0855", "WISE 0855-0714", "nearby-dwarf:10020000", "Brown dwarf"],
    ["WISE 0855-0714", "WISE 0855-0714", "nearby-dwarf:10020000", "Brown dwarf"],
    ["Sirius B", "Sirius B", "gaia-sirius-b", "White dwarf"],
    ["Epsilon Indi Ba", "Epsilon Indi Ba", "epsilon-indi-ba", "Brown dwarf"],
    ["Epsilon Indi Bb", "Epsilon Indi Bb", "epsilon-indi-bb", "Brown dwarf"],
  ]) {
    await search.fill(query);
    const row = page.getByTestId("target-" + id);
    await expect(row.getByTestId("navigator-object-type")).toHaveText(kind);
    await row.getByRole("button", { name: "View details for " + name, exact: true }).click();
    await expect(page.getByTestId("selected-target")).toHaveText(name, { timeout: 20_000 });
    expect(errors).toEqual([]);
  }
});
