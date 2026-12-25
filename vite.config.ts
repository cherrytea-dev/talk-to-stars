import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { gaiaTapPlugin } from "./tools/gaiaTapPlugin.ts";
import { aiQueryPlugin } from "./tools/aiQueryPlugin.ts";

export default defineConfig({
  // Catalog and audit scripts start their own Vite servers with the default cache.
  cacheDir: "node_modules/.vite-atlas",
  optimizeDeps: { include: ["react-dom", "react-dom/client"] },
  plugins: [react(), gaiaTapPlugin(), aiQueryPlugin()],
  server: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
  },
});
