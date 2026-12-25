import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { format } from "prettier";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const check = process.argv.includes("--check");
if (process.argv.slice(2).some((arg) => arg !== "--check")) {
  throw new Error("Usage: node scripts/audit-query-data.mjs [--check]");
}
const inputs = {
  planets: "src/features/stellar/data/nasaExoplanetCatalog.snapshot.json",
  hosts: "src/features/stellar/data/exoplanetHostCrosswalk.snapshot.json",
  multiples: "src/features/stellar/data/exoplanetMultipleTopology.snapshot.json",
  localGroup: "src/features/extragalactic/data/localGroupCatalog.snapshot.json",
  localVolume: "src/features/extragalactic/data/localVolumeCatalog.snapshot.json",
};
const data = {};
const inputFiles = {};
for (const [key, file] of Object.entries(inputs)) {
  const bytes = await readFile(path.join(root, file));
  data[key] = JSON.parse(bytes);
  inputFiles[key] = { path: file, sha256: createHash("sha256").update(bytes).digest("hex") };
}

// Reuse production system bindings offline. No dev config, API routes or renderer instance.
const server = await createServer({
  root,
  configFile: false,
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true, hmr: false, watch: null },
});
let audit;
try {
  const { EXOPLANET_HOST_CATALOG, EXOPLANET_HOST_CATALOG_SNAPSHOT } = await server.ssrLoadModule(
    "/src/features/stellar/exoplanetHostCatalog.ts",
  );
  const { auditExoplanetQueryData } = await server.ssrLoadModule(
    "/src/features/query/exoplanetQueryAudit.ts",
  );
  if (
    data.multiples.sources.hosts.sourceRevision !== EXOPLANET_HOST_CATALOG_SNAPSHOT.sourceRevision
  ) {
    throw new Error("Multiple-system snapshot does not match the host cohort.");
  }
  audit = auditExoplanetQueryData(
    data.planets,
    EXOPLANET_HOST_CATALOG,
    EXOPLANET_HOST_CATALOG_SNAPSHOT.sourceRevision,
  );
} finally {
  await server.close();
}

const count = (values) =>
  Object.fromEntries(
    [...new Set(values)]
      .sort()
      .map((value) => [value, values.filter((entry) => entry === value).length]),
  );
const sourceCoverage = Object.fromEntries(
  data.planets.columns.map((column, index) => [
    column,
    data.planets.rows.filter((row) => row[index] !== null && row[index] !== "").length,
  ]),
);
const exactFour = audit.systems.filter((system) => system.cataloguedConfirmedPlanetCount === 4);
const unresolved = audit.systems.filter((system) => system.cataloguedConfirmedPlanetCount === null);
const report = {
  schemaVersion: 1,
  contractVersion: audit.contractVersion,
  inputs: inputFiles,
  source: {
    retrievedAt: data.planets.retrievedAt,
    sourceRevision: data.planets.sourceRevision,
    hostSnapshotRevision: data.planets.hostSnapshotRevision,
    sourcePlanetsAtRetrieval: data.planets.cohort.sourcePlanets,
    pinnedRows: data.planets.rows.length,
    uniquePlanetIds: audit.planets.length,
    duplicateRows: data.planets.rows.length - audit.planets.length,
    deferred: data.planets.cohort.deferredNewPlanets,
    columnNonNullCounts: sourceCoverage,
    radiusBasis: count(audit.planets.map((planet) => planet.radiusBasis)),
    planetsWithoutHostBinding: audit.planets
      .filter((planet) => planet.systemId === null)
      .map((planet) => planet.id),
    publishedSystemPlanetCountAvailable: data.planets.columns.includes("sy_pnum"),
  },
  systems: {
    total: audit.systems.length,
    establishedBoundary: audit.systems.length - unresolved.length,
    unresolvedBoundary: unresolved.length,
    planetMembershipBasis: count(audit.planets.map((planet) => planet.membershipBasis)),
    sharedHostSystems: audit.systems.filter((system) => system.hostNames.length > 1),
    exactFour,
    exactFourCount: exactFour.length,
    exactFourTableOnly: exactFour.filter((system) => !system.navigable).length,
    unresolvedListedFour: unresolved.filter((system) => system.listedPlanetCount === 4),
  },
  galaxies: {
    localGroup: {
      snapshotId: data.localGroup.snapshotId,
      records: data.localGroup.records.length,
      stellarMass: data.localGroup.records.filter(
        (row) => row.stellarPopulation.stellarMassSolar !== null,
      ).length,
      halfLightRadius: data.localGroup.records.filter(
        (row) => row.morphology.halfLightRadiusParsecs !== null,
      ).length,
      milkyWayRecords: data.localGroup.records
        .filter((row) => row.id === "mcconnachie-the-galaxy")
        .map((row) => ({
          id: row.id,
          stellarMassSolar: row.stellarPopulation.stellarMassSolar,
          halfLightRadiusParsecs: row.morphology.halfLightRadiusParsecs,
        })),
    },
    localVolume: {
      snapshotId: data.localVolume.snapshotId,
      records: data.localVolume.records.length,
      a26LinearMajorDiameter: data.localVolume.records.filter(
        (row) => row.morphology.linearMajorKpc !== null,
      ).length,
      stellarMass: 0,
      totalMass: 0,
      maximumDistanceMpc: data.localVolume.boundary.maximumDistanceMpc,
    },
    populationUnion: "Not computed: overlapping source records are not distinct galaxies.",
    comparisonPolicy: "Clarify quantity and operator; no cross-definition size substitution.",
  },
};
const rows = exactFour
  .map(
    (system) =>
      `| ${system.hostNames.join(" / ")} | \`${system.id}\` | ${system.cataloguedConfirmedPlanetCount} | ${system.navigable ? "yes" : "table-only"} |`,
  )
  .join("\n");
const markdown = `# Query data audit: pinned scientific inputs

Offline report; source retrieval: ${report.source.retrievedAt}. Regenerate with \`node scripts/audit-query-data.mjs\`; verify without writes with \`node scripts/audit-query-data.mjs --check\`.

## Scope and counts

- Source population at retrieval: ${report.source.sourcePlanetsAtRetrieval}; pinned rows: ${report.source.pinnedRows}; deferred rows: ${report.source.deferred.length}.
- Unique planet IDs: ${report.source.uniquePlanetIds}; duplicate rows: ${report.source.duplicateRows}; missing host bindings: ${report.source.planetsWithoutHostBinding.length}.
- Atlas system groups: ${report.systems.total}; established boundaries: ${report.systems.establishedBoundary}; unresolved boundaries: ${report.systems.unresolvedBoundary}.
- Exact four within the pinned cohort and established boundary: ${exactFour.length}; table-only: ${report.systems.exactFourTableOnly}.
- Unresolved groups listing four planets, excluded from exact-system selection: ${report.systems.unresolvedListedFour.length}.
- Published NASA \`sy_pnum\` available: ${report.source.publishedSystemPlanetCountAvailable}.

These are catalogue counts in a dated cohort, not the true population of discovered and undiscovered planets. Unmatched multiple hosts remain source-host groups with a null exact system count. Rendering admission, meshes and loaded tiles do not filter scientific existence.

## Systems with four catalogued confirmed planets

| Native host names | Atlas system ID | Count | Navigation capability |
| --- | --- | ---: | --- |
${rows}

## Field coverage

| NASA column | Non-null source rows |
| --- | ---: |
${Object.entries(sourceCoverage)
  .map(([column, value]) => `| \`${column}\` | ${value} |`)
  .join("\n")}

Positive published radii: ${report.source.radiusBasis["source-published"] ?? 0}; missing: ${report.source.radiusBasis.missing ?? 0}; invalid: ${report.source.radiusBasis.invalid ?? 0}. No Jupiter-radius or other display fallback is used. Per-value observation/derivation, limit flags and uncertainties are not retained by this snapshot and cannot be invented from a finite number.

## Galaxy comparison readiness

Local Group: ${report.galaxies.localGroup.records} source records, ${report.galaxies.localGroup.stellarMass} stellar masses, ${report.galaxies.localGroup.halfLightRadius} half-light radii. Local Volume: ${report.galaxies.localVolume.records} source records, ${report.galaxies.localVolume.a26LinearMajorDiameter} A26 linear major diameters, no stellar/total-mass field; maximum distance ${report.galaxies.localVolume.maximumDistanceMpc} Mpc. These overlapping source rows are not a deduplicated galaxy census.

"500 times bigger" requires a quantity and comparison operator. Half-light radius and A26 diameter are different definitions; H I mass is not stellar mass or total mass. The machine-readable report records available Milky Way source values; selecting a reference policy remains a separate gate.

Input file checksums, planet IDs for selected systems and membership breakdown are in [query-data-audit.json](./query-data-audit.json). Scientific definitions and limitations: [QUERY_DATA_CONTRACT.md](../project/QUERY_DATA_CONTRACT.md).
`;
for (const [extension, content, parser] of [
  ["json", JSON.stringify(report), "json"],
  ["md", markdown, "markdown"],
]) {
  const file = path.join(root, `reports/query-data-audit.${extension}`);
  const expected = await format(content, { parser, printWidth: 100 });
  if (check) {
    if ((await readFile(file, "utf8")) !== expected) throw new Error(`Stale query audit: ${file}`);
  } else await writeFile(file, expected);
}
console.log(
  `${check ? "Verified" : "Wrote"} query audit: ${exactFour.length} exact-four systems; ${unresolved.length} unresolved boundaries.`,
);
