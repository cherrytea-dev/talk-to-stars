import { expect, test, type Locator } from "@playwright/test";

test.use({ viewport: { width: 1000, height: 720 } });

async function expectSingleLineInside(text: Locator, container: Locator) {
  const box = await container.boundingBox();
  const lines = await text.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return Array.from(range.getClientRects(), ({ left, right }) => ({ left, right }));
  });
  expect(lines).toHaveLength(1);
  expect(lines[0].left).toBeGreaterThanOrEqual(box!.x);
  expect(lines[0].right).toBeLessThan(box!.x + box!.width - 1);
}

for (const [target, mass, diameter] of [
  ["sagittarius-a-star", "4.3 million × M☉", "18.2 × D☉"],
  ["cygnus-x-1", "21.2 × M☉", "0.00009 × D☉"],
]) {
  test(`fits both solar comparisons in the narrow ${target} card`, async ({ page }) => {
    await page.goto(`/lab/solar?forceWebgl=1&p=0,0,0&q=0,0,0,1&s=1&rate=0&target=${target}`);
    const comparison = page.getByRole("region", { name: "Black hole size compared with the Sun" });
    await expect(comparison).toBeVisible({ timeout: 30_000 });
    await expect(comparison.locator("dd")).toHaveText([mass, diameter]);
    for (const value of await comparison.locator("dd").all()) {
      await expectSingleLineInside(value, comparison);
    }
    expect(await comparison.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  });
}

test("keeps the WDS system distance together and its card actions reachable", async ({ page }) => {
  const system = "wds:system:11596-7813";
  // Camera beside the catalogue anchor, in the same 0.46 ly view as the reported split label.
  const params = new URLSearchParams({
    forceWebgl: "1",
    p: "-698289094,-3073010297,1335234627",
    q: "0,0,0,1",
    s: "1",
    rate: "0",
    time: "2026-11-30T00:00:00.000Z",
    target: system,
    catalogSystem: system,
  });
  await page.goto(`/lab/solar?${params}`);
  const panel = page.getByRole("complementary", { name: "Selected object details" });
  const title = panel.getByRole("heading", { name: "WDS 11596-7813", exact: true });
  await expect(title).toBeVisible({ timeout: 30_000 });
  await expect(panel).toContainText("8 catalogued components");
  // This WDS record has no confirmed-count coverage. Only model membership is known.
  await expect(panel.locator("dt").filter({ hasText: "Confirmed planets" })).toHaveCount(0);
  await expect(
    panel.locator("dt").filter({ hasText: "Planets in model" }).locator("+ dd"),
  ).toHaveText("0");
  const distance = panel.locator(".object-panel-heading output");
  await expect(distance).toHaveText("0.46 ly");
  await expectSingleLineInside(distance, panel);
  await panel.getByRole("button", { name: "Copy object link for WDS 11596-7813" }).click({ trial: true });
  await panel.getByRole("button", { name: "Save WDS 11596-7813 to Saved", exact: true }).click();
  await panel.getByRole("button", { name: "Close Object panel" }).click();
  await expect(panel).toBeHidden();
});
