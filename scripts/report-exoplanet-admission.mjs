import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { format as formatWithPrettier } from "prettier";
import { createServer } from "vite";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, "..");
const outputBase = path.join(PROJECT_ROOT, "reports/exoplanet-admission-2026-11-12");
const server = await createServer({
  root: PROJECT_ROOT,
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
});

let planets;
let hosts;
try {
  planets = await server.ssrLoadModule("/src/features/stellar/nasaExoplanetCatalog.ts");
  hosts = await server.ssrLoadModule("/src/features/stellar/exoplanetHostCatalog.ts");
} finally {
  await server.close();
}

const admission = planets.NASA_EXOPLANET_ADMISSION_REPORT;
const source = planets.NASA_EXOPLANET_SOURCE_SNAPSHOT;
const hostById = hosts.EXOPLANET_HOSTS_BY_ID;
const rejectionsByReason = {};
for (const rejection of admission.rejected) {
  for (const reason of rejection.reasons) {
    const group = rejectionsByReason[reason] ?? { count: 0, examples: [] };
    group.count += 1;
    if (group.examples.length < 20) group.examples.push(rejection.candidate.name);
    rejectionsByReason[reason] = group;
  }
}
const rejectedHostSubtypes = countValues(
  admission.rejected.flatMap((rejection) => {
    const host = hostById.get(rejection.candidate.matchedHostObjectId);
    return host ? [host.catalogueClassification.subtype] : ["missing-host-record"];
  }),
);
const report = {
  generatedAt: new Date().toISOString(),
  source: {
    retrievedAt: source.retrievedAt,
    sourceRevision: source.sourceRevision,
    sourceUrl: source.sourceUrl,
    hostSnapshotRevision: source.hostSnapshotRevision,
  },
  cohort: source.cohort,
  hosts: hosts.EXOPLANET_HOST_CATALOG_SUMMARY,
  admission: planets.NASA_EXOPLANET_ADMISSION_SUMMARY,
  geometryBasis: {
    radius: countValues(admission.additions.map((planet) => planet.radiusBasis)),
    semimajorAxis: countValues(admission.additions.map((planet) => planet.semimajorAxisBasis)),
    orbitalPeriod: countValues(admission.additions.map((planet) => planet.orbitalPeriodBasis)),
    eccentricity: countValues(admission.additions.map((planet) => planet.eccentricityBasis)),
    overall: countValues(admission.additions.map((planet) => planet.visualizationBasis)),
  },
  rejectionsByReason,
  rejectedHostSubtypes,
};

await writeFile(
  `${outputBase}.json`,
  await formatWithPrettier(JSON.stringify(report), { parser: "json" }),
);
await writeFile(
  `${outputBase}.md`,
  await formatWithPrettier(renderMarkdown(report), { parser: "markdown" }),
);
console.log(`Wrote ${path.relative(PROJECT_ROOT, outputBase)}.{json,md}`);

function countValues(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return Object.fromEntries([...counts].sort(([left], [right]) => left.localeCompare(right)));
}

function renderMarkdown(value) {
  const summary = value.admission;
  const reasons = Object.entries(value.rejectionsByReason)
    .map(([reason, group]) => `| \`${reason}\` | ${format(group.count)} |`)
    .join("\n");
  const basis = Object.entries(value.geometryBasis.overall)
    .map(([name, count]) => `| ${name} | ${format(count)} |`)
    .join("\n");
  const deferred = value.cohort.deferredNewPlanets
    .map((planet) => `- ${planet.name} — ${planet.hostName}`)
    .join("\n");
  return `# Exoplanet import dry run

Generated: ${value.generatedAt}

Source: NASA Exoplanet Archive PSCompPars, ${value.source.retrievedAt.slice(0, 10)}, \`${value.source.sourceRevision}\`.

## Summary

\`\`\`text
Current source: ${format(summary.sourcePlanets)} planets
├── Pinned host cohort: ${format(summary.pinnedPlanets)}
│   ├── Eligible for automatic addition: ${format(summary.additions)}
│   │   ├── real: ${format(summary.visualizationBasis.real ?? 0)}
│   │   ├── modelled: ${format(summary.visualizationBasis.modelled ?? 0)}
│   │   └── illustrative: ${format(summary.visualizationBasis.illustrative ?? 0)}
│   └── Need review or already present: ${format(summary.rejected)}
└── New since the host snapshot and deferred: ${format(summary.deferredNewPlanets)}
\`\`\`

The dry run leaves rendering and topology unchanged. Previously materialized pilot and legacy planets count as \`already-present\`. Additions are the remaining eligible objects. The dry run uses the normalizer and admission policy intended for the next refresh.

## Rejection reasons

| Reason | Records |
| --- | ---: |
${reasons}

A record can have several rejection reasons, so their counts can sum to more than the number of rejected planets.

## Overall visualization basis

| Basis | Planets |
| --- | ---: |
${basis}

\`real\` means the centre and required size and orbital parameters come from the catalogue. \`modelled\` uses derived geometry, for example Kepler’s law. \`illustrative\` includes at least one artistic assumption about size or orbit, including the Jupiter fallback. Instantaneous phase is separately classified as illustrative for every imported planet and does not lower the overall geometry classification.

## New records outside the pinned cohort

${deferred}
`;
}

function format(value) {
  return Number(value).toLocaleString("en-US");
}
