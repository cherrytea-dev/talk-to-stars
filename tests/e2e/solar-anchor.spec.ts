import { expect, test } from "@playwright/test";
import { PerspectiveCamera, Vector3 } from "three";

test("keeps the distant Sun out of the local S-star scene", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Close to the shared Sgr A* anchor, looking toward the physically distant Sun.
  const camera = new PerspectiveCamera();
  camera.position.set(-13_956_214_655.649504, -24_949_378_077.63171, 253_734_510_036.00552);
  camera.lookAt(new Vector3());
  const params = new URLSearchParams({
    forceWebgl: "1",
    p: camera.position.toArray().join(","),
    q: camera.quaternion.toArray().join(","),
    s: "1000",
    target: "sagittarius-a-star",
    hosts: "local-group,milky-way,solar-neighbourhood,sgr-a-star-system,nearby-cluster-volume,laniakea",
  });
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  await expect(page.getByTestId("target-gc-s29")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Stellar System (L2)");
  // Earth-sky constellation layers are hidden in the S-star system.
  await expect(page.getByRole("switch", { name: "Constellation stars", exact: true })).toHaveCount(0);
  const bounds = await page.getByTestId("flight-canvas").boundingBox();
  expect(bounds).not.toBeNull();
  await page.mouse.click(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
  await expect(page.getByTestId("selected-target")).not.toContainText("Sun");
  await page.getByRole("button", { name: "Copy link" }).click();
  const state = new URL(page.url());
  expect(state.searchParams.get("target")).not.toBe("sun");
  expect(state.searchParams.get("hosts")?.split(",")[3]).toBe("sgr-a-star-system");
  expect(errors).toEqual([]);
});
