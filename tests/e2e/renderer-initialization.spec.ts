import { expect, test } from "@playwright/test";

test("allocates one WebGL canvas when StrictMode remounts the atlas", async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    const canvases = new WeakSet<HTMLCanvasElement>();
    const counter = window as Window & { atlasWebGlContextCount: number };
    counter.atlasWebGlContextCount = 0;
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      contextId: string,
      options?: unknown,
    ) {
      const context = Reflect.apply(getContext, this, [contextId, options]);
      if (
        context &&
        ["webgl", "webgl2", "experimental-webgl"].includes(contextId) &&
        !canvases.has(this)
      ) {
        canvases.add(this);
        counter.atlasWebGlContextCount += 1;
      }
      return context;
    } as typeof getContext;
  });

  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  expect(
    await page.evaluate(
      () => (window as Window & { atlasWebGlContextCount: number }).atlasWebGlContextCount,
    ),
  ).toBe(1);
  await expect(page.getByTestId("selected-target")).toContainText("Earth");
});
