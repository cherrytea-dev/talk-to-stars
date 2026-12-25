import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { planetCountQuery, validateQuerySpec } from "../../src/features/query/queryEngine";
const pack = JSON.parse(
  readFileSync(new URL("../../public/catalog/query/atnf-objects-v1.json", import.meta.url), "utf8"),
) as {
  pulsars: {
    id: string;
    name: string;
    is_pulsar: boolean | null;
    spin_period_s: number | null;
    distance_pc: number | null;
  }[];
};
const fastTotal = pack.pulsars.filter(
  (r) => r.is_pulsar === true && r.spin_period_s !== null && r.spin_period_s < 0.01,
).length;
const closeTotal = pack.pulsars.filter(
  (r) =>
    r.is_pulsar === true &&
    r.spin_period_s !== null &&
    r.spin_period_s < 0.01 &&
    r.distance_pc !== null &&
    r.distance_pc < 1000,
).length;
const broad = { op: "eq", field: "is_pulsar", value: true } as const;
const fast = { op: "lt", field: "spin_period_s", value: 0.01, unit: "second" } as const;
test.use({ viewport: { width: 1100, height: 850 }, deviceScaleFactor: 1 });
for (const live of [false, true])
  test(`${live ? "live OpenAI" : "mocked provider"}: pulsar chat uses the common Worker, evidence, follow-ups and Fly`, async ({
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
        const message = input.message as string;
        if (message.includes("radius")) {
          await route.fulfill({
            json: {
              plan: {
                kind: "unsupported",
                reason:
                  "Measured pulsar radii are unavailable; the displayed radius is illustrative.",
                alternatives: [],
              },
            },
          });
          return;
        }
        if (message.includes("do?")) {
          await route.fulfill({ json: { plan: { kind: "capabilities", greeting: false } } });
          return;
        }
        const query = message.includes("eight planets")
          ? planetCountQuery(8)
          : validateQuerySpec({
              schemaVersion: 1,
              from: message.includes("3D") ? "atnf" : "pulsars",
              where: message.includes("J0437")
                ? { op: "eq", field: "name", value: "PSR J0437-4715" }
                : message.includes("3D")
                  ? { op: "eq", field: "navigable", value: false }
                  : {
                      op: "and",
                      args: [
                        broad,
                        fast,
                        ...(message.includes("closer")
                          ? [{ op: "lt", field: "distance_pc", value: 1000, unit: "parsec" }]
                          : []),
                      ],
                    },
            });
        if (input.previousQuery?.from === query.from && input.previousQuery.scope.snapshotId)
          query.scope.snapshotId = input.previousQuery.scope.snapshotId;
        await route.fulfill({ json: { plan: { kind: "query", query } } });
      });
    }
    await page.goto("/lab/solar?forceWebgl=1");
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 45_000 });
    await page.getByRole("button", { name: "Talk to Stars", exact: true }).click();
    const chat = page.getByRole("region", { name: "AI catalogue chat" });
    const ask = async (message: string, kind = "query") => {
      await chat.getByRole("textbox").fill(message);
      const pending = page.waitForResponse(
        (r) => r.url().endsWith("/api/ai/query") && r.request().method() === "POST",
      );
      await chat.getByRole("textbox").press("Enter");
      const response = await pending;
      expect(response.status()).toBe(200);
      expect((await response.json()).plan.kind).toBe(kind);
    };
    await ask("What can you do?", "capabilities");
    await expect(chat.locator(".ai-query-content").last()).toContainText("spin period");
    await expect(chat).toContainText("Pulsars (ATNF)");
    await ask("Pulsars with spin periods below 10 ms");
    await expect(chat.getByTestId("query-result-count").last()).toContainText(
      `${fastTotal} ATNF records found`,
    );
    await expect(
      chat.getByRole("table").last().getByRole("columnheader", { name: "Period (ms)" }),
    ).toBeVisible();
    const initial = JSON.parse(new URL(page.url()).searchParams.get("catalogQuery")!);
    expect(initial.from).toBe("pulsars");
    expect(initial.scope.snapshotId).toMatch(/^atlas-atnf-objects@sha256:/);
    await ask("Of those, only closer than 1 kpc");
    await expect(chat.getByTestId("query-result-count").last()).toContainText(
      `${closeTotal} ATNF records found`,
    );
    const follow = JSON.parse(new URL(page.url()).searchParams.get("catalogQuery")!);
    expect(follow.scope).toEqual(initial.scope);
    await ask("Find the pulsar PSR J0437-4715");
    const target = chat
      .getByRole("table")
      .nth(2)
      .getByRole("row")
      .filter({ hasText: "PSR J0437-4715" });
    await expect(target).toContainText("5.757452");
    await target.getByText("Sources and measurements", { exact: true }).click();
    await expect(target).toContainText("156.8");
    await expect(target).toContainText("not necessarily a geometric measurement");
    await expect(target.getByRole("link", { name: "ATNF 2.9.0", exact: true })).toHaveAttribute(
      "href",
      /^https:\/\/www.atnf.csiro.au/,
    );
    const fly = target.getByRole("button", { name: /^Fly to query object/ });
    expect(
      await fly.evaluate((button) => {
        const a = button.getBoundingClientRect(),
          b = button.closest("aside")!.getBoundingClientRect();
        return a.left >= b.left && a.right <= b.right;
      }),
    ).toBe(true);
    await fly.click();
    await expect(page.getByTestId("flight-mode")).toContainText(/ORBITING/i, { timeout: 45_000 });
    await expect(page.getByTestId("selected-target")).toContainText("Nearby millisecond pulsar");
    await ask("Systems with eight planets");
    await expect(chat.getByTestId("query-result-count").last()).toContainText("2 systems found");
    await target.getByRole("button", { name: /^Select query object/ }).click();
    await expect(page.getByTestId("selected-target")).toContainText("Nearby millisecond pulsar");
    const retained = page.url();
    await ask("Pulsars with measured radius below 15 km", "unsupported");
    expect(page.url()).toBe(retained);
    if (!live) {
      await ask("Show ATNF records unavailable for 3D navigation");
      await expect(chat.getByTestId("query-result-count").last()).toContainText(
        "74 ATNF records found",
      );
      await expect(
        chat
          .getByRole("table")
          .last()
          .getByRole("button", { name: /^Fly to/ })
          .first(),
      ).toBeDisabled();
      await expect(chat.getByRole("table").last()).toContainText("Table only");
    }
    expect(errors).toEqual([]);
    await page
      .getByRole("complementary", { name: "Talk to Stars" })
      .screenshot({ path: `test-results/ai-pulsars-${live ? "live" : "mocked"}.png` });
  });
