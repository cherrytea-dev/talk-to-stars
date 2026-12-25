import { loadEnv, type Plugin } from "vite";
import { createAiQueryHandler, DEFAULT_QUERY_MODEL } from "./aiQueryHandler";

export function aiQueryPlugin(): Plugin {
  let configuration = { apiKey: "", model: DEFAULT_QUERY_MODEL };
  const middleware = createAiQueryHandler({ configuration: () => configuration });
  return {
    name: "space-atlas-ai-query",
    configResolved(config) {
      const env = loadEnv(config.mode, config.root, "OPENAI_");
      configuration = {
        apiKey: env.OPENAI_API_KEY?.trim() ?? "",
        model: env.OPENAI_MODEL?.trim() || DEFAULT_QUERY_MODEL,
      };
    },
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
