import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { planetCountQuery, validateQuerySpec } from "../../src/features/query/queryEngine";
const pack = JSON.parse(
  readFileSync(
    new URL("../../public/catalog/query/multiple-systems-v1.json", import.meta.url),
    "utf8",
  ),
) as {
  multipleSystems: {
    id: string;
    name: string;
    component_count: number | null;
    ordinary_star_count: number | null;
    component_kinds: string[];
  }[];
};
const rows = pack.multipleSystems.filter(
  (r) => r.component_count !== null && r.component_count >= 2,
);
const maximum = Math.max(...rows.map((r) => r.component_count!));
const leaders = rows.filter((r) => r.component_count === maximum);
const ordinaryMax = Math.max(
  ...rows.flatMap((r) => (r.ordinary_star_count === null ? [] : [r.ordinary_star_count])),
);
const ordinaryLeaders = rows.filter((r) => r.ordinary_star_count === ordinaryMax);
const holes = rows.filter((r) => r.component_kinds.includes("black-hole"));
test.use({ viewport: { width: 1100, height: 850 }, deviceScaleFactor: 1 });
for (const live of [false, true])
  test(`${live ? "live OpenAI" : "mocked provider"}: multiple systems use real counts, shared results and Fly`, async ({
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
        const input = route.request().postDataJSON(),
          message = input.message as string;
        if (message === "What can you do?") {
          await route.fulfill({ json: { plan: { kind: "capabilities", greeting: false } } });
          return;
        }
        const query = message.includes("eight planets")
          ? planetCountQuery(8)
          : validateQuerySpec({
              schemaVersion: 1,
              from: "multiple_systems",
              where: message.includes("Castor")
                ? { op: "eq", field: "name", value: "Castor" }
                : message.includes("чёрными")
                  ? { op: "contains", field: "component_kinds", value: "black-hole" }
                  : undefined,
              ...(message.includes("Castor") || message.includes("чёрными")
                ? {}
                : {
                    extremum: {
                      field: message.includes("обычных")
                        ? "ordinary_star_count"
                        : "component_count",
                      kind: "max",
                    },
                  }),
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
    async function ask(message: string, kind = "query") {
      await chat.getByRole("textbox").fill(message);
      const response = page.waitForResponse(
        (r) => r.url().endsWith("/api/ai/query") && r.request().method() === "POST",
      );
      await chat.getByRole("textbox").press("Enter");
      const body = await (await response).json();
      expect(body.plan.kind).toBe(kind);
      return body.plan;
    }
    await ask("What can you do?", "capabilities");
    await expect(chat).toContainText("Multiple stellar systems");
    const plan = await ask(
      "Кратные системы с максимальным числом компонентов, включая коричневые карлики",
    );
    expect(plan.query.extremum).toEqual({ field: "component_count", kind: "max" });
    const first = chat.getByRole("region", { name: "Query results", exact: true }).nth(0);
    await expect(first).toContainText(
      `${leaders.length} multiple ${leaders.length === 1 ? "system" : "systems"} found`,
    );
    await expect(chat.locator(".ai-query-content").last()).toContainText(`${maximum}`);
    await expect(
      first.getByRole("columnheader", { name: "Components", exact: true }),
    ).toBeVisible();
    const leader = first.getByRole("row").filter({
      has: page.getByRole("button", {
        name: `Select query system ${leaders[0].name}`,
        exact: true,
      }),
    });
    await leader.getByText("Sources and component counts", { exact: true }).click();
    await expect(leader).toContainText(`Reported components: ${maximum}`);
    await expect(leader).toContainText("not an exhaustive companion census");
    await expect(leader.getByRole("link").first()).toHaveAttribute("href", /^https:\/\//);
    await leader.getByRole("button", { name: /^Fly to query system/ }).click();
    await expect(page.getByTestId("selected-target")).toContainText(leaders[0].name, {
      timeout: 45_000,
    });
    await expect(page.getByTestId("flight-mode")).toContainText(/ORBITING/i, { timeout: 45_000 });
    const initial = JSON.parse(new URL(page.url()).searchParams.get("catalogQuery")!);
    expect(initial.scope.snapshotId).toMatch(/^atlas-multiple-systems@sha256:/);
    const ordinaryPlan = await ask(
      "Максимум только обычных звёзд, без остатков и коричневых карликов",
    );
    expect(ordinaryPlan.query.extremum).toEqual({ field: "ordinary_star_count", kind: "max" });
    const ordinary = chat.getByRole("region", { name: "Query results", exact: true }).nth(1);
    await expect(ordinary).toContainText(
      `${ordinaryLeaders.length} multiple ${ordinaryLeaders.length === 1 ? "system" : "systems"} found`,
    );
    await expect(
      ordinary.getByRole("columnheader", { name: "Ordinary star count", exact: true }),
    ).toBeVisible();
    expect(JSON.parse(new URL(page.url()).searchParams.get("catalogQuery")!).scope).toEqual(
      initial.scope,
    );
    await ask("Найди кратную систему Castor");
    const castor = chat.getByRole("region", { name: "Query results", exact: true }).nth(2);
    await expect(castor).toContainText("1 multiple system found");
    await castor.getByText("Sources and component counts", { exact: true }).click();
    await expect(castor).toContainText("Reported components: 7. Distinct identified members: 7");
    await ask("Покажи кратные системы с чёрными дырами");
    await expect(chat.getByTestId("query-result-count").last()).toContainText(
      `${holes.length} multiple systems found`,
    );
    await castor.getByRole("button", { name: "Select query system Castor", exact: true }).click();
    await expect(page.getByTestId("selected-target")).toContainText("Castor");
    await ask("Systems with eight planets");
    await expect(chat.getByTestId("query-result-count").last()).toContainText("2 systems found");
    const switched = JSON.parse(new URL(page.url()).searchParams.get("catalogQuery")!);
    expect(switched.from).toBe("systems");
    expect(switched.extremum).toBeUndefined();
    expect(errors).toEqual([]);
    await page.screenshot({ path: `test-results/ai-multiples-${live ? "live" : "mocked"}.png` });
  });
