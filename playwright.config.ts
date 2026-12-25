import { defineConfig, devices } from "@playwright/test";

const port = process.env.PLAYWRIGHT_PORT ?? "4173";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: "on-first-retry",
  },
  webServer: {
    command: `pnpm exec vite --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}/lab/flight`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: "chromium",
      // Full Chromium uses the regular headless GPU backend. Headless Shell
      // forces SwiftShader on macOS, making cold 3D flows CPU-bound.
      use: { ...devices["Desktop Chrome"], channel: "chromium" },
    },
  ],
});
