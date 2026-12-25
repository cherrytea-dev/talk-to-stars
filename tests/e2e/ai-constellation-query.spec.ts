import { Quaternion, Vector3 } from "three/webgpu";
import {
  CONSTELLATION_SKY_FIGURES,
  CONSTELLATION_SKY_STARS,
} from "../../src/features/cosmos/constellationSkyFigures.generated";
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { planetCountQuery, validateQuerySpec } from "../../src/features/query/queryEngine";
const pack = JSON.parse(
  readFileSync(
    new URL("../../public/catalog/query/constellation-figure-stars-v1.json", import.meta.url),
    "utf8",
  ),
) as { stars: { constellation_id: string[]; distance_pc: number | null }[] };
const closeTotal = pack.stars.filter(
  (r) => r.constellation_id.includes("Ori") && r.distance_pc !== null && r.distance_pc < 100,
).length;

test.use({ viewport: { width: 1100, height: 850 }, deviceScaleFactor: 1 });
for (const live of [false, true])
  test(`${live ? "live OpenAI" : "mocked provider"}: multilingual constellation chat orients the sky and flies to stars`, async ({
    page,
  }) => {
    test.skip(live && process.env.ATLAS_AI_LIVE !== "1", "Explicit live API opt-in required.");
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    if (!live) {
      await page.route("**/api/ai/status", (route) =>
        route.fulfill({
          json: { configured: true, provider: "openai", model: "mocked-test-provider" },
        }),
      );
      await page.route("**/api/ai/query", async (route) => {
        const input = route.request().postDataJSON();
        const query = input.message.includes("eight planets")
          ? planetCountQuery(8)
          : validateQuerySpec({
              schemaVersion: 1,
              from: "constellation_stars",
              where: input.message.includes("closer")
                ? {
                    op: "and",
                    args: [
                      { op: "contains", field: "constellation_id", value: "Ori" },
                      { op: "lt", field: "distance_pc", value: 100, unit: "parsec" },
                    ],
                  }
                : { op: "contains", field: "constellation_id", value: "Ori" },
            });
        if (input.previousQuery?.from === query.from && input.previousQuery.scope.snapshotId)
          query.scope.snapshotId = input.previousQuery.scope.snapshotId;
        await route.fulfill({ json: { plan: { kind: "query", query } } });
      });
    }
    await page.goto("/lab/solar?forceWebgl=1");
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 45_000 });
    const navigator = page.getByRole("complementary", { name: "Space navigator" });
    const search = navigator.getByRole("searchbox", { name: "Search objects" });
    for (const alias of ["Большой Медведицы", "Grande Ourse", "Velka medvedice"]) {
      await search.fill(alias);
      await expect(navigator.getByTestId("target-constellation-uma")).toBeVisible();
    }
    await search.fill("");
    if (live) await page.getByRole("radio", { name: "Scientific", exact: true }).check();
    await page.getByRole("button", { name: "Talk to Stars", exact: true }).click();
    const chat = page.getByRole("region", { name: "AI catalogue chat" });
    async function ask(message: string) {
      await chat.getByRole("textbox").fill(message);
      const pending = page.waitForResponse(
        (r) => r.url().endsWith("/api/ai/query") && r.request().method() === "POST",
      );
      await chat.getByRole("textbox").press("Enter");
      const response = await pending;
      expect(response.status()).toBe(200);
      expect((await response.json()).plan.kind).toBe("query");
    }
    await ask("Покажи звёзды созвездия Ориона");
    const first = chat.getByRole("region", { name: "Query results", exact: true }).nth(0);
    await expect(first).toContainText("19 stars found");
    await expect(chat.locator(".ai-query-content").last()).toContainText("яркие звёзды рисунка");
    await expect(first.getByRole("columnheader", { name: "Distance (pc)" })).toBeVisible();
    const initial = JSON.parse(new URL(page.url()).searchParams.get("catalogQuery")!);
    expect(initial.from).toBe("constellation_stars");
    expect(initial.scope.snapshotId).toMatch(/^atlas-constellation-figure-stars@sha256:/);
    const tabit = first.getByRole("row").filter({
      has: page.getByRole("button", { name: "Select query object Tabit", exact: true }),
    });
    await tabit.getByText("Sources and coverage", { exact: true }).click();
    await expect(tabit).toContainText("not official IAU boundary membership");
    const fly = tabit.getByRole("button", { name: "Fly to query object Tabit", exact: true });
    await expect(fly).toBeEnabled();
    expect(
      await fly.evaluate((button) => {
        const a = button.getBoundingClientRect(),
          b = button.closest("aside")!.getBoundingClientRect();
        return a.left >= b.left && a.right <= b.right;
      }),
    ).toBe(true);
    await fly.click();
    await expect(page.getByTestId("selected-target")).toContainText("Tabit", { timeout: 45_000 });
    await expect(page.getByTestId("flight-mode")).toContainText(/ORBITING/i, { timeout: 45_000 });
    await first
      .getByRole("button", { name: "Highlight constellation · Orion", exact: true })
      .click();
    await expect(page.getByTestId("selected-target")).toContainText("Earth");
    await expect(
      first.getByRole("button", { name: "Highlight constellation · Orion", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT", { timeout: 45_000 });
    const endpoints = new Set(
      CONSTELLATION_SKY_FIGURES.find((f) => f.id === "Ori")!.segments.flat(),
    );
    const direction = CONSTELLATION_SKY_STARS.filter((s) => endpoints.has(s.id))
      .reduce((sum, star) => {
        const ra = (star.raDegrees * Math.PI) / 180,
          dec = (star.decDegrees * Math.PI) / 180;
        const equatorial = new Vector3(
          Math.cos(dec) * Math.cos(ra),
          Math.cos(dec) * Math.sin(ra),
          Math.sin(dec),
        );
        equatorial.applyAxisAngle(new Vector3(1, 0, 0), (-23.4392911 * Math.PI) / 180);
        return sum.add(new Vector3(equatorial.x, equatorial.z, -equatorial.y));
      }, new Vector3())
      .normalize();
    // Read the public share state after the camera turn rather than depending on private renderer hooks.
    await expect
      .poll(
        async () => {
          await page.getByRole("button", { name: "Copy link", exact: true }).click();
          const values = new URL(page.url()).searchParams.get("q")!.split(",").map(Number);
          return new Vector3(0, 0, -1)
            .applyQuaternion(new Quaternion().fromArray(values))
            .dot(direction);
        },
        { timeout: 20_000 },
      )
      .toBeGreaterThan(0.98);
    await page.screenshot({
      path: `test-results/constellation-highlight-${live ? "live" : "mocked"}.png`,
    });
    await ask("Of those, only closer than 100 pc");
    await expect(chat.getByTestId("query-result-count").last()).toContainText(
      `${closeTotal} stars found`,
    );
    const refined = JSON.parse(new URL(page.url()).searchParams.get("catalogQuery")!);
    expect(refined.scope).toEqual(initial.scope);
    await ask("Systems with eight planets");
    await expect(chat.getByTestId("query-result-count").last()).toContainText("2 systems found");
    // A second press clears the annotation without moving the camera or changing results.
    await first
      .getByRole("button", { name: "Highlight constellation · Orion", exact: true })
      .click();
    await expect(
      first.getByRole("button", { name: "Highlight constellation · Orion", exact: true }),
    ).toHaveAttribute("aria-pressed", "false");
    // Historical constellation answers retain the correct domain after switching back to systems.
    await first
      .getByRole("button", { name: "Highlight constellation · Orion", exact: true })
      .click();
    await expect(page.getByTestId("selected-target")).toContainText("Earth");
    await first.getByRole("button", { name: "Select query object Tabit", exact: true }).click();
    await expect(
      first.getByRole("button", { name: "Highlight constellation · Orion", exact: true }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(errors).toEqual([]);
    await page.getByRole("complementary", { name: "Talk to Stars" }).screenshot({
      path: `test-results/ai-constellation-${live ? "live" : "mocked"}.png`,
    });
  });
