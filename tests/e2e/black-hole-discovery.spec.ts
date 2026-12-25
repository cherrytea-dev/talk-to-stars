import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 0.5 });

test("discovers M31* through Andromeda and the nearby-galaxy batch through their host cards", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60_000 });
  const navigator = page.getByRole("complementary", { name: "Space navigator" });
  const search = navigator.getByRole("searchbox", { name: "Search objects" });
  await search.fill("M31");
  await navigator
    .getByTestId("target-andromeda-galaxy")
    .getByRole("button", { name: "View details for Andromeda Galaxy", exact: true })
    .click();
  const andromeda = page.getByRole("article", {
    name: "Andromeda Galaxy information",
    exact: true,
  });
  await andromeda.getByRole("button", { name: "Select M31*", exact: true }).click();
  await expect(page.getByTestId("selected-target")).toContainText("M31*");
  await page.getByTestId("fly-to-target").click();
  await expect(page.getByTestId("flight-mode")).toContainText("ORBITING M31*", {
    timeout: 45_000,
  });
  await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L1");

  for (const [query, id, name, hole] of [
    ["M81", "m81-pilot", "Bode's Galaxy", "M81*"],
    ["Centaurus A", "centaurus-a-pilot", "Centaurus A", "Centaurus A central black hole"],
    ["NGC4945", "ungc-ngc4945", "NGC4945", "NGC 4945 central black hole"],
    ["NGC4258", "m106-pilot", "Messier 106", "NGC 4258 central black hole"],
  ]) {
    await search.fill(query);
    await navigator
      .getByTestId(`target-${id}`)
      .getByRole("button", { name: `View details for ${name}`, exact: true })
      .click();
    const card = page.getByRole("article", { name: `${name} information`, exact: true });
    await card.getByRole("button", { name: `Select ${hole}`, exact: true }).click();
    await expect(page.getByTestId("selected-target")).toContainText(hole);
    const holeCard = page.getByRole("article", { name: `${hole} information`, exact: true });
    await expect(holeCard).toContainText("depth is unresolved");
    if (query === "M81") {
      await expect(holeCard).toContainText("47.8 million Suns");
      await page.getByTestId("fly-to-target").click();
      await expect(page.getByTestId("flight-mode")).toContainText("ORBITING M81*", {
        timeout: 45_000,
      });
      await expect(page.getByTestId("top-bar-atlas-level")).toContainText("L1");
      await page.getByRole("button", { name: "Copy link", exact: true }).click();
      expect(new URL(page.url()).searchParams.get("hosts")?.split(",")[1]).toBe("m81-pilot");
    }
  }
  expect(errors).toEqual([]);
});
