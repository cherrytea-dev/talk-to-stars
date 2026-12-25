import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
if (process.argv.slice(2).some((arg) => arg !== "--check"))
  throw new Error("Usage: node scripts/build-query-catalog.mjs [--check]");
const source = JSON.parse(
  await readFile(
    new URL("../src/features/stellar/data/nasaExoplanetCatalog.snapshot.json", import.meta.url),
    "utf8",
  ),
);
const mappingBytes = await readFile(
  new URL("../src/features/stellar/data/exoplanetMultipleTopology.snapshot.json", import.meta.url),
);
const mapping = JSON.parse(mappingBytes);
const server = await createServer({
  root,
  configFile: false,
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true, hmr: false, watch: null },
});
let packs, counts;
try {
  const hosts = await server.ssrLoadModule("/src/features/stellar/exoplanetHostCatalog.ts");
  const { auditExoplanetQueryData } = await server.ssrLoadModule(
    "/src/features/query/exoplanetQueryAudit.ts",
  );
  const { createQueryDataset, validateQueryDataset, EXOPLANET_QUERY_DATASET_ID } =
    await server.ssrLoadModule("/src/features/query/queryDataset.ts");
  if (mapping.sources.hosts.sourceRevision !== hosts.EXOPLANET_HOST_CATALOG_SNAPSHOT.sourceRevision)
    throw new Error("Topology and host versions disagree.");
  const audit = auditExoplanetQueryData(
    source,
    hosts.EXOPLANET_HOST_CATALOG,
    hosts.EXOPLANET_HOST_CATALOG_SNAPSHOT.sourceRevision,
  );
  const data = createQueryDataset(
    audit,
    {
      retrievedAt: source.retrievedAt,
      planetRevision: source.sourceRevision,
      hostRevision: source.hostSnapshotRevision,
      mappingRevision: `sha256:${createHash("sha256").update(mappingBytes).digest("hex")}`,
      contractVersion: audit.contractVersion,
      pinnedPlanets: audit.planets.length,
      deferredPlanets: source.cohort.deferredNewPlanets.length,
      unresolvedSystems: audit.systems.filter((row) => row.cataloguedConfirmedPlanetCount === null)
        .length,
    },
    "pending",
    EXOPLANET_QUERY_DATASET_ID,
  );
  const { SOLAR_OBJECTS } = await server.ssrLoadModule("/src/features/solar/solarCatalog.ts");
  const { createSolarQueryData, withSolarQueryData } = await server.ssrLoadModule(
    "/src/features/query/solarQueryData.ts",
  );
  const solar = createSolarQueryData(SOLAR_OBJECTS, "pending");
  solar.source.revision = `sha256:${createHash("sha256").update(JSON.stringify(solar)).digest("hex")}`;
  counts = Object.fromEntries(
    data.systems.map((row) => [row.id, row.catalogued_confirmed_planet_count]),
  );
  packs = [
    ["exoplanets-v1.json", data],
    ["planetary-systems-v1.json", withSolarQueryData(data, solar)],
  ];
  for (const [, pack] of packs) {
    pack.snapshotId = `${pack.datasetId}@sha256:${createHash("sha256").update(JSON.stringify(pack)).digest("hex")}`;
    validateQueryDataset(pack);
  }
} finally {
  await server.close();
}
// Keep the UI independent of the worker and the full planet pack at startup.
const countFile = new URL("../src/features/query/confirmedPlanetCounts.json", import.meta.url);
const countContent = JSON.stringify(counts) + "\n";
if (process.argv.includes("--check")) {
  if ((await readFile(countFile, "utf8")) !== countContent)
    throw new Error("Planet counts are stale. Run scripts/build-query-catalog.mjs.");
} else {
  await writeFile(countFile, countContent);
}
for (const [file, data] of packs) {
  const output = new URL(`../public/catalog/query/${file}`, import.meta.url);
  const content = `${JSON.stringify(data)}\n`;
  if (process.argv.includes("--check")) {
    if ((await readFile(output, "utf8")) !== content)
      throw new Error("Query pack is stale; regenerate it with scripts/build-query-catalog.mjs.");
  } else {
    await mkdir(new URL("./", output), { recursive: true });
    await writeFile(output, content);
  }
  console.log(
    `${process.argv.includes("--check") ? "Verified" : "Wrote"} ${data.systems.length} systems, ${data.planets.length} planets; ${Buffer.byteLength(content)} bytes.\n${data.snapshotId}`,
  );
}
