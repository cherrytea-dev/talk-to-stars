import type { IncomingMessage, ServerResponse } from "node:http";

import type { Plugin } from "vite";

import { GAIA_SOURCE_PATH, gaiaSource } from "./gaiaSource";

export function gaiaTapPlugin(): Plugin {
  const middleware = (
    request: IncomingMessage,
    response: ServerResponse,
    next: (error?: unknown) => void,
  ) => {
    if (!request.url?.startsWith(GAIA_SOURCE_PATH)) {
      next();
      return;
    }
    return gaiaSource(request, response);
  };

  return {
    name: "space-atlas-gaia-tap-proxy",
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
