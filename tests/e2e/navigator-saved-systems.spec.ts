import { expect, test } from "@playwright/test";

test("flies to saved KIC 5952403 from a fresh scene", async ({ page }) => {
  test.setTimeout(120_000);
  const systemId = "wds:system:19171+4116";
  await page.addInitScript((id) => {
    localStorage.setItem(
      "space-travel:navigator-saved-targets:v1",
      JSON.stringify([
        {
          id,
          catalogSystemId: id,
          scope: "stellar",
          label: "KIC 5952403",
          meta: "3 stars · 0 confirmed planets",
          color: "#ffdc99",
          breadcrumb: ["Stellar neighbourhood", "Catalogue stars", "KIC 5952403"],
          spatialNavigation: true,
          savedAt: 1,
        },
      ]),
    );
  }, systemId);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page.getByTestId("navigator-saved-tab").click();
  const navigator = page.getByRole("complementary", { name: "Space navigator" });
  const search = navigator.getByRole("searchbox", { name: /^Search (saved )?objects$/ });
  await search.fill("KIC 5952403");
  await navigator
    .getByTestId(`saved-target-${systemId}`)
    .getByText("KIC 5952403", { exact: true })
    .click();
  await expect(page.getByTestId("selected-target")).toContainText("KIC 5952403");
  await expect(page.getByTestId("top-bar-atlas-level")).toHaveAttribute("title", /19171\+4116/, {
    timeout: 60_000,
  });
  await expect(search).toHaveValue("KIC 5952403");
});

test("saves the current system independently of its selected component and restores it", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const systemId = "wds:system:07346+3153";
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Castor");
  await expect(
    page.getByTestId(`target-${systemId}`).getByTestId("navigator-object-type"),
  ).toHaveText("Stellar system");
  await page.getByRole("button", { name: "Fly to Castor", exact: true }).click();
  await expect(page.getByTestId("top-bar-atlas-level")).toHaveAttribute("title", /07346\+3153/, {
    timeout: 60_000,
  });

  const navigator = page.getByRole("complementary", { name: "Space navigator" });
  await expect(navigator.getByRole("searchbox", { name: "Search objects" })).toHaveValue("Castor");
  await navigator.getByRole("searchbox", { name: "Search objects" }).fill("");
  await navigator.getByTestId("target-msc:07346+3153:Aa").click();
  const root = navigator.getByTestId(`target-${systemId}`);
  await root.getByRole("button", { name: "Save Castor to Saved", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toContainText("Castor Aa");
  await expect(
    root.getByRole("button", { name: "Remove Castor from Saved", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("navigator-saved-tab").click();
  const saved = navigator.getByTestId(`saved-target-${systemId}`);
  await expect(saved).toBeVisible();
  await expect(saved).toContainText("Castor");

  // Start a fresh Solar System scene so the saved system must be materialized again.
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
  await page.getByTestId("navigator-saved-tab").click();
  await saved.getByRole("button", { name: "Fly to Castor", exact: true }).click();
  await expect(page.getByTestId("top-bar-atlas-level")).toHaveAttribute("title", /07346\+3153/, {
    timeout: 60_000,
  });
  await saved.getByRole("button", { name: "Remove Castor from Saved", exact: true }).click();
  await expect(saved).toHaveCount(0);
  await expect(page.getByTestId("navigator-saved-tab")).toContainText("Saved 0");
});
