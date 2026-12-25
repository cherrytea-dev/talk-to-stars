import { afterEach, describe, expect, it, vi } from "vitest";
import { planetCountQuery } from "../query/queryEngine";
import { fetchAiQueryStatus, translateAiQuery } from "./aiQueryClient";

afterEach(() => vi.unstubAllGlobals());

describe("browser AI response validation", () => {
  it("rejects an invented field even if the HTTP endpoint returns success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              plan: {
                kind: "query",
                query: { ...planetCountQuery(), where: { op: "eq", field: "mass", value: 500 } },
              },
            }),
          ),
      ),
    );
    await expect(
      translateAiQuery(
        { message: "four", history: [], previousQuery: null },
        new AbortController().signal,
      ),
    ).rejects.toThrow("Unknown systems field");
  });

  it("does not let a returned query replace the confirmed snapshot", async () => {
    const previousQuery = planetCountQuery();
    previousQuery.scope.snapshotId = "confirmed";
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ plan: { kind: "query", query: planetCountQuery() } })),
      ),
    );
    await expect(
      translateAiQuery(
        { message: "same", history: [], previousQuery },
        new AbortController().signal,
      ),
    ).rejects.toThrow("confirmed snapshot");
  });

  it("distinguishes an unconfigured backend from a broken or absent backend", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ configured: false, provider: "openai", model: "test" })),
      ),
    );
    await expect(fetchAiQueryStatus(new AbortController().signal)).resolves.toMatchObject({
      configured: false,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>static app</html>")),
    );
    await expect(fetchAiQueryStatus(new AbortController().signal)).rejects.toThrow();
  });
});

describe("browser AI domain transitions", () => {
  it("allows a registered object domain while rejecting a carried planetary snapshot", async () => {
    const { validateQuerySpec } = await import("../query/queryEngine");
    const previousQuery = planetCountQuery();
    previousQuery.scope.snapshotId = "planetary:pinned";
    const objectQuery = validateQuerySpec({ schemaVersion: 1, from: "objects" });
    const respond = (query: unknown) =>
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response(JSON.stringify({ plan: { kind: "query", query } }))),
      );
    respond(objectQuery);
    await expect(
      translateAiQuery(
        { message: "Black holes", history: [], previousQuery },
        new AbortController().signal,
      ),
    ).resolves.toMatchObject({ kind: "query", query: { from: "objects" } });
    respond({ ...objectQuery, scope: { ...objectQuery.scope, snapshotId: "planetary:pinned" } });
    await expect(
      translateAiQuery(
        { message: "Black holes", history: [], previousQuery },
        new AbortController().signal,
      ),
    ).rejects.toThrow("confirmed snapshot");
  });
});
