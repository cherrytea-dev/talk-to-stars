import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
if (process.argv.slice(2).some((arg) => arg !== "--check"))
  throw new Error("Usage: node scripts/build-pulsar-query-catalog.mjs [--check]");
const server = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  configFile: false,
  cacheDir: "/private/tmp/atlas-atnf-query-vite",
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const ns = await server.ssrLoadModule("/src/features/neutron-stars/neutronStarCatalog.ts");
  const { createPulsarQueryDataset } = await server.ssrLoadModule(
    "/src/features/query/pulsarQueryDataset.ts",
  );
  const identities = new Map(
    ns.NEUTRON_STAR_RECORDS.map((r) => {
      const navigationId = ns.neutronHost(r)?.objectId ?? ns.neutronObjectId(r);
      const object = ns.NEUTRON_STAR_SPATIAL_OBJECTS_BY_ID.get(navigationId);
      return [
        r.name,
        {
          name: object?.name ?? `PSR ${r.bName ?? r.name}`,
          aliases: object?.aliases ?? [],
          navigationId,
          navigable: ns.hasNeutronStarPosition(r),
        },
      ];
    }),
  );
  const digest = (v) => createHash("sha256").update(JSON.stringify(v)).digest("hex");
  const data = createPulsarQueryDataset(
    ns.NEUTRON_STAR_RECORDS,
    ns.NEUTRON_STAR_SOURCE,
    identities,
    ns.NEUTRON_STAR_REFERENCES,
  );
  data.sources.catalogueRevision = `sha256:${digest(data.pulsars)}`;
  data.snapshotId = `${data.datasetId}@sha256:${digest(data)}`;
  const content = JSON.stringify(data) + "\n";
  const path = new URL("../public/catalog/query/atnf-objects-v1.json", import.meta.url);
  if (process.argv.includes("--check")) {
    if ((await readFile(path, "utf8")) !== content) throw new Error("ATNF query pack is stale.");
  } else await writeFile(path, content);
  console.log(
    `${process.argv.includes("--check") ? "Verified" : "Wrote"} ${data.pulsars.length} ATNF records, ${Buffer.byteLength(content)} bytes. ${data.snapshotId}`,
  );
} finally {
  await server.close();
}
