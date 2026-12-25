import type { IncomingMessage, ServerResponse } from "node:http";
import { createAiQueryHandler, DEFAULT_QUERY_MODEL } from "./aiQueryHandler";

const handle = createAiQueryHandler({
  configuration: () => ({
    apiKey: process.env.OPENAI_API_KEY?.trim() ?? "",
    model: process.env.OPENAI_MODEL?.trim() || DEFAULT_QUERY_MODEL,
  }),
  publicOrigin: process.env.AI_PUBLIC_ORIGIN?.trim(),
});

export function aiChat(request: IncomingMessage, response: ServerResponse) {
  return handle(request, response, () => {
    response.writeHead(404, { "content-type": "application/json", "cache-control": "no-store" });
    response.end(JSON.stringify({ code: "NOT_FOUND", message: "Unknown AI route." }));
  });
}
