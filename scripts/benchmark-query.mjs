import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const raw = await readFile(
  new URL("../public/catalog/query/planetary-systems-v1.json", import.meta.url),
  "utf8",
);
const parseStarted = performance.now();
const data = JSON.parse(raw);
const parseMs = performance.now() - parseStarted;
const server = await createServer({
  root,
  configFile: false,
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true, hmr: false, watch: null },
});
try {
  const { executeQuery, planetCountQuery } = await server.ssrLoadModule(
    "/src/features/query/queryEngine.ts",
  );
  const { validateQueryDataset } = await server.ssrLoadModule(
    "/src/features/query/queryDataset.ts",
  );
  validateQueryDataset(data);
  const cases = {
    "exact-four": planetCountQuery(),
    "exists-radius": {
      ...planetCountQuery(),
      where: {
        op: "exists",
        relation: "planets",
        where: {
          op: "and",
          args: [
            { op: "gte", field: "radius_earth", value: 0.8 },
            { op: "lte", field: "radius_earth", value: 1.5 },
          ],
        },
      },
    },
    "count-sort": {
      ...planetCountQuery(),
      where: undefined,
      orderBy: [{ field: "catalogued_confirmed_planet_count", direction: "desc" }],
    },
  };
  const timings = {};
  for (const [name, spec] of Object.entries(cases)) {
    await executeQuery(spec, data);
    const samples = [];
    let result;
    for (let i = 0; i < 50; i++) {
      const started = performance.now();
      result = await executeQuery(spec, data);
      samples.push(performance.now() - started);
    }
    samples.sort((a, b) => a - b);
    timings[name] = { matched: result.totalMatched, p50Ms: samples[24], p95Ms: samples[47] };
  }
  console.log(
    JSON.stringify(
      {
        runtime: process.version,
        platform: `${process.platform}/${process.arch}`,
        snapshotId: data.snapshotId,
        payloadBytes: Buffer.byteLength(raw),
        parseMs,
        iterations: 50,
        note: "Pure executor in Node; excludes browser worker startup, message transfer, network and scene materialization.",
        timings,
      },
      null,
      2,
    ),
  );
} finally {
  await server.close();
}
