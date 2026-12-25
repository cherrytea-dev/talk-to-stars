import { build } from "vite";
import { chromium } from "@playwright/test";
import { unlink, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { pipeline } from "node:stream/promises";
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";

if (existsSync(".env.studio.local")) process.loadEnvFile(".env.studio.local");
const {
  positionals: [mode, name],
  values,
} = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", default: "studio-output" },
    width: { type: "string" },
    fps: { type: "string" },
    clean: { type: "boolean", default: false },
    stills: { type: "string" },
  },
});
if (!["preview", "render"].includes(mode) || !/^[a-z0-9][a-z0-9-]*$/.test(name ?? ""))
  throw new Error(
    "Usage: pnpm studio:preview|studio:render SLUG [--clean] [--width 1080] [--fps 60] [--out DIR] [--stills 0,15,30]",
  );
const preview = mode === "preview";
const width = Number(values.width ?? (preview ? 540 : 1080)),
  fps = Number(values.fps ?? (preview ? 30 : 60));
if (!Number.isInteger(width / 18) || width < 180 || width > 2160)
  throw new Error("Width must be a multiple of 18 between 180 and 2160");
const movie = JSON.parse(await readFile("studio/" + name + ".json", "utf8"));
const directory = resolve(values.out, name);
await mkdir(directory, { recursive: true });
const base = resolve(directory, mode + (values.clean ? "-clean" : ""));
const bundle = await build({
  configFile: false,
  publicDir: false,
  logLevel: "error",
  build: {
    write: false,
    target: "esnext",
    lib: { entry: "src/studio/capture.ts", formats: ["es"], fileName: "capture" },
  },
});
const code = bundle[0].output[0].code;
const browser = await chromium.launch({ channel: "chromium", headless: true });
try {
  const page = await browser.newPage();
  let fault;
  page.on("pageerror", (error) => {
    fault = error;
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") fault = new Error(msg.text());
  });
  // Serve the in-memory bundle and local assets to this context only. No listening socket.
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== "http://127.0.0.1:4173") return route.abort();
    if (url.pathname === "/")
      return route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Atlas Studio</title>",
      });
    if (url.pathname === "/capture.js")
      return route.fulfill({ contentType: "text/javascript", body: code });
    const asset = resolve("public", "." + decodeURIComponent(url.pathname));
    if (!asset.startsWith(resolve("public/assets") + sep)) return route.abort();
    return route.fulfill({ path: asset }).catch(() => route.abort());
  });
  await page.goto("http://127.0.0.1:4173/");
  const { frames, source, note } = await page.evaluate(
    async (args) => {
      const { prepare } = await import("/capture.js");
      const { draw, ...info } = await prepare(...args);
      globalThis.draw = draw;
      return info;
    },
    [movie, width, fps, values.clean],
  );
  if (fault) throw fault;
  const frame = async (i) => {
    const png = await page.evaluate((n) => globalThis.draw(n), i);
    if (fault) throw fault;
    if (!png) throw new Error("Empty frame " + i);
    return Buffer.from(png, "base64");
  };
  const first = await frame(0);
  await frame(frames - 1);
  if (!first.equals(await frame(0))) throw new Error("Frame 0 changed after seeking");
  console.log(name, width + "x" + (width * 16) / 9, fps + " fps", frames + " frames");
  if (values.stills) {
    for (const i of values.stills.split(",").map(Number)) {
      await writeFile(base + "-" + i + ".png", await frame(i));
    }
  } else {
    const temp = base + "-" + process.pid + ".mp4";
    const credits = [
      source,
      note,
      "Sky and lens background: ESA/Gaia/DPAC, acknowledgement A. Moitinho. Resized and lensed.",
      "https://www.esa.int/ESA_Multimedia/Images/2020/12/The_colour_of_the_sky_from_Gaia_s_Early_Data_Release_32",
      "CC BY-SA 3.0 IGO https://creativecommons.org/licenses/by-sa/3.0/igo/",
    ].join("\n");
    const encoder = spawn(
      process.env.FFMPEG_PATH || "ffmpeg",
      [
        "-v",
        "error",
        "-nostdin",
        "-f",
        "image2pipe",
        "-framerate",
        String(fps),
        "-c:v",
        "png",
        "-i",
        "pipe:0",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        preview ? "18" : "15",
        "-pix_fmt",
        "yuv420p",
        "-vf",
        "scale=out_color_matrix=bt709",
        "-colorspace",
        "bt709",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-movflags",
        "+faststart",
        "-metadata",
        "comment=" + credits,
        temp,
      ],
      { stdio: ["pipe", "ignore", "inherit"] },
    );
    async function* images() {
      for (let i = 0; i < frames; i++) {
        yield i === 0 ? first : await frame(i);
        if ((i + 1) % (fps * 2) === 0) console.log(i + 1 + "/" + frames);
      }
    }
    try {
      const [[status]] = await Promise.all([
        once(encoder, "close"),
        pipeline(images(), encoder.stdin),
      ]);
      if (status !== 0 || fault) throw fault ?? new Error("FFmpeg failed: " + status);
      await rename(temp, base + ".mp4");
      await writeFile(base + ".txt", credits + "\n");
      console.log(base + ".mp4");
    } catch (error) {
      if (encoder.exitCode === null) encoder.kill();
      await unlink(temp).catch(() => {});
      throw error;
    }
  }
} finally {
  await browser.close();
}
