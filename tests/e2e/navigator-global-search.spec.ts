import { expect, test } from "@playwright/test";

test("reveals the selected object without locking manual tree navigation", async ({ page }) => {
  await page.goto("/lab/solar?forceWebgl=1&p=0,0,1000&q=0,0,0,1&s=1&target=thiazzi");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  const navigator = page.getByRole("complementary", { name: "Space navigator" });
  const tree = navigator.getByRole("tree", { name: "Catalog hierarchy" });
  const selected = tree.getByTestId("target-thiazzi");
  await expect(selected).toHaveAttribute("aria-selected", "true");
  await expect(selected).toHaveClass(/navigator-tree-row--selected/);
  await expect(selected).toBeInViewport();

  // Collapsing a selected object's ancestor must remain possible.
  await tree.getByRole("button", { name: "Collapse Saturn", exact: true }).click();
  await expect(selected).toHaveCount(0);
  await expect(tree.getByRole("button", { name: "Expand Saturn", exact: true })).toBeVisible();
  await tree.getByRole("button", { name: "Collapse Planets", exact: true }).click();

  // A selection made outside Navigator must reveal its new path as well.
  await page.getByRole("button", { name: "Talk to Stars · Home: Earth and Moon" }).click();
  await expect(tree.getByTestId("target-earth")).toHaveAttribute("aria-selected", "true");
  await expect(tree.getByTestId("target-earth")).toBeInViewport();
  await expect(tree.getByTestId("target-saturn")).toHaveAttribute("aria-selected", "false");

  // Deep selections stay visible and do not initiate a flight.
  const search = navigator.getByRole("searchbox", { name: /^Search (saved )?objects$/ });
  // Settle the system view first: a level transition normalizes moons to their parent.
  await search.fill("Gonggong");
  await navigator
    .getByTestId("target-gonggong")
    .getByRole("button", { name: "View details for Gonggong", exact: true })
    .click();
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Stellar System (L2)");
  await search.fill("Xiangliu");
  await page.getByRole("button", { name: "Close Object panel", exact: true }).click();
  const xiangliu = navigator.getByTestId("target-xiangliu");
  await xiangliu.getByRole("button", { name: "View details for Xiangliu", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("article", { name: "Xiangliu information", exact: true }),
  ).toBeVisible();
  await expect(search).toHaveValue("Xiangliu");
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");
  await search.fill("");
  await expect(tree.getByTestId("target-xiangliu")).toHaveAttribute("aria-selected", "true");
  await expect(tree.getByTestId("target-xiangliu")).toBeInViewport();
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");
});

test("searches before choosing a level and keeps result kinds and saved scopes", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  const navigator = page.getByRole("complementary", { name: "Space navigator" });
  const search = navigator.getByRole("searchbox", { name: /^Search (saved )?objects$/ });
  const scopeTabs = navigator.getByRole("tablist", { name: "Atlas scope" });
  expect((await search.boundingBox())!.y).toBeLessThan((await scopeTabs.boundingBox())!.y);

  await search.fill("Castor");
  const castor = navigator.getByTestId("target-wds:system:07346+3153");
  await expect(castor.getByTestId("navigator-object-type")).toHaveText("Stellar system");
  await expect(castor).toContainText("Stellar neighbourhood");
  await expect(navigator.getByRole("button", { name: "Fly to Castor", exact: true })).toHaveCount(
    1,
  );
  await navigator.getByRole("tab", { name: "L5 Galaxy group", exact: true }).click();
  await expect(search).toHaveValue("Castor");
  await expect(castor).toBeVisible();
  await castor.getByRole("button", { name: "Save Castor to Saved", exact: true }).click();
  await expect
    .poll(async () =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("space-travel:navigator-saved-targets:v1") ?? "[]")[0]
            ?.scope,
      ),
    )
    .toBe("stellar");
  await navigator.getByTestId("navigator-saved-tab").click();
  await expect(navigator.getByTestId("saved-target-wds:system:07346+3153")).toBeVisible();
  await navigator.getByRole("tab", { name: "Explore", exact: true }).click();

  for (const [query, id, kind] of [
    ["Earth", "earth", "Planet"],
    ["Moon", "moon", "Moon · natural satellite"],
    ["M31", "andromeda-galaxy", "Galaxy"],
  ]) {
    await search.fill(query);
    const result = navigator.getByTestId(`target-${id}`);
    await expect(result).toHaveCount(1);
    await expect(result.getByTestId("navigator-object-type")).toHaveText(kind);
  }
  // Details keep the query and camera; clearing the query reveals the object's tree.
  await navigator
    .getByTestId("target-andromeda-galaxy")
    .getByRole("button", { name: "View details for Andromeda Galaxy", exact: true })
    .click();
  await expect(search).toHaveValue("M31");
  await expect(
    navigator.getByRole("tab", { name: "L5 Galaxy group", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("selected-target")).toContainText("Andromeda Galaxy");
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");
  await search.fill("");
  await expect(navigator.getByRole("tree", { name: "Catalog hierarchy" })).toBeVisible();

  await search.fill("WDS 00017-3059");
  const unavailable = navigator.getByTestId("target-wds:system:00017-3059");
  await expect(
    unavailable.getByRole("button", { name: "Fly to WDS 00017-3059", exact: true }),
  ).toBeDisabled();
  await unavailable.getByText("WDS 00017-3059", { exact: true }).click();
  await expect(page.getByTestId("stellar-structure-only")).toBeVisible();
  await expect(page.getByTestId("selected-target")).toContainText("Andromeda Galaxy");
});

test("flies from search rows and preserves the query across flight and Saved", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  const navigator = page.getByRole("complementary", { name: "Space navigator" });
  const search = navigator.getByRole("searchbox", { name: /^Search (saved )?objects$/ });
  await search.fill("Mars");
  const mars = navigator.getByTestId("target-mars");
  await mars.getByRole("button", { name: "Save Mars to Saved", exact: true }).focus();
  await page.keyboard.press("Space");
  await expect(navigator.getByTestId("navigator-saved-tab")).toContainText("Saved 1");
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");
  await mars.getByText("Mars", { exact: true }).click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING MARS", {
    timeout: 30_000,
  });
  await expect(search).toHaveValue("Mars");
  await expect(mars).toBeVisible();

  await navigator.getByTestId("navigator-saved-tab").click();
  await expect(search).toHaveValue("Mars");
  const saved = navigator.getByTestId("saved-target-mars");
  await page.getByRole("button", { name: "Talk to Stars · Home: Earth and Moon" }).click();
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");
  await saved.getByRole("button", { name: "View details for Mars", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("selected-target")).toContainText("Mars");
  await expect(page.getByTestId("flight-mode")).toHaveText("FREE FLIGHT");
  await saved.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING MARS", {
    timeout: 30_000,
  });
  await expect(search).toHaveValue("Mars");

  await navigator.getByRole("tab", { name: "Explore", exact: true }).click();
  await search.fill("Venus");
  await navigator.getByTestId("target-venus").focus();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING VENUS", {
    timeout: 30_000,
  });
  await expect(search).toHaveValue("Venus");
  await search.fill("Jupiter");
  await navigator.getByRole("button", { name: "Fly to Jupiter", exact: true }).click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING JUPITER", {
    timeout: 30_000,
  });
  await expect(search).toHaveValue("Jupiter");
});
