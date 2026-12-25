import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open, stat } from "node:fs/promises";
import path from "node:path";

const SOURCE_URL =
  "https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/maps/component-maps/cmb/COM_CMB_IQU-smica_2048_R3.00_full.fits";
const SOURCE_BYTE_SIZE = 2_013_312_960;
const SOURCE_SHA256 = "60952c645eb33d151905ddf5837477e15ca02a3261feca4ceca3c3feece4f9ac";
const PART_COUNT = 8;
const PART_BYTES = SOURCE_BYTE_SIZE / PART_COUNT;

export async function fetchPlanckSmicaL11(outputPath, options = {}) {
  const partsDirectory = options.partsDirectory ?? `${outputPath}.parts`;
  await mkdir(partsDirectory, { recursive: true });
  await Promise.all(
    Array.from({ length: PART_COUNT }, (_, index) =>
      fetchPart(path.join(partsDirectory, `part-${index}.fits`), index, options),
    ),
  );

  const output = await open(outputPath, "w");
  const hash = createHash("sha256");
  let byteSize = 0;
  try {
    for (let index = 0; index < PART_COUNT; index += 1) {
      const partPath = path.join(partsDirectory, `part-${index}.fits`);
      for await (const chunk of createReadStream(partPath)) {
        await output.write(chunk);
        hash.update(chunk);
        byteSize += chunk.byteLength;
      }
    }
  } finally {
    await output.close();
  }
  const sha256 = hash.digest("hex");
  if (byteSize !== SOURCE_BYTE_SIZE || sha256 !== SOURCE_SHA256) {
    throw new Error(
      `Assembled Planck SMICA source failed identity check: ${byteSize} B, ${sha256}`,
    );
  }
  return { outputPath, byteSize, sha256, partsDirectory };
}

async function fetchPart(partPath, index, options) {
  const rangeStart = index * PART_BYTES;
  const rangeEnd = rangeStart + PART_BYTES - 1;
  for (let attempt = 1; attempt <= (options.maximumAttempts ?? 20); attempt += 1) {
    const existingBytes = await stat(partPath).then(
      ({ size }) => size,
      () => 0,
    );
    if (existingBytes === PART_BYTES) return;
    if (existingBytes > PART_BYTES) {
      throw new Error(`Planck part ${index} is larger than its pinned byte range`);
    }
    const start = rangeStart + existingBytes;
    try {
      const response = await fetch(SOURCE_URL, {
        headers: { Range: `bytes=${start}-${rangeEnd}`, "Accept-Encoding": "identity" },
      });
      if (response.status !== 206 || !response.body) {
        throw new Error(`unexpected HTTP ${response.status}`);
      }
      const contentRange = response.headers.get("content-range");
      if (contentRange !== `bytes ${start}-${rangeEnd}/${SOURCE_BYTE_SIZE}`) {
        throw new Error(`unexpected Content-Range ${contentRange}`);
      }
      const output = await open(partPath, "a");
      try {
        for await (const chunk of response.body) await output.write(chunk);
      } finally {
        await output.close();
      }
    } catch (error) {
      if (attempt >= (options.maximumAttempts ?? 20)) throw error;
      await new Promise((resolve) => setTimeout(resolve, Math.min(1000 * attempt, 10_000)));
    }
  }
}

async function main() {
  const args = parseArguments(process.argv.slice(2));
  if (!args.output) {
    throw new Error("Usage: fetch-planck-smica-l11.mjs --output <source.fits> [--parts <dir>]");
  }
  const result = await fetchPlanckSmicaL11(path.resolve(args.output), {
    partsDirectory: args.parts ? path.resolve(args.parts) : undefined,
  });
  process.stdout.write(`Verified ${result.byteSize} bytes; SHA-256 ${result.sha256}\n`);
}

function parseArguments(args) {
  const result = {};
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--output") result.output = args[++index];
    else if (args[index] === "--parts") result.parts = args[++index];
    else throw new Error(`Unknown argument: ${args[index]}`);
  }
  return result;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)
) {
  await main();
}
