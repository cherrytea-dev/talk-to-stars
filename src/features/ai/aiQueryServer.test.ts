import { EventEmitter } from "node:events";
import { PassThrough, Readable } from "node:stream";
import type { IncomingMessage, ServerResponse } from "node:http";
import { describe, expect, it, vi } from "vitest";
import { createAiQueryHandler } from "../../../tools/aiQueryHandler";
import type { AiQueryProvider } from "./openAiQueryProvider";

const plan = { kind: "clarification" as const, question: "По массе или диаметру?", options: [] };
function invoke(
  handler: ReturnType<typeof createAiQueryHandler>,
  options: {
    url?: string;
    method?: string;
    origin?: string;
    body?: string;
    rawBody?: Buffer;
    stream?: Readable;
  } = {},
) {
  const request = Object.assign(
    options.stream ??
      Readable.from([options.body ?? JSON.stringify({ message: "500 times bigger" })]),
    {
      url: options.url ?? "/api/ai/query",
      method: options.method ?? "POST",
      rawBody: options.rawBody,
      headers: {
        host: "127.0.0.1:4173",
        origin: options.origin ?? "http://127.0.0.1:4173",
        "content-type": "application/json",
      },
    },
  ) as unknown as IncomingMessage;
  return new Promise<{ status: number; body: Record<string, unknown> }>((resolve) => {
    let status = 0;
    const response = Object.assign(new EventEmitter(), {
      destroyed: false,
      writableEnded: false,
      writeHead(code: number) {
        status = code;
      },
      end(body: string) {
        response.writableEnded = true;
        resolve({ status, body: JSON.parse(body) });
      },
    });
    handler(request, response as unknown as ServerResponse, () =>
      resolve({ status: 404, body: {} }),
    );
  });
}

describe("AI HTTP boundary", () => {
  it("reports configuration without credentials and leaves unrelated routes alone", async () => {
    const handler = createAiQueryHandler({
      configuration: () => ({ apiKey: "server-secret-test", model: "configured-model" }),
    });
    const status = await invoke(handler, { url: "/api/ai/status", method: "GET" });
    expect(status.body).toMatchObject({
      configured: true,
      provider: "openai",
      model: "configured-model",
    });
    expect(JSON.stringify(status.body)).not.toContain("server-secret-test");
    expect((await invoke(handler, { url: "/unrelated" })).status).toBe(404);
  });

  it("does not invoke a provider without a key or from a foreign origin", async () => {
    const provider = vi.fn<() => AiQueryProvider>();
    const absent = createAiQueryHandler({
      configuration: () => ({ apiKey: "", model: "test" }),
      provider,
    });
    expect((await invoke(absent)).body.code).toBe("AI_NOT_CONFIGURED");
    const foreign = createAiQueryHandler({
      configuration: () => ({ apiKey: "test", model: "test" }),
      provider,
    });
    expect((await invoke(foreign, { origin: "https://untrusted.invalid" })).status).toBe(403);
    expect(provider).not.toHaveBeenCalled();
  });

  it("validates input before invoking the provider and bounds request bytes", async () => {
    const provider = vi.fn(() => ({ plan: vi.fn(async () => plan) }));
    const handler = createAiQueryHandler({
      configuration: () => ({ apiKey: "test", model: "test" }),
      provider,
    });
    expect((await invoke(handler, { body: "invalid JSON" })).status).toBe(400);
    expect(
      (await invoke(handler, { body: JSON.stringify({ message: "x".repeat(2001) }) })).status,
    ).toBe(400);
    expect((await invoke(handler, { body: "x".repeat(33 * 1024) })).status).toBe(413);
    expect(provider).not.toHaveBeenCalled();
    expect(await invoke(handler)).toMatchObject({ status: 200, body: { plan } });
  });

  it("times out an unfinished request body and releases its slot", async () => {
    const provider = vi.fn(() => ({ plan: vi.fn(async () => plan) }));
    const handler = createAiQueryHandler({
      configuration: () => ({ apiKey: "test", model: "test" }),
      timeoutMs: 10,
      provider,
    });
    const stream = new PassThrough();
    expect((await invoke(handler, { stream })).status).toBe(504);
    stream.end();
    expect(provider).not.toHaveBeenCalled();
    expect((await invoke(handler)).status).toBe(200);
  });

  it("uses the framework's buffered body behind the configured Hosting origin", async () => {
    const publicOrigin = "https://stars.cherrytea.dev";
    const provider = vi.fn(() => ({ plan: vi.fn(async () => plan) }));
    const handler = createAiQueryHandler({
      configuration: () => ({ apiKey: "test", model: "test" }),
      publicOrigin,
      provider,
    });
    const buffered = (text: string, origin = publicOrigin) =>
      invoke(handler, { stream: new PassThrough(), rawBody: Buffer.from(text), origin });
    expect((await buffered(" ".repeat(32 * 1024) + "{}")).status).toBe(413);
    expect((await buffered("")).status).toBe(400);
    expect((await buffered("{}", "https://foreign.invalid")).status).toBe(403);
    expect(provider).not.toHaveBeenCalled();
    expect(await buffered(JSON.stringify({ message: "500 times bigger" }))).toMatchObject({
      status: 200,
      body: { plan },
    });
  });
});
