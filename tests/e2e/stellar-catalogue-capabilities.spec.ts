import { expect, test } from "@playwright/test";

test("flies to an inner barycentre and restores its stable topology address", async ({ page }) => {
  test.setTimeout(150000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30000 });
  await page.getByRole("tab", { name: "L3 Stellar neighbourhood" }).click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("Castor");
  await page.getByRole("button", { name: "Fly to Castor", exact: true }).click();
  // The wide-system overview may legitimately retain a small L2→L3 blend.
  // The host and addressable inner pair establish arrival before the close fly-to.
  await expect(page.getByTestId("top-bar-atlas-level")).toHaveAttribute("title", /07346\+3153/, {
    timeout: 45000,
  });
  const id = "wds:system:07346+3153#msc-subsystem-A";
  await expect(page.getByTestId(`target-${id}`)).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "Fly to Castor A", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toContainText("Castor A");
  await expect(
    page.getByRole("article", { name: "Castor A information", exact: true }),
  ).toContainText("not a luminous object");
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Stellar System (L2)", {
    timeout: 45000,
  });
  await page.getByRole("radio", { name: "Scientific", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toContainText("Castor A");
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("target")).toBe(id);
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30000 });
  await expect(page.getByTestId("selected-target")).toContainText("Castor A");
});

test("inspects and saves an unrenderable catalogue hierarchy without changing the camera target", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30000 });
  await page.getByRole("tab", { name: "L3 Stellar neighbourhood" }).click();
  await page.getByRole("searchbox", { name: "Search objects" }).fill("WDS 00017-3059");
  await expect(
    page.getByRole("button", { name: "Fly to WDS 00017-3059", exact: true }),
  ).toBeDisabled({ timeout: 30000 });
  await page
    .getByTestId("target-wds:system:00017-3059")
    .getByText("WDS 00017-3059", { exact: true })
    .click();
  await expect(page.getByTestId("stellar-structure-only")).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole("article", { name: "WDS 00017-3059 information" })).toContainText(
    "Orbital size",
  );
  await expect(page.getByTestId("selected-target")).toContainText("Earth");
  await page
    .getByRole("complementary", { name: "Selected object details" })
    .getByRole("button", { name: "Save WDS 00017-3059 to Saved", exact: true })
    .click();
  await page.getByRole("tab", { name: "Saved 1", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Fly to WDS 00017-3059", exact: true }),
  ).toBeDisabled({ timeout: 30000 });
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("catalogue"))
    .toBe("wds:system:00017-3059");
  await page.reload();
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30000 });
  await expect(page.getByTestId("stellar-structure-only")).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId("selected-target")).toContainText("Earth");
});

test("attaches a promoted Gaia source to its catalogue system using the offline identity index", async ({
  page,
}) => {
  test.setTimeout(120000);
  const sourceId = "1001751471970061184";
  // A deterministic saved-source fixture exercises promotion without a live Gaia API.
  const params = new URLSearchParams({
    forceWebgl: "1",
    p: "0,0,0",
    q: "0,0,0,1",
    s: "1",
    target: `gaia-catalog-${sourceId}`,
    source: sourceId,
    star: "101.55888,59.441669,13.31,0.1,12,1,5000",
  });
  await page.goto(`/lab/solar?${params}`);
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30000 });
  await page.getByRole("button", { name: "Fly to", exact: true }).click();
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("Stellar System (L2)", {
    timeout: 45000,
  });
  await page.getByRole("tab", { name: "L2–L1 Stellar system", exact: true }).click();
  await page.getByRole("button", { name: "Expand WDS 06462+5927 AB", exact: true }).click();
  await expect(page.getByTestId("target-msc:06462+5927:A")).toBeVisible();
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("hosts"))
    .toContain("wds:system:06462+5927");
});
