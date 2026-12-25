import { expect, test, type Page } from "./fixtures/authorMode";

const panels = [
  ".targets-panel",
  ".object-panel",
  ".view-panel",
  ".time-panel",
  ".telemetry-panel",
  ".help-panel",
  ".debug-panel",
].join(", ");

async function checkLayout(page: Page, selector: string) {
  const issues = await page.locator(selector).evaluateAll((elements) => {
    const visible = elements.filter((element) => element.getClientRects().length > 0);
    const errors: string[] = [];
    for (const [index, element] of visible.entries()) {
      const box = element.getBoundingClientRect();
      const label = element.className;
      if (
        box.left < -1 ||
        box.top < -1 ||
        box.right > innerWidth + 1 ||
        box.bottom > innerHeight + 1
      )
        errors.push(label + " extends beyond viewport");
      if (element.scrollWidth > element.clientWidth + 1)
        errors.push(label + " has horizontal overflow");
      for (const other of visible.slice(index + 1)) {
        const next = other.getBoundingClientRect();
        if (
          Math.min(box.right, next.right) - Math.max(box.left, next.left) > 1 &&
          Math.min(box.bottom, next.bottom) - Math.max(box.top, next.top) > 1
        )
          errors.push(label + " overlaps " + other.className);
      }
      // Check the visible part of each control, including controls in nested scroll regions.
      for (const control of element.querySelectorAll(
        "button, input, textarea, select, summary, a[href]",
      )) {
        if (!control.checkVisibility() || !control.getClientRects().length) continue;
        let { left, top, right, bottom } = control.getBoundingClientRect();
        for (let parent = control.parentElement; parent; parent = parent.parentElement) {
          const style = getComputedStyle(parent);
          const clip = parent.getBoundingClientRect();
          if (style.overflowY !== "visible") {
            top = Math.max(top, clip.top);
            bottom = Math.min(bottom, clip.bottom);
          }
          if (style.overflowX !== "visible") {
            left = Math.max(left, clip.left);
            right = Math.min(right, clip.right);
          }
        }
        if (right - left < 4 || bottom - top < 4) continue;
        const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
        if (!control.contains(hit))
          errors.push(
            label +
              " obscures " +
              (control.getAttribute("aria-label") ||
                control.textContent?.trim() ||
                control.tagName),
          );
      }
    }
    return errors;
  });
  expect(issues).toEqual([]);
}

test("keeps all seven desktop panels reachable together as the viewport narrows", async ({
  page,
}) => {
  await page.goto("/?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toHaveText("READY", { timeout: 30_000 });
  await page.getByTestId("panel-menu").click();
  await page.getByTestId("toggle-panel-technical").click();
  await page.getByTestId("toggle-panel-guide").click();
  await page.keyboard.press("Escape");
  const help = page.getByRole("region", { name: "Help and model accuracy" });
  await expect(help).toContainText("Q / [ · E / ]");
  await help.getByRole("button", { name: "Mouse look" }).click();
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.tagName)).toBe("CANVAS");
  await page.evaluate(() => document.exitPointerLock());
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator(panels)).toHaveCount(7);
    const header = (await page.locator(".top-bar").boundingBox())!;
    const time = (await page.locator(".time-panel").boundingBox())!;
    const camera = (await page.locator(".telemetry-panel").boundingBox())!;
    const navigator = (await page.locator(".targets-panel").boundingBox())!;
    const object = (await page.locator(".object-panel").boundingBox())!;
    expect(camera.x).toBe(header.x);
    expect(camera.x).toBe(time.x);
    expect(camera.width).toBe(time.width);
    expect(camera.y - (time.y + time.height)).toBeCloseTo(6);
    expect(navigator.y).toBe(header.y);
    expect(navigator.height).toBeCloseTo(object.height, 0);
    expect(navigator.width).toBeCloseTo((width - header.x * 2 - 24) / 3, 0);
    expect(object.y + object.height).toBeCloseTo(camera.y + camera.height, 0);
    expect(height - (camera.y + camera.height)).toBeCloseTo(header.y, 0);
    await checkLayout(page, ".top-bar, " + panels);
  }
  await page.getByTestId("close-panel-object").click();
  const mars = page.getByTestId("target-mars");
  await mars.getByText("Mars", { exact: true }).click();
  await expect(mars).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("close-panel-object")).toBeHidden();
  await mars.getByRole("button", { name: "View details for Mars" }).click();
  await expect(page.getByRole("article", { name: "Mars information" })).toBeVisible();
  await page.getByTestId("close-panel-object").click();
  const stack = (await page.locator(".right-panel-stack").boundingBox())!;
  await expect(page.locator(".targets-panel")).toBeVisible();
  expect((await page.locator(".targets-panel").boundingBox())!.height).toBe(stack.height);
  await page.getByRole("button", { name: "Talk to Stars", exact: true }).click();
  expect((await page.locator(".targets-panel").boundingBox())!.height).toBe(stack.height);
  const info = page.getByLabel("Time and reference frame");
  await info.click();
  await expect(page.locator("#time-reference")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#time-reference")).toBeHidden();
  await page.getByText("Model & accuracy", { exact: true }).click();
  await page.getByRole("link", { name: /JPL model/ }).scrollIntoViewIfNeeded();
  await checkLayout(page, ".top-bar, " + panels);
});

test.describe("touch layout", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  test("switches panels, preserves chat drafts and keeps the scene reachable in both orientations", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    // Include the unavailable-service notice in the smallest chat layout.
    await page.route("**/api/ai/status", (route) =>
      route.fulfill({ json: { configured: false, provider: "openai" } }),
    );
    await page.goto("/?forceWebgl=1");
    await expect(page.getByTestId("lab-status")).toHaveText("READY", { timeout: 30_000 });
    const choose = async (id: string) => {
      await page.getByTestId("panel-menu").tap();
      await checkLayout(page, ".panel-menu-popover");
      await page.getByTestId("select-panel-" + id).tap();
      await expect(page.locator(".panel-menu-popover")).toBeHidden();
    };
    await page.getByTestId("panel-menu").tap();
    const choices = page.getByRole("radiogroup", { name: "Visible panel" });
    await expect(choices.getByRole("radio")).toHaveCount(9);
    await expect(choices.getByRole("radio", { checked: true })).toHaveCount(1);
    const navigator = choices.getByRole("radio", { name: /^Navigator/ });
    await expect(navigator).toBeChecked();
    await navigator.tap();
    await expect(page.getByTestId("close-panel-navigator")).toBeVisible();
    await choose("scene");
    await expect(page.getByTestId("close-panel-navigator")).toBeHidden();
    await page.getByTestId("panel-menu").tap();
    await expect(choices.getByRole("radio", { name: "Show scene only" })).toBeChecked();
    await navigator.tap();
    const mars = page.getByTestId("target-mars");
    await mars.getByText("Mars", { exact: true }).tap();
    await expect(mars).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("close-panel-object")).toBeHidden();
    await mars.getByRole("button", { name: "View details for Mars" }).tap();
    await expect(page.getByRole("article", { name: "Mars information" })).toBeVisible();
    await page.getByRole("button", { name: "← Navigator" }).tap();
    await expect(mars).toBeInViewport();
    const search = page.getByRole("searchbox", { name: "Search objects" });
    await search.fill("Jupiter");
    await page.getByRole("button", { name: "View details for Jupiter", exact: true }).tap();
    await expect(page.getByRole("heading", { name: "Jupiter", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "← Navigator" }).tap();
    await expect(search).toHaveValue("Jupiter");
    for (const name of [/^Saved/, /^Queries$/]) {
      await page.getByRole("tab", { name }).tap();
      await checkLayout(page, ".top-bar, " + panels);
    }
    await page.getByRole("button", { name: "Talk to Stars", exact: true }).tap();
    const draft = page.getByRole("textbox", { name: "Ask the catalogue" });
    await draft.fill("Stars near Earth");
    for (const [width, height] of [
      [390, 844],
      [320, 568],
      [844, 390],
      [568, 320],
    ]) {
      await page.setViewportSize({ width, height });
      for (const id of [
        "view",
        "time",
        "camera",
        "guide",
        "technical",
        "object",
        "navigator",
        "chat",
      ]) {
        await choose(id);
        await expect(page.getByTestId("close-panel-" + id)).toBeVisible();
        await checkLayout(page, ".top-bar, " + panels);
        const uncovered = await page.getByTestId("flight-canvas").evaluate((canvas) => {
          const box = canvas.getBoundingClientRect();
          return canvas.contains(
            document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2),
          );
        });
        expect(uncovered).toBe(true);
        if (id === "guide") {
          await expect(page.getByText("Drag the scene", { exact: true })).toBeVisible();
          await expect(page.getByRole("button", { name: "Mouse look" })).toHaveCount(0);
        }
        if (id === "time") {
          expect((await page.locator(".top-bar").boundingBox())!.height).toBe(
            (await page.locator(".time-panel").boundingBox())!.height,
          );
          await page.getByLabel("Simulation speed").selectOption({ index: 1 });
        }
        if (id === "camera")
          await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
      }
      await expect(draft).toHaveValue("Stars near Earth");
      const usableChat = await draft.evaluate((input) => {
        const panel = input.closest(".targets-panel")!;
        const conversation = panel.querySelector(".ai-query-turns")!;
        const composer = input.closest("form")!;
        return (
          conversation.clientHeight >= 48 &&
          composer.getBoundingClientRect().bottom <= panel.getBoundingClientRect().bottom
        );
      });
      expect(usableChat).toBe(true);
    }
    await page.getByTestId("close-panel-chat").tap();
    await expect(page.locator(".flight-lab .glass-panel:visible")).toHaveCount(1);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByTestId("close-panel-view")).toBeVisible();
    await expect(page.getByTestId("close-panel-navigator")).toBeVisible();
  });
});
