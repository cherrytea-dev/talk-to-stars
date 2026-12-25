// Exercise the packaged browser and both packaged HTTP entry points together.
// Do not load development middleware, local API keys or a running preview.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium, expect } from "@playwright/test";
import { preview } from "vite";
import { aiChat } from "../functions/ai-chat/dist/aiChat.js";
import { gaiaSource } from "../functions/gaia-source/dist/gaiaSource.js";

const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const server = await preview({
  configFile: false,
  envDir: false,
  preview: { host: "127.0.0.1", port: 4281, strictPort: true },
  plugins: [
    {
      name: "compiled-atlas-routes",
      configurePreviewServer({ middlewares }) {
        middlewares.use((request, response, next) => {
          if (request.url.startsWith("/api/ai/")) return aiChat(request, response);
          if (request.url.startsWith("/api/gaia/source/")) return gaiaSource(request, response);
          next();
        });
      },
    },
  ],
});
const baseURL = "http://127.0.0.1:4281";
let browser;
try {
  const ai = await fetch(baseURL + "/api/ai/status");
  assert.equal(ai.status, 200);
  assert.equal((await ai.json()).service, "local-query-translation");
  const gaia = await fetch(baseURL + "/api/gaia/source/invalid");
  assert.equal(gaia.status, 400);
  assert.match((await gaia.json()).error, /numeric Gaia/);
  browser = await chromium.launch({ channel: "chromium", args: ["--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ baseURL });
  await page.goto("/lab/solar?forceWebgl=1");
  await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 60000 });
  await expect(page.getByRole("button", { name: "Version " + version, exact: true })).toBeVisible();
  await expect(page.getByTestId("selected-target")).toContainText("Earth");
  const navigator = page.getByRole("complementary", { name: "Space navigator" });
  await navigator.getByRole("searchbox", { name: /^Search (saved )?objects$/ }).fill("Castor");
  await expect(navigator.getByTestId("target-wds:system:07346+3153")).toBeVisible();
  await page.getByRole("button", { name: "Talk to Stars", exact: true }).click();
  await expect(page.getByRole("region", { name: "AI catalogue chat" })).toBeVisible();
  console.log("Verified Atlas " + version + ", Navigator, chat, AI and Gaia bundles");
} finally {
  await browser?.close();
  await server.close();
}
