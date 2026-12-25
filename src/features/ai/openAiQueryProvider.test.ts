import { describe, expect, it, vi } from "vitest";
import { planetCountQuery } from "../query/queryEngine";
import { createOpenAiQueryProvider } from "./openAiQueryProvider";

const request = { message: "Системы с четырьмя планетами", history: [], previousQuery: null };
const valid = {
  schemaVersion: 1,
  outcome: {
    kind: "query",
    draft: {
      where: { op: "eq", field: "catalogued_confirmed_planet_count", value: 4, unit: "count" },
      orderBy: [{ field: "id", direction: "asc" }],
      limit: 100,
    },
  },
};
const response = (value: unknown) =>
  new Response(
    JSON.stringify({
      status: "completed",
      output: [
        { type: "message", content: [{ type: "output_text", text: JSON.stringify(value) }] },
      ],
    }),
  );

describe("OpenAI Responses query provider", () => {
  it("uses strict structured output, bounded output tokens and server-only authentication", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(response(valid));
    const provider = createOpenAiQueryProvider({
      apiKey: "server-only-test-key",
      model: "configured-model",
      fetch: transport,
    });
    expect(await provider.plan(request, new AbortController().signal)).toEqual({
      kind: "query",
      query: planetCountQuery(),
    });
    const [url, init] = transport.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer server-only-test-key" });
    const body = JSON.parse(init?.body as string);
    expect(body).toMatchObject({
      store: false,
      model: "configured-model",
      max_output_tokens: 2000,
      tools: [],
      text: { format: { type: "json_schema", strict: true } },
    });
    expect(init?.body).not.toContain("server-only-test-key");
  });

  it("allows one semantic repair, then fails closed rather than broadening the query", async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        response({
          ...valid,
          outcome: {
            kind: "query",
            draft: {
              ...valid.outcome.draft,
              where: { op: "eq", field: "invented_mass", value: 4 },
            },
          },
        }),
      )
      .mockResolvedValueOnce(response(valid));
    const provider = createOpenAiQueryProvider({ apiKey: "test", model: "test", fetch: transport });
    await expect(provider.plan(request, new AbortController().signal)).resolves.toMatchObject({
      kind: "query",
    });
    expect(transport).toHaveBeenCalledTimes(2);
    expect(JSON.parse(transport.mock.calls[1][1]?.body as string).input[0].content).toContain(
      "validationDiagnostic",
    );
    const invalid = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => response({ kind: "query", sql: "DROP DATABASE" }));
    await expect(
      createOpenAiQueryProvider({ apiKey: "test", model: "test", fetch: invalid }).plan(
        request,
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ code: "INVALID_AI_PLAN" });
    expect(invalid).toHaveBeenCalledTimes(2);
  });

  it("does not retry an authentication/permission error or expose its body", async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("Sensitive upstream detail", { status: 403 }));
    await expect(
      createOpenAiQueryProvider({ apiKey: "private-test", model: "test", fetch: transport }).plan(
        request,
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({
      code: "AI_FORBIDDEN",
      message: expect.not.stringContaining("Sensitive"),
    });
    expect(transport).toHaveBeenCalledOnce();
  });

  it("rejects incomplete and refusal responses without manufacturing a result", async () => {
    for (const payload of [
      { status: "incomplete", output: [] },
      { status: "completed", output: [{ type: "message", content: [{ type: "refusal" }] }] },
    ]) {
      const transport = vi
        .fn<typeof fetch>()
        .mockResolvedValue(new Response(JSON.stringify(payload)));
      await expect(
        createOpenAiQueryProvider({ apiKey: "test", model: "test", fetch: transport }).plan(
          request,
          new AbortController().signal,
        ),
      ).rejects.toThrow();
      expect(transport).toHaveBeenCalledOnce();
    }
  });

  it("does not send a request after cancellation", async () => {
    const transport = vi.fn<typeof fetch>();
    const controller = new AbortController();
    controller.abort();
    await expect(
      createOpenAiQueryProvider({ apiKey: "test", model: "test", fetch: transport }).plan(
        request,
        controller.signal,
      ),
    ).rejects.toThrow();
    expect(transport).not.toHaveBeenCalled();
  });
});

it("repairs the reply language within the existing two-call budget", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      response({
        schemaVersion: 1,
        outcome: {
          kind: "unsupported",
          reason: "An interval guarantee is unavailable.",
          alternatives: [],
        },
      }),
    )
    .mockResolvedValueOnce(
      response({
        schemaVersion: 1,
        outcome: {
          kind: "unsupported",
          reason: "Гарантия по интервалу погрешности недоступна.",
          alternatives: [],
        },
      }),
    );
  const provider = createOpenAiQueryProvider({ apiKey: "test", model: "test", fetch: transport });
  await expect(
    provider.plan(
      { message: "Весь интервал массы выше 20 масс Солнца", history: [], previousQuery: null },
      new AbortController().signal,
    ),
  ).resolves.toMatchObject({
    kind: "unsupported",
    reason: "Гарантия по интервалу погрешности недоступна.",
  });
  expect(transport).toHaveBeenCalledTimes(2);
  const context = JSON.parse(
    JSON.parse(transport.mock.calls[1][1]?.body as string).input[0].content,
  );
  expect(context.responseLanguage).toBe("ru");
  expect(context.validationDiagnostic).toContain("wrong language");
});

it("keeps the current question after older context and uses low-variance sampling for GPT-4.1", async () => {
  const transport = vi.fn<typeof fetch>().mockResolvedValue(response(valid));
  const provider = createOpenAiQueryProvider({
    apiKey: "test",
    model: "gpt-4.1-mini",
    fetch: transport,
  });
  await provider.plan(
    { ...request, history: [{ role: "assistant", content: "Which quantity?" }] },
    new AbortController().signal,
  );
  const body = JSON.parse(transport.mock.calls[0][1]?.body as string);
  expect(body.temperature).toBe(0);
  expect(body.input).toHaveLength(2);
  expect(body.input[1]).toEqual({ role: "user", content: request.message });
  const context = JSON.parse(body.input[0].content);
  expect(context.recentConversation[0].content).toBe("Which quantity?");
});

it("repairs a schema-filled clarification instead of publishing internal planning text", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      response({
        schemaVersion: 1,
        outcome: {
          kind: "clarification",
          question:
            "The lastConfirmedQuery uses systems, but mass_class=stellar-mass and mass_solar>20 require objects. Choose the row type.",
          options: ["Objects with mass_solar>20", "Systems"],
        },
      }),
    )
    .mockResolvedValueOnce(
      response({
        schemaVersion: 1,
        outcome: {
          kind: "query",
          draft: {
            from: "objects",
            where: {
              op: "and",
              args: [
                { op: "eq", field: "mass_class", value: "stellar-mass", unit: null },
                { op: "gt", field: "mass_solar", value: 20, unit: "solar-mass" },
              ],
            },
            orderBy: [{ field: "id", direction: "asc" }],
            limit: 100,
          },
        },
      }),
    );
  const provider = createOpenAiQueryProvider({ apiKey: "test", model: "test", fetch: transport });
  const previousQuery = planetCountQuery();
  previousQuery.scope.snapshotId = "planetary:pinned";
  await expect(
    provider.plan(
      {
        message: "Stellar-mass black holes heavier than 20 solar masses",
        history: [],
        previousQuery,
      },
      new AbortController().signal,
    ),
  ).resolves.toMatchObject({
    kind: "query",
    query: { from: "objects", scope: { datasets: ["atlas-black-hole-objects"] } },
  });
  expect(transport).toHaveBeenCalledTimes(2);
  const context = JSON.parse(
    JSON.parse(transport.mock.calls[1][1]?.body as string).input[0].content,
  );
  expect(context.validationDiagnostic).toContain("internal schema identifiers");
});

it.each([
  ["А теперь хотя бы с пятью", "gte"],
  ["Now at most 5", "lte"],
])("repairs the inclusive comparison in %s", async (message, operator) => {
  const count = (op: string) => ({
    ...valid,
    outcome: {
      ...valid.outcome,
      draft: {
        ...valid.outcome.draft,
        where: { op, field: "catalogued_confirmed_planet_count", value: 5, unit: "count" },
      },
    },
  });
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(response(count("eq")))
    .mockResolvedValueOnce(response(count(operator)));
  const provider = createOpenAiQueryProvider({ apiKey: "test", model: "test", fetch: transport });
  await expect(
    provider.plan(
      { message, history: [], previousQuery: planetCountQuery() },
      new AbortController().signal,
    ),
  ).resolves.toMatchObject({ kind: "query", query: { where: { op: operator, value: 5 } } });
  expect(transport).toHaveBeenCalledTimes(2);
});
