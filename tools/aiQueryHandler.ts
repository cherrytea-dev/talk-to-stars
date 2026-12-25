import { knownVisitPlan } from "../src/features/ai/atlasDestinationNames";
import { createHash } from "node:crypto";
import {
  AI_QUERY_INSTRUCTIONS,
  AI_QUERY_RESPONSE_SCHEMA,
} from "../src/features/ai/aiQueryContract";
import { AI_QUERY_PROMPT_VERSION } from "../src/features/ai/querySkills";
import { QUERY_REGISTRY_VERSION } from "../src/features/query/queryCapabilities";
import type { IncomingMessage, ServerResponse } from "node:http";
import { AiQueryError, parseAiQueryRequest } from "../src/features/ai/aiQueryContract";
import {
  createOpenAiQueryProvider,
  type AiQueryProvider,
} from "../src/features/ai/openAiQueryProvider";

export const DEFAULT_QUERY_MODEL = "gpt-4.1-mini";

const MAX_BODY_BYTES = 32 * 1024;

function parseJson(buffer: Buffer): unknown {
  try {
    return JSON.parse(buffer.toString("utf8"));
  } catch {
    throw new AiQueryError("INVALID_AI_INPUT", "AI request is not valid JSON.");
  }
}

function bodyTooLarge() {
  return new AiQueryError("REQUEST_TOO_LARGE", "AI request exceeds 32 KiB.", 413);
}

async function readBody(
  request: IncomingMessage & { rawBody?: Buffer },
  signal: AbortSignal,
): Promise<unknown> {
  // Functions Framework consumes the stream before invoking an HTTP function.
  if (request.rawBody !== undefined) {
    if (request.rawBody.byteLength > MAX_BODY_BYTES) throw bodyTooLarge();
    return parseJson(request.rawBody);
  }
  if (request.readableEnded) throw new AiQueryError("INVALID_AI_INPUT", "Expected a JSON body.");
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let bytes = 0;
    const cleanup = () => {
      request.removeListener("data", data);
      request.removeListener("end", end);
      request.removeListener("error", error);
      signal.removeEventListener("abort", abort);
    };
    const error = (reason: unknown) => {
      cleanup();
      reject(reason);
    };
    const abort = () => {
      cleanup();
      request.resume();
      reject(new AiQueryError("AI_TIMEOUT", "AI request was cancelled or timed out.", 504));
    };
    const data = (chunk: Buffer | string) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      bytes += buffer.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        cleanup();
        request.resume();
        reject(bodyTooLarge());
        return;
      }
      chunks.push(buffer);
    };
    const end = () => {
      cleanup();
      try {
        resolve(parseJson(Buffer.concat(chunks)));
      } catch (reason) {
        reject(reason);
      }
    };
    if (signal.aborted) {
      abort();
      return;
    }
    request.on("data", data);
    request.once("end", end);
    request.once("error", error);
    signal.addEventListener("abort", abort, { once: true });
  });
}

export function createAiQueryHandler(options: {
  configuration: () => { apiKey: string; model: string };
  provider?: (config: { apiKey: string; model: string }) => AiQueryProvider;
  timeoutMs?: number;
  publicOrigin?: string;
}) {
  let activeRequests = 0;
  return async (request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const pathname = request.url?.split("?")[0];
    if (pathname !== "/api/ai/query" && pathname !== "/api/ai/status") {
      next();
      return;
    }
    const send = (status: number, value: unknown) => {
      if (response.destroyed || response.writableEnded) return;
      response.writeHead(status, {
        "content-type": "application/json",
        "cache-control": "no-store",
      });
      response.end(JSON.stringify(value));
    };
    const config = options.configuration();
    if (pathname === "/api/ai/status" && request.method === "GET") {
      send(200, {
        provider: "openai",
        model: config.model,
        configured: Boolean(config.apiKey),
        service: "local-query-translation",
        promptVersion: AI_QUERY_PROMPT_VERSION,
        registryVersion: QUERY_REGISTRY_VERSION,
        plannerFingerprint: createHash("sha256")
          .update(AI_QUERY_INSTRUCTIONS)
          .update(JSON.stringify(AI_QUERY_RESPONSE_SCHEMA))
          .digest("hex"),
      });
      return;
    }
    if (pathname !== "/api/ai/query" || request.method !== "POST") {
      send(405, { code: "METHOD_NOT_ALLOWED", message: "Use POST for query translation." });
      return;
    }
    if (
      request.headers.origin &&
      (options.publicOrigin
        ? request.headers.origin !== options.publicOrigin
        : request.headers.origin !== `http://${request.headers.host}` &&
          request.headers.origin !== `https://${request.headers.host}`)
    ) {
      send(403, {
        code: "ORIGIN_REJECTED",
        message: "AI requests must originate from this application.",
      });
      return;
    }
    if (!request.headers["content-type"]?.startsWith("application/json")) {
      send(415, { code: "CONTENT_TYPE", message: "AI requests require JSON." });
      return;
    }
    if (!config.apiKey) {
      send(503, {
        code: "AI_NOT_CONFIGURED",
        message:
          "OpenAI is not configured on the server. Manual catalogue filters remain available.",
      });
      return;
    }
    if (activeRequests >= 2) {
      send(429, {
        code: "AI_BUSY",
        message: "Two AI requests are already active. Try again shortly.",
      });
      return;
    }
    activeRequests++;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 20_000);
    const abort = () => {
      if (!response.writableEnded) controller.abort();
    };
    request.once("aborted", abort);
    response.once("close", abort);
    try {
      const body = await readBody(request, controller.signal);
      const input = parseAiQueryRequest(body);
      controller.signal.throwIfAborted();
      const plan =
        knownVisitPlan(input.message) ??
        (await (options.provider ?? createOpenAiQueryProvider)(config).plan(
          input,
          controller.signal,
        ));
      controller.signal.throwIfAborted();
      send(200, { plan });
    } catch (error) {
      if (controller.signal.aborted)
        send(504, {
          code: "AI_TIMEOUT",
          message:
            "AI translation was cancelled or exceeded its time budget. The previous query is retained.",
        });
      else if (error instanceof AiQueryError)
        send(error.status, { code: error.code, message: error.message });
      else
        send(502, {
          code: "AI_UNAVAILABLE",
          message:
            "AI translation is unavailable. The previous query and manual filters remain available.",
        });
    } finally {
      clearTimeout(timer);
      request.removeListener("aborted", abort);
      response.removeListener("close", abort);
      activeRequests--;
    }
  };
}
