import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
if (process.argv.slice(2).some((arg) => arg !== "--check"))
  throw new Error("Usage: node scripts/build-constellation-query-catalog.mjs [--check]");
const server = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  configFile: false,
  cacheDir: "/private/tmp/atlas-constellation-query-vite",
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const { CONSTELLATION_SKY_FIGURES } = await server.ssrLoadModule(
    "/src/features/cosmos/constellationSkyFigures.generated.ts",
  );
  const { CONSTELLATION_FIGURE_STAR_RECORDS } = await server.ssrLoadModule(
    "/src/features/cosmos/constellationFigureStars.generated.ts",
  );
  const { getStellarDistance } = await server.ssrLoadModule(
    "/src/features/stellar/stellarCatalog.ts",
  );
  const { CONSTELLATION_QUERY_DATASET_ID, validateConstellationQueryDataset } =
    await server.ssrLoadModule("/src/features/query/constellationQueryDataset.ts");
  const memberships = new Map();
  for (const figure of CONSTELLATION_SKY_FIGURES)
    for (const id of new Set(figure.segments.flat())) {
      const ids = memberships.get(id) ?? new Set();
      ids.add(figure.id);
      memberships.set(id, ids);
    }
  const stars = CONSTELLATION_FIGURE_STAR_RECORDS.map(({ star, distanceSource }) => ({
    id: star.id,
    name: star.name,
    aliases: [
      ...new Set([...star.aliases, star.designation, `HIP ${star.id.replace("hip-", "")}`]),
    ],
    navigable: true,
    constellation_id: [...memberships.get(star.id)].sort(),
    distance_pc: getStellarDistance(star).parsecs,
    evidence: {
      figureMembership:
        "HIP endpoint membership in Stellarium's Western line figures; not official IAU boundary membership and not a physical group.",
      distanceBasis: distanceSource,
      sources: [
        {
          label: "Stellarium Western HIP figures",
          url: "https://github.com/Stellarium/stellarium-skycultures/tree/master/western",
        },
        {
          label: "Quality-controlled catalogue distance",
          url: star.catalogUrl ?? "https://gea.esac.esa.int/archive/",
        },
      ],
    },
  })).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const digest = (v) => createHash("sha256").update(JSON.stringify(v)).digest("hex");
  const data = {
    schemaVersion: 1,
    datasetId: CONSTELLATION_QUERY_DATASET_ID,
    snapshotId: "pending",
    sources: {
      constellationFigures:
        "Stellarium Western HIP line figures; existing Atlas quality-controlled stellar distances",
      catalogueRevision: `sha256:${digest(stars)}`,
      contractVersion: 1,
      coverage:
        "691 unique catalogue HIP endpoints used by 88 Western constellation line figures. Figure stars only, not all stars within IAU boundaries or every star in the Universe. Shared endpoints are counted once; distances belong to individual stars.",
    },
    stars,
  };
  validateConstellationQueryDataset(data);
  data.snapshotId = `${data.datasetId}@sha256:${digest(data)}`;
  const output = new URL(
    "../public/catalog/query/constellation-figure-stars-v1.json",
    import.meta.url,
  );
  const content = JSON.stringify(data) + "\n";
  if (process.argv.includes("--check")) {
    if ((await readFile(output, "utf8")) !== content)
      throw new Error("Constellation query pack is stale.");
  } else await writeFile(output, content);
  console.log(
    JSON.stringify({
      stars: stars.length,
      figures: CONSTELLATION_SKY_FIGURES.length,
      orion: stars.filter((r) => r.constellation_id.includes("Ori")).length,
      ursaMajor: stars.filter((r) => r.constellation_id.includes("UMa")).length,
      bytes: Buffer.byteLength(content),
      snapshotId: data.snapshotId,
    }),
  );
} finally {
  await server.close();
}
