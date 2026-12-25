import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { format as formatWithPrettier } from "prettier";
import { createServer } from "vite";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, "..");
const POSITION_TOLERANCE_ARCSEC = 5;
const POSITION_GRID_RADIANS = (1 / 60) * (Math.PI / 180);
const PARSEC_DISPLAY_UNITS = 30_856_775.814_913_67;
const options = parseOptions(process.argv.slice(2));
const csv = await readFile(options.input, "utf8");
const checksum = createHash("sha256").update(csv).digest("hex");
const rows = parseCsvObjects(csv);

const vite = await createServer({
  root: PROJECT_ROOT,
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
});

let modules;
try {
  modules = await loadCatalogModules(vite);
} finally {
  await vite.close();
}

const localCatalog = await loadLocalCatalog(modules, rows);
const hostMatches = matchHosts(rows, localCatalog);
const candidates = rows.map((row) => {
  const match = hostMatches.get(text(row.hostname));
  return modules.normalizeNasaPsCompParsRow(row, {
    matchedHostObjectId: match?.objectId ?? null,
    matchedOrbitCentreId: number(row.cb_flag) === 1 ? (match?.systemId ?? null) : null,
    sourceUrl: options.sourceUrl,
  });
});

const snapshot = {
  schemaVersion: modules.EXOPLANET_SNAPSHOT_SCHEMA_VERSION,
  retrievedAt: `${options.snapshotDate}T00:00:00.000Z`,
  sourceRevision: `sha256:${checksum}`,
  candidates,
};
const existingExternalIds = new Set(
  modules.ALL_KNOWN_EXOPLANETS.filter((planet) => !planet.fictional).map((planet) =>
    modules.nasaExoplanetExternalId(planet.name),
  ),
);
const admission = modules.evaluateExoplanetSnapshot(snapshot, {
  existingExternalIds,
  hostsByObjectId: localCatalog.hostsByObjectId,
  orbitCentresByObjectId: localCatalog.orbitCentresByObjectId,
});
const report = buildReport({
  options,
  checksum,
  rows,
  candidates,
  admission,
  hostMatches,
  localCatalog,
  existingExternalIds,
});

await mkdir(path.dirname(options.outputJson), { recursive: true });
await mkdir(path.dirname(options.outputMarkdown), { recursive: true });
await writeFile(
  options.outputJson,
  await formatWithPrettier(JSON.stringify(report), { parser: "json" }),
);
await writeFile(
  options.outputMarkdown,
  await formatWithPrettier(renderMarkdown(report), { parser: "markdown" }),
);
console.log(`Wrote ${path.relative(PROJECT_ROOT, options.outputMarkdown)}`);
console.log(`Wrote ${path.relative(PROJECT_ROOT, options.outputJson)}`);

async function loadCatalogModules(server) {
  const policy = await server.ssrLoadModule("/src/features/stellar/exoplanetImportPolicy.ts");
  const normalizer = await server.ssrLoadModule("/src/features/stellar/nasaExoplanetNormalizer.ts");
  const stellar = await server.ssrLoadModule("/src/features/stellar/stellarCatalog.ts");
  const systems = await server.ssrLoadModule("/src/features/stellar/stellarSystemCatalog.ts");
  return { ...policy, ...normalizer, ...stellar, ...systems };
}

async function loadLocalCatalog(modules, rows) {
  const curatedStars = modules.STELLAR_OBJECTS.filter((star) => !star.fictional);
  const knownSourceIds = new Map(curatedStars.map((star) => [star.sourceId, star]));
  const knownSystems = modules.KNOWN_STELLAR_SYSTEMS.filter((system) => !system.fictional);
  const systemByComponentId = new Map(
    knownSystems.flatMap((system) => system.components.map((component) => [component.id, system])),
  );
  const hostsByObjectId = new Map();
  for (const star of curatedStars) {
    const system = systemByComponentId.get(star.id);
    hostsByObjectId.set(star.id, {
      objectId: star.id,
      systemId: system?.id ?? `imported:${star.id}`,
      nature: "star",
    });
  }

  const gaia = await loadActiveGaiaMatches(rows);
  const gaiaRecords = [...gaia.recordsBySourceId.values()];
  for (const record of gaiaRecords) {
    const curated = knownSourceIds.get(record[0]);
    if (curated) continue;
    const objectId = `gaia-catalog-${record[0]}`;
    hostsByObjectId.set(objectId, {
      objectId,
      systemId: `imported:${objectId}`,
      nature: "star",
    });
  }

  const orbitCentresByObjectId = new Map();
  for (const system of knownSystems) {
    orbitCentresByObjectId.set(system.id, {
      objectId: system.id,
      systemId: system.id,
      kind: "system-barycentre",
    });
  }
  for (const host of hostsByObjectId.values()) {
    if (orbitCentresByObjectId.has(host.systemId)) continue;
    orbitCentresByObjectId.set(host.systemId, {
      objectId: host.systemId,
      systemId: host.systemId,
      kind: "system-barycentre",
    });
  }
  return {
    curatedStars,
    gaiaRecords,
    gaia,
    knownSourceIds,
    knownSystems,
    systemByComponentId,
    hostsByObjectId,
    orbitCentresByObjectId,
  };
}

function matchHosts(rows, localCatalog) {
  const hosts = new Map();
  for (const row of rows) {
    const hostName = text(row.hostname);
    if (!hostName || hosts.has(hostName)) continue;
    const ra = number(row.ra);
    const dec = number(row.dec);
    hosts.set(hostName, matchHost(row, hostName, ra, dec, localCatalog));
  }
  return hosts;
}

function matchHost(row, hostName, ra, dec, localCatalog) {
  const directSourceId = gaiaSourceId(row.gaia_dr3_id);
  if (directSourceId) {
    const direct = localCatalog.gaia.recordsBySourceId.get(directSourceId);
    if (direct) {
      const curated = localCatalog.knownSourceIds.get(directSourceId);
      if (curated) return curatedMatch(curated, "gaia-dr3-id", 0, localCatalog);
      return gaiaMatch(direct, "gaia-dr3-id", 0, 1);
    }
  }
  const normalizedHost = normalizeName(hostName);
  for (const star of localCatalog.curatedStars) {
    const names = [star.name, ...star.aliases].map(normalizeName);
    if (names.includes(normalizedHost)) return curatedMatch(star, "curated-name", 0, localCatalog);
  }
  if (ra === null || dec === null) return null;

  const curatedPosition = nearestMatch(
    ra,
    dec,
    localCatalog.curatedStars.map((star) => ({
      value: star,
      ra: star.raDegrees,
      dec: star.decDegrees,
    })),
    5,
  );
  if (curatedPosition) {
    return curatedMatch(
      curatedPosition.value,
      "curated-position",
      curatedPosition.separationArcsec,
      localCatalog,
    );
  }

  const candidates = localCatalog.gaia.positionMatchesByHost.get(hostName) ?? [];
  const gaiaPosition = candidates[0] ?? null;
  if (!gaiaPosition) return null;
  const record = gaiaPosition.value;
  const curated = localCatalog.knownSourceIds.get(record[0]);
  if (curated) {
    return curatedMatch(curated, "curated-position", gaiaPosition.separationArcsec, localCatalog);
  }
  return gaiaMatch(record, "gaia-pack-position", gaiaPosition.separationArcsec, candidates.length);
}

function gaiaMatch(record, basis, separationArcsec, candidateCount) {
  const objectId = `gaia-catalog-${record[0]}`;
  return {
    objectId,
    sourceId: record[0],
    systemId: `imported:${objectId}`,
    knownSystemId: null,
    basis,
    separationArcsec,
    candidateCount,
  };
}

function curatedMatch(star, basis, separationArcsec, localCatalog) {
  const system = localCatalog.systemByComponentId.get(star.id);
  return {
    objectId: star.id,
    sourceId: star.sourceId,
    systemId: system?.id ?? `imported:${star.id}`,
    knownSystemId: system?.id ?? null,
    basis,
    separationArcsec,
  };
}

function nearestMatch(ra, dec, entries, toleranceArcsec) {
  let nearest = null;
  for (const entry of entries) {
    const separationArcsec = angularSeparationArcsec(ra, dec, entry.ra, entry.dec);
    if (separationArcsec > toleranceArcsec) continue;
    if (!nearest || separationArcsec < nearest.separationArcsec) {
      nearest = { value: entry.value, separationArcsec };
    }
  }
  return nearest;
}

async function loadActiveGaiaMatches(rows) {
  const manifestPath = path.join(PROJECT_ROOT, "public/catalog/gaia-dr3-pack/manifest.json");
  try {
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    const targets = buildGaiaMatchTargets(rows);
    const directSourceIds = new Set(
      rows.map((row) => gaiaSourceId(row.gaia_dr3_id)).filter(Boolean),
    );
    const recordsBySourceId = new Map();
    const positionMatchesByHost = new Map();
    const particleNames = flattenManifestUrls(manifest.root).map((url) => path.basename(url));
    const particlesDirectory = path.join(path.dirname(manifestPath), "particles");
    let scannedSources = 0;
    for (let index = 0; index < particleNames.length; index += 1) {
      const buffer = await readFile(path.join(particlesDirectory, particleNames[index]));
      scannedSources += scanGaiaParticleFile(buffer, {
        directSourceIds,
        targetBuckets: targets.buckets,
        recordsBySourceId,
        positionMatchesByHost,
      });
      if ((index + 1) % 200 === 0) {
        console.log(`Scanned ${index + 1}/${particleNames.length} Gaia tiles`);
      }
    }
    if (scannedSources !== manifest.sourceCount) {
      throw new Error(
        `Gaia pack scan read ${scannedSources} sources; manifest declares ${manifest.sourceCount}`,
      );
    }
    for (const matches of positionMatchesByHost.values()) {
      matches.sort((left, right) => left.separationArcsec - right.separationArcsec);
    }
    return {
      catalogue: manifest.catalogue,
      sourceCount: manifest.sourceCount,
      tileCount: particleNames.length,
      recordsBySourceId,
      positionMatchesByHost,
    };
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    return loadFallbackGaiaMatches(rows);
  }
}

async function loadFallbackGaiaMatches(rows) {
  const tileDirectory = path.join(PROJECT_ROOT, "public/catalog/gaia-dr3/tiles");
  const tileFiles = (await readdir(tileDirectory)).filter((file) => file.endsWith(".json")).sort();
  const recordsBySourceId = new Map();
  for (const file of tileFiles) {
    const records = JSON.parse(await readFile(path.join(tileDirectory, file), "utf8"));
    for (const record of records) recordsBySourceId.set(record[0], record);
  }
  const positionMatchesByHost = new Map();
  for (const row of uniqueHostRows(rows)) {
    const ra = number(row.ra);
    const dec = number(row.dec);
    if (ra === null || dec === null) continue;
    const match = nearestMatch(
      ra,
      dec,
      [...recordsBySourceId.values()].map((record) => ({
        value: record,
        ...gaiaRecordAtEpoch2000(record),
      })),
      POSITION_TOLERANCE_ARCSEC,
    );
    if (match) positionMatchesByHost.set(text(row.hostname), [match]);
  }
  return {
    catalogue: "Gaia DR3 checked-in fallback",
    sourceCount: recordsBySourceId.size,
    tileCount: tileFiles.length,
    recordsBySourceId,
    positionMatchesByHost,
  };
}

function buildGaiaMatchTargets(rows) {
  const buckets = new Map();
  for (const row of uniqueHostRows(rows)) {
    const ra = number(row.ra);
    const dec = number(row.dec);
    if (ra === null || dec === null) continue;
    const unit = equatorialUnit(ra, dec);
    const target = { hostName: text(row.hostname), unit };
    const base = unit.map(gridCoordinate);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          const key = `${base[0] + dx}:${base[1] + dy}:${base[2] + dz}`;
          const values = buckets.get(key);
          if (values) values.push(target);
          else buckets.set(key, [target]);
        }
      }
    }
  }
  return { buckets };
}

function scanGaiaParticleFile(buffer, state) {
  let offset = 0;
  const token = buffer.readInt32BE(offset);
  offset += 4;
  const version = token < 0 ? buffer.readInt32BE(offset) : 1;
  if (token < 0) offset += 4;
  if (version !== 2 && version !== 3)
    throw new Error(`Unsupported Gaia particle version ${version}`);
  const count = buffer.readInt32BE(offset);
  offset += 4;
  for (let index = 0; index < count; index += 1) {
    const gaiaX = buffer.readDoubleBE(offset);
    const gaiaY = buffer.readDoubleBE(offset + 8);
    const gaiaZ = buffer.readDoubleBE(offset + 16);
    offset += 36;
    const pmRa = finiteOrNull(buffer.readFloatBE(offset));
    const pmDec = finiteOrNull(buffer.readFloatBE(offset + 4));
    const radialVelocity = finiteOrNull(buffer.readFloatBE(offset + 8));
    const magnitude = buffer.readFloatBE(offset + 12);
    const bpRp = finiteOrNull(buffer.readFloatBE(offset + 20));
    const temperature = version === 3 ? finiteOrNull(buffer.readFloatBE(offset + 28)) : null;
    offset += version === 2 ? 28 : 32;
    if (version === 2) offset += 4;
    const sourceIdOffset = offset;
    offset += 8;
    const nameLength = buffer.readInt32BE(offset);
    offset += 4 + nameLength * 2;

    const distance = Math.hypot(gaiaZ, gaiaX, gaiaY);
    const ra2016 = positiveDegrees(Math.atan2(gaiaX, gaiaZ));
    const dec2016 = (Math.asin(clampUnit(gaiaY / Math.max(distance, 1e-30))) * 180) / Math.PI;
    const cosDec = Math.max(Math.cos((dec2016 * Math.PI) / 180), 1e-6);
    const ra2000 = pmRa === null ? ra2016 : ra2016 - (pmRa * 16) / 3_600_000 / cosDec;
    const dec2000 = pmDec === null ? dec2016 : dec2016 - (pmDec * 16) / 3_600_000;
    const unit = equatorialUnit(ra2000, dec2000);
    const targets = state.targetBuckets.get(unit.map(gridCoordinate).join(":"));
    const needsSourceId = targets || state.directSourceIds.size > 0;
    if (!needsSourceId) continue;
    const sourceId = buffer.readBigInt64BE(sourceIdOffset).toString();
    let record = null;
    const getRecord = () => {
      record ??= [
        sourceId,
        0,
        0,
        0,
        ra2016,
        dec2016,
        distance > 0 ? 1_000 / (distance / PARSEC_DISPLAY_UNITS) : 0,
        null,
        pmRa,
        pmDec,
        radialVelocity,
        magnitude,
        bpRp,
        temperature,
        0,
        0,
        null,
      ];
      state.recordsBySourceId.set(sourceId, record);
      return record;
    };
    if (state.directSourceIds.has(sourceId)) getRecord();
    if (!targets) continue;
    for (const target of targets) {
      const separationArcsec = unitSeparationArcsec(unit, target.unit);
      if (separationArcsec > POSITION_TOLERANCE_ARCSEC) continue;
      const matches = state.positionMatchesByHost.get(target.hostName);
      const match = { value: getRecord(), separationArcsec };
      if (matches) matches.push(match);
      else state.positionMatchesByHost.set(target.hostName, [match]);
    }
  }
  return count;
}

function flattenManifestUrls(node) {
  return [...(node.url ? [node.url] : []), ...(node.children?.flatMap(flattenManifestUrls) ?? [])];
}

function uniqueHostRows(rows) {
  return [...new Map(rows.map((row) => [text(row.hostname), row])).values()].filter((row) =>
    text(row.hostname),
  );
}

function gaiaSourceId(value) {
  const match = text(value).match(/(?:Gaia\s+DR3\s+)?(\d{10,22})$/i);
  return match?.[1] ?? null;
}

function gaiaRecordAtEpoch2000(record) {
  const ra = record[4];
  const dec = record[5];
  const cosDec = Math.max(Math.cos((dec * Math.PI) / 180), 1e-6);
  return {
    ra: record[8] === null ? ra : ra - (record[8] * 16) / 3_600_000 / cosDec,
    dec: record[9] === null ? dec : dec - (record[9] * 16) / 3_600_000,
  };
}

function equatorialUnit(raDegrees, decDegrees) {
  const ra = (raDegrees * Math.PI) / 180;
  const dec = (decDegrees * Math.PI) / 180;
  const cosDec = Math.cos(dec);
  return [cosDec * Math.cos(ra), cosDec * Math.sin(ra), Math.sin(dec)];
}

function gridCoordinate(value) {
  return Math.floor((value + 1) / POSITION_GRID_RADIANS);
}

function unitSeparationArcsec(left, right) {
  const cosine = left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
  return (Math.acos(Math.min(1, Math.max(-1, cosine))) * 180 * 3600) / Math.PI;
}

function positiveDegrees(radians) {
  return ((((radians * 180) / Math.PI) % 360) + 360) % 360;
}

function clampUnit(value) {
  return Math.min(1, Math.max(-1, value));
}

function finiteOrNull(value) {
  return Number.isFinite(value) ? value : null;
}

function angularSeparationArcsec(ra1, dec1, ra2, dec2) {
  const radians = Math.PI / 180;
  const deltaRa = (ra1 - ra2) * radians;
  const dec1Radians = dec1 * radians;
  const dec2Radians = dec2 * radians;
  const cosine =
    Math.sin(dec1Radians) * Math.sin(dec2Radians) +
    Math.cos(dec1Radians) * Math.cos(dec2Radians) * Math.cos(deltaRa);
  return (Math.acos(Math.min(1, Math.max(-1, cosine))) / radians) * 3600;
}

function buildReport({
  options,
  checksum,
  rows,
  candidates,
  admission,
  hostMatches,
  localCatalog,
  existingExternalIds,
}) {
  const rejectionReasons = countValues(
    admission.rejected.flatMap((rejection) => rejection.reasons),
  );
  const hostBasisByName = new Map(
    [...hostMatches].map(([name, match]) => [name, match?.basis ?? "unmatched"]),
  );
  const hostCoverage = countValues([...hostBasisByName.values()]);
  const planetHostCoverage = countValues(
    rows.map((row) => hostBasisByName.get(text(row.hostname)) ?? "unmatched"),
  );
  const positionalSeparations = [...hostMatches.values()]
    .filter((match) => match?.basis.endsWith("position"))
    .map((match) => match.separationArcsec)
    .sort((left, right) => left - right);
  const multiplicity = countValues(candidates.map((candidate) => candidate.hostNature));
  const geometry = {
    complete: candidates.filter(hasCompleteGeometry).length,
    missingRadius: candidates.filter((candidate) => candidate.radiusEarth === null).length,
    missingSemimajorAxis: candidates.filter((candidate) => candidate.semimajorAxisAu === null)
      .length,
    missingPeriod: candidates.filter((candidate) => candidate.orbitalPeriodDays === null).length,
    missingEccentricity: candidates.filter((candidate) => candidate.eccentricity === null).length,
  };
  const locallyMatchedRejected = admission.rejected.filter(
    ({ candidate }) => candidate.matchedHostObjectId !== null,
  );
  const existingInSnapshot = candidates.filter((candidate) =>
    existingExternalIds.has(candidate.externalId),
  ).length;
  const ambiguousPositionMatches = [...hostMatches.values()].filter(
    (match) => match?.basis.endsWith("position") && match.candidateCount > 1,
  ).length;
  const visualizationBasis = countValues(
    admission.additions.map((addition) => addition.visualizationBasis),
  );
  const valueBasis = Object.fromEntries(
    ["orbitCentre", "radius", "semimajorAxis", "orbitalPeriod", "eccentricity"].map((field) => [
      field,
      countValues(admission.additions.map((addition) => addition[`${field}Basis`])),
    ]),
  );
  const hasGaiaDr3Ids = rows.some((row) => gaiaSourceId(row.gaia_dr3_id));
  const hasCircumbinaryFlags = rows.some((row) => Object.hasOwn(row, "cb_flag"));

  return {
    generatedAt: new Date().toISOString(),
    source: {
      snapshotDate: options.snapshotDate,
      sourceUrl: options.sourceUrl,
      originalCatalog: "NASA Exoplanet Archive PSCompPars",
      sha256: checksum,
      liveArchiveStatus: options.liveArchiveStatus,
      officialCurrentCount: options.officialCurrentCount,
      officialCurrentCountDate: options.officialCurrentCountDate,
      limitations: [
        "The live NASA TAP endpoint was unavailable during generation; this is a preserved fallback snapshot.",
        ...(hasGaiaDr3Ids
          ? []
          : [
              "This snapshot has no gaia_dr3_id column, so host matching uses names or a conservative 5 arcsec positional cross-match.",
            ]),
        ...(hasCircumbinaryFlags
          ? []
          : [
              "This snapshot has no cb_flag column; unresolved multiple hosts use an explicitly illustrative system barycentre.",
            ]),
        "Multiplicity alone does not identify the planet's actual component or barycentre.",
      ],
    },
    localCatalog: {
      curatedStars: localCatalog.curatedStars.length,
      gaiaCatalogue: localCatalog.gaia.catalogue,
      gaiaSources: localCatalog.gaia.sourceCount,
      gaiaTiles: localCatalog.gaia.tileCount,
      gaiaSourcesNearSnapshotHosts: localCatalog.gaiaRecords.length,
      knownPhysicalSystems: localCatalog.knownSystems.length,
      modeledNonfictionExoplanets: existingExternalIds.size,
    },
    snapshot: {
      planets: rows.length,
      distinctHosts: hostMatches.size,
      existingModeledPlanetsPresent: existingInSnapshot,
      notCoveredByFallbackSnapshot:
        options.officialCurrentCount === null
          ? null
          : Math.max(0, options.officialCurrentCount - rows.length),
    },
    hostCoverage: {
      distinctHosts: hostCoverage,
      planets: planetHostCoverage,
      positionalMatchQualityArcsec: {
        count: positionalSeparations.length,
        median: percentile(positionalSeparations, 0.5),
        p95: percentile(positionalSeparations, 0.95),
        maximum: positionalSeparations.at(-1) ?? null,
        ambiguousWithinTolerance: ambiguousPositionMatches,
      },
    },
    multiplicity,
    geometry,
    admission: {
      automaticAdditions: admission.additions.length,
      rejected: admission.rejected.length,
      locallyMatchedButRejected: locallyMatchedRejected.length,
      rejectionReasons,
      visualizationBasis,
      valueBasis,
    },
    samples: {
      automaticAdditions: admission.additions.slice(0, 20).map(compactAddition),
      locallyMatchedRejected: locallyMatchedRejected.slice(0, 20).map(compactRejection),
    },
  };
}

function renderMarkdown(report) {
  const total = report.snapshot.planets;
  const hostTotal = report.snapshot.distinctHosts;
  const hostCoverage = report.hostCoverage.distinctHosts;
  const planetCoverage = report.hostCoverage.planets;
  const reasons = report.admission.rejectionReasons;
  const sourceGap = report.snapshot.notCoveredByFallbackSnapshot;
  const matchQuality = report.hostCoverage.positionalMatchQualityArcsec;
  return `# Exoplanet import readiness audit

Generated: ${report.generatedAt}

## Status

This report assesses catalogue matches and rendering eligibility. The star, system and planet catalogues are unchanged by the assessment.

NASA Exoplanet Archive TAP returned HTTP 503 during report generation. The analysis uses the [archived NASA PSCompPars export](${report.source.sourceUrl}) dated **${report.source.snapshotDate}**, SHA-256 \`${report.source.sha256}\`.

NASA reported **${format(report.source.officialCurrentCount)}** confirmed planets on ${report.source.officialCurrentCountDate}. The fallback snapshot contains **${format(total)}**, leaving at least **${format(sourceGap)}** newer records outside this report.

## Summary

| Metric | Result |
| --- | ---: |
| Planets in the snapshot | ${format(total)} |
| Distinct host names | ${format(hostTotal)} |
| Known planets already modelled and found in the snapshot | ${format(report.snapshot.existingModeledPlanetsPresent)} / ${format(report.localCatalog.modeledNonfictionExoplanets)} |
| Hosts matched to curated stars | ${format((hostCoverage["curated-name"] ?? 0) + (hostCoverage["curated-position"] ?? 0))} (${percent((hostCoverage["curated-name"] ?? 0) + (hostCoverage["curated-position"] ?? 0), hostTotal)}) |
| Hosts found by direct Gaia DR3 ID | ${format(hostCoverage["gaia-dr3-id"] ?? 0)} (${percent(hostCoverage["gaia-dr3-id"] ?? 0, hostTotal)}) |
| Hosts matched by position across the full Gaia pack | ${format(hostCoverage["gaia-pack-position"] ?? 0)} (${percent(hostCoverage["gaia-pack-position"] ?? 0, hostTotal)}) |
| Hosts absent from the current local catalogue | ${format(hostCoverage.unmatched ?? 0)} (${percent(hostCoverage.unmatched ?? 0, hostTotal)}) |
| Planets with complete source geometry | ${format(report.geometry.complete)} (${percent(report.geometry.complete, total)}) |
| Visualization plans produced | ${format(report.admission.automaticAdditions)} (${percent(report.admission.automaticAdditions, total)}) |

Missing geometry now receives an explicit \`modelled\` or \`illustrative\` basis. The main remaining constraint is the presence of the host star in the local Gaia pack.

## Host coverage in the local catalogue

The local comparison includes ${format(report.localCatalog.curatedStars)} curated stars and the full active **${report.localCatalog.gaiaCatalogue}** pack, containing ${format(report.localCatalog.gaiaSources)} sources in ${format(report.localCatalog.gaiaTiles)} binary tiles. Of these, ${format(report.localCatalog.gaiaSourcesNearSnapshotHosts)} lie within 5″ of at least one host in the snapshot.

| Match basis | Distinct hosts | Planets |
| --- | ---: | ---: |
| Curated name or alias | ${format(hostCoverage["curated-name"] ?? 0)} | ${format(planetCoverage["curated-name"] ?? 0)} |
| Curated star position | ${format(hostCoverage["curated-position"] ?? 0)} | ${format(planetCoverage["curated-position"] ?? 0)} |
| Direct \`gaia_dr3_id\` | ${format(hostCoverage["gaia-dr3-id"] ?? 0)} | ${format(planetCoverage["gaia-dr3-id"] ?? 0)} |
| Source position in the full Gaia pack | ${format(hostCoverage["gaia-pack-position"] ?? 0)} | ${format(planetCoverage["gaia-pack-position"] ?? 0)} |
| Unmatched | ${format(hostCoverage.unmatched ?? 0)} | ${format(planetCoverage.unmatched ?? 0)} |

Positional matches use a 5-arcsecond limit. Gaia positions are propagated from J2016.0 to J2000 using proper motion. More distant candidates remain unmatched. A direct \`gaia_dr3_id\` always takes priority.

For ${format(matchQuality.count)} positional matches the median separation is ${decimal(matchQuality.median)}″, the 95th percentile is ${decimal(matchQuality.p95)}″ and the maximum is ${decimal(matchQuality.maximum)}″. In ${format(matchQuality.ambiguousWithinTolerance)} cases more than one Gaia source lies within the search radius. Confirm these by direct ID before automatic import.

## Geometry coverage

| Source measurement | Records missing a value |
| --- | ---: |
| Radius | ${format(report.geometry.missingRadius)} |
| Semimajor axis | ${format(report.geometry.missingSemimajorAxis)} |
| Orbital period | ${format(report.geometry.missingPeriod)} |
| Eccentricity | ${format(report.geometry.missingEccentricity)} |

These figures describe the completeness of source measurements. Given stellar mass and either semimajor axis or period, Kepler’s third law supplies the missing orbital parameter. Other gaps receive explicitly labelled illustrative geometry.

## Visualization basis

| Overall plan classification | Planets |
| --- | ---: |
| \`real\` | ${format(report.admission.visualizationBasis.real ?? 0)} |
| \`modelled\` | ${format(report.admission.visualizationBasis.modelled ?? 0)} |
| \`illustrative\` | ${format(report.admission.visualizationBasis.illustrative ?? 0)} |

\`real\` indicates a catalogue value, \`modelled\` a value derived from other measured parameters, and \`illustrative\` an explicit display assumption. The orbit centre, radius, semimajor axis, period and eccentricity each retain their own basis.

| Parameter | \`real\` | \`modelled\` | \`illustrative\` |
| --- | ---: | ---: | ---: |
| Orbit centre | ${format(report.admission.valueBasis.orbitCentre.real ?? 0)} | ${format(report.admission.valueBasis.orbitCentre.modelled ?? 0)} | ${format(report.admission.valueBasis.orbitCentre.illustrative ?? 0)} |
| Radius | ${format(report.admission.valueBasis.radius.real ?? 0)} | ${format(report.admission.valueBasis.radius.modelled ?? 0)} | ${format(report.admission.valueBasis.radius.illustrative ?? 0)} |
| Semimajor axis | ${format(report.admission.valueBasis.semimajorAxis.real ?? 0)} | ${format(report.admission.valueBasis.semimajorAxis.modelled ?? 0)} | ${format(report.admission.valueBasis.semimajorAxis.illustrative ?? 0)} |
| Period | ${format(report.admission.valueBasis.orbitalPeriod.real ?? 0)} | ${format(report.admission.valueBasis.orbitalPeriod.modelled ?? 0)} | ${format(report.admission.valueBasis.orbitalPeriod.illustrative ?? 0)} |
| Eccentricity | ${format(report.admission.valueBasis.eccentricity.real ?? 0)} | ${format(report.admission.valueBasis.eccentricity.modelled ?? 0)} | ${format(report.admission.valueBasis.eccentricity.illustrative ?? 0)} |

## System complexity

| Host multiplicity from \`sy_snum\` | Planets |
| --- | ---: |
| Single star | ${format(report.multiplicity.star ?? 0)} |
| Binary system | ${format(report.multiplicity.binary ?? 0)} |
| Multiple system | ${format(report.multiplicity.multiple ?? 0)} |
| Unknown | ${format(report.multiplicity.unknown ?? 0)} |

The fallback export lacks \`cb_flag\`. For a binary or multiple system with an unknown orbit centre, the temporary model uses the whole-system barycentre with an \`illustrative\` basis. A component or inner barycentre can replace this assumption once the physical topology is established.

## Admission results

| Result | Planets |
| --- | ---: |
| Visualization plans | ${format(report.admission.automaticAdditions)} |
| Already modelled | ${format(reasons["already-present"] ?? 0)} |
| Failed at least one check | ${format(report.admission.rejected)} |
| Host matched locally but planet rejected | ${format(report.admission.locallyMatchedButRejected)} |

Rejection reasons can overlap:

| Reason | Count |
| --- | ---: |
${Object.entries(reasons)
  .sort((left, right) => right[1] - left[1])
  .map(([reason, count]) => `| \`${reason}\` | ${format(count)} |`)
  .join("\n")}

## Example visualization plans

${renderSampleTable(report.samples.automaticAdditions, false)}

## Locally matched records for review

${renderSampleTable(report.samples.locallyMatchedRejected, true)}

## Conclusion

The full local Gaia pack covers about half the hosts in the fallback snapshot. A future live report should use \`gaia_dr3_id\` directly and reserve positional crossmatches for exceptions and ambiguous cases requiring manual review. Hosts missing from the 8.2-million-source sample can be added as a compact layer via Gaia TAP without loading the entire billion-source catalogue.

Automatic deletion is outside the scope of this process. A planet missing from a subsequent snapshot always requires manual review.
`;
}

function renderSampleTable(items, rejected) {
  if (items.length === 0) return "_No records._";
  const header = rejected
    ? "| Planet | Host | Reasons |\n| --- | --- | --- |"
    : "| Planet | Host | Orbit | Basis |\n| --- | --- | --- | --- |";
  const rows = items.map((item) =>
    rejected
      ? `| ${item.name} | ${item.hostObjectId ?? "—"} | ${item.reasons.join(", ")} |`
      : `| ${item.name} | ${item.hostObjectId} | ${item.semimajorAxisAu} AU / ${item.orbitalPeriodDays} d | ${item.visualizationBasis} |`,
  );
  return [header, ...rows].join("\n");
}

function compactAddition(addition) {
  return {
    name: addition.name,
    hostObjectId: addition.hostObjectId,
    semimajorAxisAu: addition.semimajorAxisAu,
    orbitalPeriodDays: addition.orbitalPeriodDays,
    visualizationBasis: addition.visualizationBasis,
  };
}

function compactRejection(rejection) {
  return {
    name: rejection.candidate.name,
    hostObjectId: rejection.candidate.matchedHostObjectId,
    reasons: rejection.reasons,
  };
}

function hasCompleteGeometry(candidate) {
  return (
    candidate.radiusEarth !== null &&
    candidate.semimajorAxisAu !== null &&
    candidate.orbitalPeriodDays !== null &&
    candidate.eccentricity !== null
  );
}

function countValues(values) {
  const counts = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}

function parseCsvObjects(input) {
  const records = parseCsv(input);
  const headers = records.shift() ?? [];
  return records
    .filter((record) => record.some((value) => value !== ""))
    .map((record) =>
      Object.fromEntries(headers.map((header, index) => [header, record[index] ?? ""])),
    );
}

function parseCsv(input) {
  const records = [];
  let record = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (character === '"') {
      if (quoted && input[index + 1] === '"') {
        value += '"';
        index += 1;
      } else quoted = !quoted;
    } else if (character === "," && !quoted) {
      record.push(value);
      value = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && input[index + 1] === "\n") index += 1;
      record.push(value);
      records.push(record);
      record = [];
      value = "";
    } else value += character;
  }
  if (value !== "" || record.length > 0) {
    record.push(value);
    records.push(record);
  }
  return records;
}

function parseOptions(args) {
  const values = new Map();
  for (let index = 0; index < args.length; index += 2) {
    values.set(args[index], args[index + 1]);
  }
  const required = (name) => {
    const value = values.get(name);
    if (!value) throw new Error(`Missing required option ${name}`);
    return value;
  };
  const outputBase = values.get("--output-base") ?? "reports/exoplanet-import-readiness-2026-05-30";
  const officialCurrentCount = number(values.get("--official-current-count"));
  return {
    input: path.resolve(PROJECT_ROOT, required("--input")),
    snapshotDate: required("--snapshot-date"),
    sourceUrl: required("--source-url"),
    liveArchiveStatus: values.get("--live-status") ?? "unknown",
    officialCurrentCount,
    officialCurrentCountDate: values.get("--official-current-count-date") ?? "unknown",
    outputMarkdown: path.resolve(PROJECT_ROOT, `${outputBase}.md`),
    outputJson: path.resolve(PROJECT_ROOT, `${outputBase}.json`),
  };
}

function normalizeName(value) {
  return text(value)
    .normalize("NFKD")
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

function number(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function format(value) {
  return value === null || value === undefined ? "unknown" : value.toLocaleString("en-US");
}

function percent(value, total) {
  return total === 0 ? "0%" : `${((value / total) * 100).toFixed(1)}%`;
}

function percentile(sortedValues, fraction) {
  if (sortedValues.length === 0) return null;
  return sortedValues[
    Math.min(sortedValues.length - 1, Math.floor(sortedValues.length * fraction))
  ];
}

function decimal(value) {
  return value === null ? "unknown" : value.toFixed(3);
}
