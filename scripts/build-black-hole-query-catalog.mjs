import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

if (process.argv.slice(2).some((arg) => arg !== "--check"))
  throw new Error("Usage: node scripts/build-black-hole-query-catalog.mjs [--check]");
const root = fileURLToPath(new URL("../", import.meta.url));
const server = await createServer({
  root,
  configFile: false,
  cacheDir: "/private/tmp/atlas-black-hole-query-vite",
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const { BLACK_HOLE_CATALOG } = await server.ssrLoadModule(
    "/src/features/cosmos/blackHoleCatalog.ts",
  );
  const { createBlackHoleQueryDataset } = await server.ssrLoadModule(
    "/src/features/query/objectQueryDataset.ts",
  );
  const digest = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
  const pack = createBlackHoleQueryDataset(BLACK_HOLE_CATALOG, "pending");
  pack.sources.catalogueRevision = `sha256:${digest(pack.objects)}`;
  pack.snapshotId = `${pack.datasetId}@sha256:${digest(pack)}`;
  const output = new URL("../public/catalog/query/black-hole-objects-v1.json", import.meta.url);
  const content = `${JSON.stringify(pack)}\n`;
  if (process.argv.includes("--check")) {
    if ((await readFile(output, "utf8")) !== content)
      throw new Error("Black-hole query pack is stale; regenerate it.");
  } else await writeFile(output, content);
  console.log(
    `${process.argv.includes("--check") ? "Verified" : "Wrote"} ${pack.objects.length} black-hole objects. ${pack.snapshotId}`,
  );
} finally {
  await server.close();
}
