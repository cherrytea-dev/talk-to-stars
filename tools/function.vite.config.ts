import { defineConfig } from "vite";

export default defineConfig({
  publicDir: false,
  envDir: false,
  build: {
    target: "node24",
  },
});
