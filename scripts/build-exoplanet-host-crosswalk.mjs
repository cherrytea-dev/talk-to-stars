import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { format as formatWithPrettier } from "prettier";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, "..");
const SIMBAD_TAP_URL = "https://simbad.idia.ac.za/simbad/sim-tap/sync";
const NASA_ALIAS_URL =
  "https://exoplanetarchive.ipac.caltech.edu/cgi-bin/Lookup/nph-aliaslookup.py";
const GAIA_TAP_URLS = [
  "https://gaia.ari.uni-heidelberg.de/tap/sync",
  "https://gea.esac.esa.int/tap-server/tap/sync",
];
const options = parseOptions(process.argv.slice(2));

const nasaCsv = await readFile(options.nasaInput, "utf8");
const nasaRows = parseDelimitedObjects(nasaCsv, ",");
const hostGroups = groupHosts(nasaRows);
const cnsText = options.cns5Input ? await readFile(options.cns5Input, "utf8") : null;
const cnsRecords = cnsText ? parseCns5(cnsText) : [];
const hostsForSimbad = hostGroups.filter(
  (host) => !host.gaiaDr3Id || host.distanceParsecs === null,
);
const simbad = await loadSimbad(hostsForSimbad, options);
const hostsForNasaAliases = hostGroups.filter((host) => !host.gaiaDr3Id);
const nasaAliases = await loadNasaAliases(hostsForNasaAliases, options);
const gaiaExternalCrossmatches = await loadGaiaExternalCrossmatches(
  hostsForNasaAliases,
  nasaAliases,
  options,
);
const cnsIndex = buildCnsIndex(cnsRecords);
const enrichments = new Map(
  hostGroups.map((host) => {
    const simbadRecord = simbad.records[host.name] ?? null;
    const nasaAliasRecord = nasaAliases.records[host.name] ?? null;
    const cnsMatch = findCnsMatch(host, simbadRecord, cnsIndex);
    const gaiaExternalMatch = resolveGaiaExternalMatch(
      host,
      nasaAliasRecord,
      gaiaExternalCrossmatches,
    );
    const gaiaDr3Id =
      host.gaiaDr3Id ??
      gaiaIdFromAliases(nasaAliasRecord?.aliases ?? []) ??
      cnsMatch?.gaiaDr3Id ??
      gaiaIdFromAliases(simbadRecord?.aliases ?? []) ??
      (gaiaExternalMatch.status === "confirmed" ? gaiaExternalMatch.gaiaDr3Id : null);
    return [host.name, { simbadRecord, nasaAliasRecord, cnsMatch, gaiaExternalMatch, gaiaDr3Id }];
  }),
);
const hostsForGaiaPositionSearch = hostGroups.filter((host) => {
  const enrichment = enrichments.get(host.name);
  return (
    !enrichment.gaiaDr3Id &&
    enrichment.gaiaExternalMatch.status === "none" &&
    !host.detectionFlags.microlensing &&
    !host.detectionFlags.pulsarTiming
  );
});
const gaiaPositionCandidates = await loadGaiaPositionCandidates(
  hostsForGaiaPositionSearch,
  enrichments,
  options,
);
for (const host of hostsForGaiaPositionSearch) {
  const enrichment = enrichments.get(host.name);
  const gaiaPositionMatch = resolveGaiaPositionMatch(
    host,
    gaiaPositionCandidates.records[host.name] ?? null,
  );
  enrichment.gaiaPositionMatch = gaiaPositionMatch;
  if (gaiaPositionMatch.status === "confirmed") {
    enrichment.gaiaDr3Id = gaiaPositionMatch.gaiaDr3Id;
  }
}
const localGaiaSources = await findLocalGaiaSources(
  new Set([...enrichments.values()].map((value) => value.gaiaDr3Id).filter(Boolean)),
);

const hosts = hostGroups.map((host) =>
  buildHostRecord(host, enrichments.get(host.name), localGaiaSources),
);
const summary = buildSummary(hosts);
const snapshot = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  sources: {
    nasa: {
      catalog: "NASA Exoplanet Archive PSCompPars",
      retrievedAt: options.snapshotDate,
      sourceUrl: options.nasaSourceUrl,
      sha256: sha256(nasaCsv),
    },
    simbad: {
      catalog: "SIMBAD",
      retrievedAt: simbad.retrievedAt,
      sourceUrl: SIMBAD_TAP_URL,
      queriedHosts: hostsForSimbad.length,
    },
    nasaAliases: {
      service: "NASA Exoplanet Archive System Aliases",
      retrievedAt: nasaAliases.retrievedAt,
      sourceUrl: NASA_ALIAS_URL,
      queriedHosts: hostsForNasaAliases.length,
    },
    gaiaExternalCrossmatches: {
      catalog: "Gaia DR3 external-catalogue best-neighbour tables",
      retrievedAt: gaiaExternalCrossmatches.retrievedAt,
      sourceUrl: GAIA_TAP_URLS[0],
      records: gaiaExternalCrossmatches.records.length,
    },
    gaiaPositionCandidates: {
      catalog: "Gaia DR3 gaia_source",
      retrievedAt: gaiaPositionCandidates.retrievedAt,
      sourceUrl: GAIA_TAP_URLS[0],
      queriedHosts: hostsForGaiaPositionSearch.length,
      radiusArcsec: 5,
    },
    cns5: cnsText
      ? {
          catalog: "Fifth Catalogue of Nearby Stars (CNS5)",
          sourceUrl: "https://cdsarc.cds.unistra.fr/viz-bin/cat/J/A+A/670/A19",
          sha256: sha256(cnsText),
          records: cnsRecords.length,
        }
      : null,
  },
  summary,
  hosts,
};

await writeJson(options.snapshotOutput, snapshot);
await writeJson(options.reportJson, buildReport(snapshot));
await writeMarkdown(options.reportMarkdown, renderReport(snapshot));
console.log(`Mapped ${summary.hosts.toLocaleString("en-US")} exoplanet hosts`);
console.log(`Wrote ${path.relative(PROJECT_ROOT, options.snapshotOutput)}`);
console.log(`Wrote ${path.relative(PROJECT_ROOT, options.reportMarkdown)}`);
console.log(`Wrote ${path.relative(PROJECT_ROOT, options.reportJson)}`);

function groupHosts(rows) {
  const groups = new Map();
  for (const row of rows) {
    const name = text(row.hostname);
    if (!name) continue;
    const values = groups.get(name) ?? [];
    values.push(row);
    groups.set(name, values);
  }
  return [...groups]
    .map(([name, rowsForHost]) => {
      const value = (column) => rowsForHost.map((row) => text(row[column])).find(Boolean) ?? null;
      return {
        name,
        planetNames: [...new Set(rowsForHost.map((row) => text(row.pl_name)).filter(Boolean))],
        gaiaDr3Id: numericIdentifier(value("gaia_dr3_id")),
        gaiaDr2Id: numericIdentifier(value("gaia_dr2_id")),
        hipId: numericIdentifier(value("hip_name")),
        hdId: numericIdentifier(value("hd_name")),
        ticId: numericIdentifier(value("tic_id")),
        stellarCount: number(value("sy_snum")),
        hasCircumbinaryPlanet: rowsForHost.some((row) => number(row.cb_flag) === 1),
        raDegrees: number(value("ra")),
        decDegrees: number(value("dec")),
        distanceParsecs: number(value("sy_dist")),
        parallaxMas: number(value("sy_plx")),
        pmRaMasYr: number(value("sy_pmra")),
        pmDecMasYr: number(value("sy_pmdec")),
        massSolar: number(value("st_mass")),
        discoveryMethods: [
          ...new Set(rowsForHost.map((row) => text(row.discoverymethod)).filter(Boolean)),
        ].sort(),
        detectionFlags: {
          microlensing: rowsForHost.some((row) => number(row.micro_flag) === 1),
          pulsarTiming: rowsForHost.some((row) => number(row.pul_flag) === 1),
          imaging: rowsForHost.some((row) => number(row.ima_flag) === 1),
        },
      };
    })
    .sort((left, right) => left.name.localeCompare(right.name));
}

async function loadSimbad(hosts, { fetchSimbad, simbadCache }) {
  if (!fetchSimbad) return JSON.parse(await readFile(simbadCache, "utf8"));
  const records = [];
  for (const names of chunks(
    hosts.map((host) => host.name),
    60,
  )) {
    const quotedNames = names.map((name) => `'${name.replaceAll("'", "''")}'`).join(",");
    const query = `select ident.id as queried_id,basic.oid,basic.main_id,basic.ra,basic.dec,basic.otype,basic.plx_value,basic.plx_err,basic.pmra,basic.pmdec from basic join ident on basic.oid=ident.oidref where ident.id in (${quotedNames})`;
    const csv = await querySimbad(query);
    records.push(...parseDelimitedObjects(csv, ","));
  }

  const aliasesByOid = new Map();
  const oids = [...new Set(records.map((record) => text(record.oid)).filter(Boolean))];
  for (const oidChunk of chunks(oids, 150)) {
    const csv = await querySimbad(
      `select oidref,id from ident where oidref in (${oidChunk.join(",")})`,
    );
    for (const row of parseDelimitedObjects(csv, ",")) {
      const oid = text(row.oidref);
      const aliases = aliasesByOid.get(oid) ?? [];
      aliases.push(text(row.id));
      aliasesByOid.set(oid, aliases);
    }
  }

  const byRequestedName = new Map();
  for (const record of records) {
    const requestedName = text(record.queried_id);
    const candidate = {
      oid: text(record.oid),
      mainId: text(record.main_id),
      objectType: text(record.otype),
      raDegrees: number(record.ra),
      decDegrees: number(record.dec),
      parallaxMas: number(record.plx_value),
      parallaxErrorMas: number(record.plx_err),
      pmRaMasYr: number(record.pmra),
      pmDecMasYr: number(record.pmdec),
      aliases: [...new Set(aliasesByOid.get(text(record.oid)) ?? [])].sort(),
    };
    const existing = byRequestedName.get(requestedName);
    if (!existing) byRequestedName.set(requestedName, candidate);
  }
  const result = {
    retrievedAt: new Date().toISOString(),
    serviceUrl: SIMBAD_TAP_URL,
    records: Object.fromEntries(
      [...byRequestedName].sort(([left], [right]) => left.localeCompare(right)),
    ),
  };
  await mkdir(path.dirname(simbadCache), { recursive: true });
  await writeFile(simbadCache, `${JSON.stringify(result, null, 2)}\n`);
  return result;
}

async function querySimbad(query) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const body = new URLSearchParams({ request: "doQuery", lang: "adql", query, format: "csv" });
      const response = await fetch(SIMBAD_TAP_URL, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body,
      });
      if (!response.ok)
        throw new Error(`SIMBAD TAP returned ${response.status}: ${await response.text()}`);
      return await response.text();
    } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 500));
    }
  }
  throw lastError;
}

async function loadNasaAliases(hosts, { fetchNasaAliases, nasaAliasesCache }) {
  let cached = { retrievedAt: null, serviceUrl: NASA_ALIAS_URL, records: {} };
  try {
    cached = JSON.parse(await readFile(nasaAliasesCache, "utf8"));
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  if (!fetchNasaAliases) return cached;

  const records = { ...cached.records };
  const missing = hosts.filter((host) => !records[host.name]);
  let completed = 0;
  await mapWithConcurrency(missing, 8, async (host) => {
    const url = new URL(NASA_ALIAS_URL);
    url.searchParams.set("objname", host.name);
    const payload = await fetchJsonWithRetry(url);
    records[host.name] = compactNasaAliasRecord(host.name, payload);
    completed += 1;
    if (completed % 25 === 0 || completed === missing.length) {
      process.stderr.write(`NASA aliases ${completed}/${missing.length}\n`);
    }
  });

  const result = {
    retrievedAt: new Date().toISOString(),
    serviceUrl: NASA_ALIAS_URL,
    records: Object.fromEntries(
      Object.entries(records).sort(([left], [right]) => left.localeCompare(right)),
    ),
  };
  await mkdir(path.dirname(nasaAliasesCache), { recursive: true });
  await writeFile(nasaAliasesCache, `${JSON.stringify(result, null, 2)}\n`);
  return result;
}

function compactNasaAliasRecord(requestedName, payload) {
  const manifest = payload?.manifest ?? {};
  const stars = Object.entries(payload?.system?.objects?.stellar_set?.stars ?? {}).map(
    ([name, value]) => ({
      name,
      isHost: value?.is_host === "True",
      isRequested: value?.requested_object === "True",
      aliases: [...new Set(value?.alias_set?.aliases ?? [])].sort(),
    }),
  );
  const requestedKey = normalizeName(requestedName);
  const host =
    stars.find((star) => star.isRequested) ??
    stars.find(
      (star) =>
        star.isHost &&
        [star.name, ...star.aliases].some((alias) => normalizeName(alias) === requestedKey),
    ) ??
    stars.find((star) => star.isHost) ??
    null;
  return {
    lookupStatus: text(manifest.lookup_status) || "UNKNOWN",
    resolvedName: text(manifest.resolved_name) || null,
    systemName: text(manifest.system_name) || null,
    aliases: host?.aliases ?? [],
    stellarComponents: stars,
  };
}

async function fetchJsonWithRetry(url) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(45_000) });
      if (!response.ok) throw new Error(`${url} returned ${response.status}`);
      return await response.json();
    } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 750));
    }
  }
  throw lastError;
}

async function loadGaiaExternalCrossmatches(hosts, nasaAliases, options) {
  let cached = { retrievedAt: null, serviceUrl: GAIA_TAP_URLS[0], records: [] };
  try {
    cached = JSON.parse(await readFile(options.gaiaCrossmatchesCache, "utf8"));
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  if (!options.fetchGaiaCrossmatches) return cached;

  const identifiers = collectExternalIdentifiers(hosts, nasaAliases);
  const definitions = [
    {
      catalog: "2mass",
      table: "gaiadr3.tmass_psc_xsc_best_neighbour",
      values: identifiers.tmass,
      matesExpression: "b.number_of_mates",
      quoteValues: true,
    },
    {
      catalog: "hipparcos2",
      table: "gaiadr3.hipparcos2_best_neighbour",
      values: identifiers.hipparcos2,
      matesExpression: "0",
      quoteValues: false,
    },
    {
      catalog: "allwise",
      table: "gaiadr3.allwise_best_neighbour",
      values: identifiers.allwise,
      matesExpression: "b.number_of_mates",
      quoteValues: true,
    },
  ];
  const records = [];
  for (const definition of definitions) {
    for (const batch of chunks(definition.values, 100)) {
      if (batch.length === 0) continue;
      const values = batch
        .map((value) => (definition.quoteValues ? `'${value.replaceAll("'", "''")}'` : value))
        .join(",");
      const query = `SELECT b.original_ext_source_id,b.source_id,b.angular_distance,b.number_of_neighbours,${definition.matesExpression} AS number_of_mates,b.xm_flag,g.ra,g.dec,g.parallax,g.pmra,g.pmdec,g.phot_g_mean_mag,g.ruwe,g.duplicated_source,g.astrometric_params_solved FROM ${definition.table} AS b JOIN gaiadr3.gaia_source AS g ON b.source_id=g.source_id WHERE b.original_ext_source_id IN (${values})`;
      const rows = await queryGaiaTap(query);
      records.push(
        ...rows.map((row) => ({
          catalog: definition.catalog,
          originalId: text(row.original_ext_source_id),
          gaiaDr3Id: text(row.source_id),
          angularDistanceArcsec: number(row.angular_distance),
          numberOfNeighbours: number(row.number_of_neighbours),
          numberOfMates: number(row.number_of_mates),
          crossmatchFlag: number(row.xm_flag),
          raDegrees: number(row.ra),
          decDegrees: number(row.dec),
          parallaxMas: number(row.parallax),
          pmRaMasYr: number(row.pmra),
          pmDecMasYr: number(row.pmdec),
          photGMeanMag: number(row.phot_g_mean_mag),
          ruwe: number(row.ruwe),
          duplicatedSource: number(row.duplicated_source) === 1,
          astrometricParamsSolved: number(row.astrometric_params_solved),
        })),
      );
    }
  }
  const result = {
    retrievedAt: new Date().toISOString(),
    serviceUrl: GAIA_TAP_URLS[0],
    records: records.sort(
      (left, right) =>
        left.catalog.localeCompare(right.catalog) ||
        left.originalId.localeCompare(right.originalId),
    ),
  };
  await mkdir(path.dirname(options.gaiaCrossmatchesCache), { recursive: true });
  await writeFile(options.gaiaCrossmatchesCache, `${JSON.stringify(result, null, 2)}\n`);
  return result;
}

function collectExternalIdentifiers(hosts, nasaAliases) {
  const result = { tmass: new Set(), hipparcos2: new Set(), allwise: new Set() };
  for (const host of hosts) {
    const aliases = nasaAliases.records[host.name]?.aliases ?? [];
    for (const alias of aliases) {
      const tmass = tmassIdFromAlias(alias);
      if (tmass) result.tmass.add(tmass);
      const hip = alias.match(/^HIP (\d+)$/i);
      if (hip) result.hipparcos2.add(hip[1]);
      const wise = allwiseIdFromAlias(alias);
      if (wise) result.allwise.add(wise);
    }
    if (host.hipId) result.hipparcos2.add(host.hipId);
  }
  return Object.fromEntries(
    Object.entries(result).map(([catalog, values]) => [catalog, [...values].sort()]),
  );
}

async function queryGaiaTap(query) {
  const errors = [];
  for (const endpoint of GAIA_TAP_URLS) {
    try {
      const body = new URLSearchParams({
        REQUEST: "doQuery",
        LANG: "ADQL",
        FORMAT: "csv",
        QUERY: query,
      });
      const response = await fetch(endpoint, {
        method: "POST",
        body,
        signal: AbortSignal.timeout(90_000),
      });
      const responseText = await response.text();
      if (!response.ok)
        throw new Error(`${endpoint} returned ${response.status}: ${responseText.slice(0, 500)}`);
      return parseDelimitedObjects(responseText, ",");
    } catch (error) {
      errors.push(error);
    }
  }
  throw new AggregateError(errors, `Gaia TAP query failed: ${query.slice(0, 300)}`);
}

function resolveGaiaExternalMatch(host, nasaAliasRecord, crossmatches) {
  const wanted = new Set();
  for (const alias of nasaAliasRecord?.aliases ?? []) {
    const tmass = tmassIdFromAlias(alias);
    if (tmass) wanted.add(`2mass:${tmass}`);
    const hip = alias.match(/^HIP (\d+)$/i);
    if (hip) wanted.add(`hipparcos2:${hip[1]}`);
    const wise = allwiseIdFromAlias(alias);
    if (wise) wanted.add(`allwise:${wise}`);
  }
  if (host.hipId) wanted.add(`hipparcos2:${host.hipId}`);
  const evidence = crossmatches.records.filter((record) =>
    wanted.has(`${record.catalog}:${record.originalId}`),
  );
  const preciseEvidence = evidence.filter((record) =>
    ["hipparcos2", "2mass"].includes(record.catalog),
  );
  const preciseGaiaIds = [...new Set(preciseEvidence.map((record) => record.gaiaDr3Id))];
  const preciseMatch =
    preciseGaiaIds.length === 1 &&
    preciseEvidence.some((record) => (record.numberOfMates ?? 0) === 0)
      ? preciseGaiaIds[0]
      : null;
  const allwiseEvidence = evidence.filter((record) => record.catalog === "allwise");
  const allwiseGaiaIds = [...new Set(allwiseEvidence.map((record) => record.gaiaDr3Id))];
  const allwiseMatch =
    allwiseGaiaIds.length === 1 &&
    allwiseEvidence.every((record) => (record.numberOfMates ?? 0) === 0)
      ? allwiseGaiaIds[0]
      : null;
  const gaiaDr3Id = preciseMatch ?? allwiseMatch;
  return {
    status: evidence.length === 0 ? "none" : gaiaDr3Id ? "confirmed" : "ambiguous",
    gaiaDr3Id,
    evidence,
  };
}

function tmassIdFromAlias(alias) {
  return alias.match(/^2MASS J([^ ]+)/i)?.[1] ?? null;
}

function allwiseIdFromAlias(alias) {
  return alias.match(/^WISE (J\d{6}\.\d{2}[+-]\d{6}\.\d)/i)?.[1] ?? null;
}

async function loadGaiaPositionCandidates(hosts, enrichments, options) {
  let cached = { retrievedAt: null, serviceUrl: GAIA_TAP_URLS[0], records: {} };
  try {
    cached = JSON.parse(await readFile(options.gaiaPositionsCache, "utf8"));
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  if (!options.fetchGaiaPositions) return cached;

  const searches = hosts.map((host) => {
    const enrichment = enrichments.get(host.name);
    const pmRaMasYr =
      host.pmRaMasYr ??
      enrichment.cnsMatch?.pmRaMasYr ??
      enrichment.simbadRecord?.pmRaMasYr ??
      null;
    const pmDecMasYr =
      host.pmDecMasYr ??
      enrichment.cnsMatch?.pmDecMasYr ??
      enrichment.simbadRecord?.pmDecMasYr ??
      null;
    const center = propagateIcrsPosition(
      host.raDegrees,
      host.decDegrees,
      pmRaMasYr,
      pmDecMasYr,
      16,
    );
    return {
      host,
      rawCenter: { raDegrees: host.raDegrees, decDegrees: host.decDegrees },
      propagatedCenter: center,
      pmRaMasYr,
      pmDecMasYr,
    };
  });
  const candidates = [];
  for (const batch of chunks(searches, 15)) {
    const region = batch
      .map(
        ({ rawCenter, propagatedCenter }) =>
          `(1=CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',${rawCenter.raDegrees},${rawCenter.decDegrees},0.0013888889)) OR 1=CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',${propagatedCenter.raDegrees},${propagatedCenter.decDegrees},0.0013888889)))`,
      )
      .join(" OR ");
    const rows = await queryGaiaTap(
      `SELECT source_id,ra,dec,parallax,pmra,pmdec,phot_g_mean_mag,ruwe,duplicated_source,astrometric_params_solved FROM gaiadr3.gaia_source WHERE ${region}`,
    );
    candidates.push(...rows);
  }

  const records = {};
  for (const search of searches) {
    const matches = candidates
      .map((row) => {
        const raDegrees = number(row.ra);
        const decDegrees = number(row.dec);
        const separationFromNasaArcsec = angularSeparationArcsec(
          search.rawCenter.raDegrees,
          search.rawCenter.decDegrees,
          raDegrees,
          decDegrees,
        );
        const separationFromPropagatedArcsec = angularSeparationArcsec(
          search.propagatedCenter.raDegrees,
          search.propagatedCenter.decDegrees,
          raDegrees,
          decDegrees,
        );
        return {
          gaiaDr3Id: text(row.source_id),
          separationArcsec: Math.min(separationFromNasaArcsec, separationFromPropagatedArcsec),
          positionBasis:
            separationFromNasaArcsec <= separationFromPropagatedArcsec
              ? "nasa-position"
              : "proper-motion-to-2016",
          separationFromNasaArcsec,
          separationFromPropagatedArcsec,
          raDegrees,
          decDegrees,
          parallaxMas: number(row.parallax),
          pmRaMasYr: number(row.pmra),
          pmDecMasYr: number(row.pmdec),
          photGMeanMag: number(row.phot_g_mean_mag),
          ruwe: number(row.ruwe),
          duplicatedSource: number(row.duplicated_source) === 1,
          astrometricParamsSolved: number(row.astrometric_params_solved),
        };
      })
      .filter((candidate) => candidate.separationArcsec <= 5)
      .sort((left, right) => left.separationArcsec - right.separationArcsec);
    records[search.host.name] = {
      searchCenterEpoch: 2016,
      nasaRaDegrees: search.rawCenter.raDegrees,
      nasaDecDegrees: search.rawCenter.decDegrees,
      propagatedRaDegrees: search.propagatedCenter.raDegrees,
      propagatedDecDegrees: search.propagatedCenter.decDegrees,
      expectedPmRaMasYr: search.pmRaMasYr,
      expectedPmDecMasYr: search.pmDecMasYr,
      candidates: matches,
    };
  }
  const result = {
    retrievedAt: new Date().toISOString(),
    serviceUrl: GAIA_TAP_URLS[0],
    records: Object.fromEntries(
      Object.entries(records).sort(([left], [right]) => left.localeCompare(right)),
    ),
  };
  await mkdir(path.dirname(options.gaiaPositionsCache), { recursive: true });
  await writeFile(options.gaiaPositionsCache, `${JSON.stringify(result, null, 2)}\n`);
  return result;
}

function propagateIcrsPosition(raDegrees, decDegrees, pmRaMasYr, pmDecMasYr, years) {
  const cosDec = Math.max(Math.cos((decDegrees * Math.PI) / 180), 1e-6);
  return {
    raDegrees:
      pmRaMasYr === null ? raDegrees : raDegrees + (pmRaMasYr * years) / 3_600_000 / cosDec,
    decDegrees: pmDecMasYr === null ? decDegrees : decDegrees + (pmDecMasYr * years) / 3_600_000,
  };
}

function resolveGaiaPositionMatch(host, search) {
  if (!search) return { status: "not-searched", gaiaDr3Id: null, candidates: [] };
  const candidates = search.candidates ?? [];
  if (candidates.length === 0) return { ...search, status: "none", gaiaDr3Id: null };
  if (host.stellarCount > 1 && candidates.length > 1) {
    return { ...search, status: "ambiguous", gaiaDr3Id: null };
  }

  const nearest = candidates[0];
  const next = candidates[1] ?? null;
  const expectedParallaxMas = host.distanceParsecs > 0 ? 1_000 / host.distanceParsecs : null;
  const distanceConsistent =
    expectedParallaxMas !== null &&
    nearest.parallaxMas !== null &&
    Math.abs(nearest.parallaxMas - expectedParallaxMas) <=
      Math.max(0.5, expectedParallaxMas * 0.35);
  const expectedPm = Math.hypot(search.expectedPmRaMasYr ?? 0, search.expectedPmDecMasYr ?? 0);
  const pmDifference =
    search.expectedPmRaMasYr !== null &&
    search.expectedPmDecMasYr !== null &&
    nearest.pmRaMasYr !== null &&
    nearest.pmDecMasYr !== null
      ? Math.hypot(
          nearest.pmRaMasYr - search.expectedPmRaMasYr,
          nearest.pmDecMasYr - search.expectedPmDecMasYr,
        )
      : null;
  const properMotionConsistent =
    pmDifference !== null && pmDifference <= Math.max(10, expectedPm * 0.25);
  const isolatedByPosition =
    nearest.separationArcsec <= 1 &&
    (!next || next.separationArcsec >= Math.max(1.5, nearest.separationArcsec * 5));
  const exactSinglePosition = candidates.length === 1 && nearest.separationArcsec <= 0.25;
  const confirmed =
    isolatedByPosition && (distanceConsistent || properMotionConsistent || exactSinglePosition);
  return {
    ...search,
    status: confirmed ? "confirmed" : "ambiguous",
    gaiaDr3Id: confirmed ? nearest.gaiaDr3Id : null,
    validation: {
      distanceConsistent,
      properMotionConsistent,
      isolatedByPosition,
      exactSinglePosition,
      expectedParallaxMas,
      properMotionDifferenceMasYr: pmDifference,
    },
  };
}

function parseCns5(input) {
  const lines = input.split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => line.startsWith("recno\tCNS5\t"));
  if (headerIndex < 0) throw new Error("CNS5 TSV header not found");
  const headers = lines[headerIndex].split("\t");
  return lines
    .slice(headerIndex + 3)
    .filter((line) => line.trim() && !line.startsWith("#"))
    .map((line) =>
      Object.fromEntries(
        headers.map((header, index) => [header, line.split("\t")[index]?.trim() ?? ""]),
      ),
    )
    .map((row) => ({
      cns5Id: text(row.CNS5),
      gjId: text(row.GJ),
      component: text(row.Comp),
      gaiaDr3Id: numericIdentifier(row.GaiaDR3),
      hipId: numericIdentifier(row.HIP),
      raDegrees: number(row.RAJ2000),
      decDegrees: number(row.DEJ2000),
      epoch: number(row.Epoch),
      parallaxMas: number(row.plx),
      parallaxErrorMas: number(row.e_plx),
      pmRaMasYr: number(row.pmRA),
      pmDecMasYr: number(row.pmDE),
      simbadName: text(row.SimbadName),
    }));
}

function buildCnsIndex(records) {
  const byGaia = new Map();
  const byHip = new Map();
  const byName = new Map();
  for (const record of records) {
    if (record.gaiaDr3Id) byGaia.set(record.gaiaDr3Id, record);
    if (record.hipId) byHip.set(record.hipId, record);
    for (const name of cnsNames(record)) {
      const key = normalizeName(name);
      const values = byName.get(key) ?? [];
      values.push(record);
      byName.set(key, values);
    }
  }
  return { records, byGaia, byHip, byName };
}

function cnsNames(record) {
  const names = [record.simbadName, record.cns5Id ? `CNS5 ${record.cns5Id}` : ""];
  if (record.gjId) {
    names.push(`GJ ${record.gjId}${record.component ? ` ${record.component}` : ""}`);
    names.push(`Gl ${record.gjId}${record.component ? ` ${record.component}` : ""}`);
  }
  if (record.hipId) names.push(`HIP ${record.hipId}`);
  return names.filter(Boolean);
}

function buildHostRecord(host, enrichment, localGaiaSources) {
  const {
    simbadRecord,
    nasaAliasRecord,
    cnsMatch,
    gaiaExternalMatch,
    gaiaPositionMatch,
    gaiaDr3Id,
  } = enrichment;
  const localGaiaSource = gaiaDr3Id ? localGaiaSources.get(gaiaDr3Id) : null;
  const catalogAliases = [
    host.name,
    gaiaDr3Id && `Gaia DR3 ${gaiaDr3Id}`,
    host.gaiaDr2Id && `Gaia DR2 ${host.gaiaDr2Id}`,
    host.hipId && `HIP ${host.hipId}`,
    host.hdId && `HD ${host.hdId}`,
    host.ticId && `TIC ${host.ticId}`,
    ...(nasaAliasRecord?.aliases ?? []),
    simbadRecord?.mainId,
    ...(simbadRecord?.aliases ?? []),
    ...(cnsMatch ? cnsNames(cnsMatch) : []),
  ].filter(Boolean);
  const distance = resolveDistance(host, simbadRecord, cnsMatch, localGaiaSource);
  const identityBasis = host.gaiaDr3Id
    ? "gaia-dr3"
    : cnsMatch
      ? "cns5"
      : simbadRecord
        ? "simbad"
        : host.gaiaDr2Id || host.hipId || host.hdId || host.ticId
          ? "nasa-catalog-id"
          : "nasa-position";
  const catalogueClassification = classifyHostCatalogueRelation(host, enrichment);
  return {
    id: `nea:host:${host.name.toLocaleLowerCase("en-US")}`,
    name: host.name,
    aliases: [...new Set(catalogAliases)].sort(),
    planetNames: host.planetNames,
    identifiers: {
      gaiaDr3: gaiaDr3Id,
      gaiaDr3Basis: host.gaiaDr3Id
        ? "nasa-pscomppars"
        : gaiaIdFromAliases(nasaAliasRecord?.aliases ?? [])
          ? "nasa-alias-service"
          : cnsMatch?.gaiaDr3Id
            ? "cns5"
            : gaiaDr3Id
              ? gaiaIdFromAliases(simbadRecord?.aliases ?? [])
                ? "simbad-alias"
                : gaiaExternalMatch.status === "confirmed"
                  ? "gaia-external-best-neighbour"
                  : "gaia-position-astrometry"
              : null,
      gaiaDr2: host.gaiaDr2Id,
      hip: host.hipId,
      hd: host.hdId,
      tic: host.ticId,
      simbadMain: simbadRecord?.mainId ?? null,
      cns5: cnsMatch?.cns5Id ?? null,
      gj: cnsMatch?.gjId ?? null,
    },
    ...(nasaAliasRecord
      ? {
          nasaAliasStatus: nasaAliasRecord.lookupStatus,
          stellarComponents: nasaAliasRecord.stellarComponents,
        }
      : {}),
    ...(gaiaExternalMatch.status !== "none" ? { gaiaExternalMatch } : {}),
    ...(gaiaPositionMatch ? { gaiaPositionMatch } : {}),
    catalogueClassification,
    identityBasis,
    localGaiaStatus: gaiaDr3Id
      ? localGaiaSources.has(gaiaDr3Id)
        ? "present"
        : "external-only"
      : "not-applicable",
    hostNature:
      host.stellarCount === 1
        ? "star"
        : host.stellarCount === 2
          ? "binary"
          : host.stellarCount !== null && host.stellarCount > 2
            ? "multiple"
            : "unknown",
    stellarCount: host.stellarCount,
    hasCircumbinaryPlanet: host.hasCircumbinaryPlanet,
    astrometry: {
      raDegrees: host.raDegrees,
      decDegrees: host.decDegrees,
      distanceParsecs: distance.value,
      distanceBasis: distance.basis,
      parallaxMas:
        host.parallaxMas ??
        cnsMatch?.parallaxMas ??
        simbadRecord?.parallaxMas ??
        localGaiaSource?.parallaxMas ??
        null,
      pmRaMasYr: host.pmRaMasYr ?? cnsMatch?.pmRaMasYr ?? simbadRecord?.pmRaMasYr ?? null,
      pmDecMasYr: host.pmDecMasYr ?? cnsMatch?.pmDecMasYr ?? simbadRecord?.pmDecMasYr ?? null,
    },
    massSolar: host.massSolar,
    discoveryMethods: host.discoveryMethods,
    detectionFlags: host.detectionFlags,
    mappingStatus: distance.value === null ? "sky-position-only" : "three-dimensional",
  };
}

function classifyHostCatalogueRelation(host, enrichment) {
  const { gaiaDr3Id, gaiaExternalMatch, gaiaPositionMatch } = enrichment;
  if (gaiaDr3Id) {
    const basis = host.gaiaDr3Id
      ? "nasa-pscomppars"
      : gaiaIdFromAliases(enrichment.nasaAliasRecord?.aliases ?? [])
        ? "nasa-alias-service"
        : enrichment.cnsMatch?.gaiaDr3Id
          ? "cns5"
          : gaiaIdFromAliases(enrichment.simbadRecord?.aliases ?? [])
            ? "simbad-alias"
            : gaiaExternalMatch.status === "confirmed"
              ? "gaia-external-best-neighbour"
              : "gaia-position-astrometry";
    return {
      category: "gaia-dr3-source",
      subtype: basis,
      confidence: basis === "gaia-position-astrometry" ? "high" : "confirmed",
    };
  }
  if (host.detectionFlags.microlensing) {
    return {
      category: "non-gaia-catalogued-object",
      subtype: "microlensing-lens",
      confidence: "confirmed",
    };
  }
  if (host.detectionFlags.pulsarTiming) {
    return {
      category: "non-gaia-catalogued-object",
      subtype: "pulsar-system",
      confidence: "confirmed",
    };
  }
  if (gaiaExternalMatch.status === "ambiguous") {
    return {
      category: "system-component-or-barycenter",
      subtype: "multiple-gaia-counterparts",
      confidence: "confirmed",
    };
  }
  if (
    gaiaPositionMatch?.status === "ambiguous" &&
    host.stellarCount > 1 &&
    gaiaPositionMatch.candidates.length === 2
  ) {
    return {
      category: "system-component-or-barycenter",
      subtype: "multiple-positional-counterparts",
      confidence: "high",
    };
  }
  if (gaiaPositionMatch?.status === "none") {
    return {
      category: "non-gaia-catalogued-object",
      subtype: host.detectionFlags.imaging ? "optically-faint-host" : "gaia-dr3-no-source",
      confidence: "high",
    };
  }
  const candidateCount = gaiaPositionMatch?.candidates?.length ?? 0;
  return {
    category: "unresolved",
    subtype: candidateCount >= 3 ? "crowded-field" : "ambiguous-counterpart",
    confidence: "unresolved",
  };
}

function findCnsMatch(host, simbadRecord, index) {
  if (host.gaiaDr3Id && index.byGaia.has(host.gaiaDr3Id)) return index.byGaia.get(host.gaiaDr3Id);
  if (host.hipId && index.byHip.has(host.hipId)) return index.byHip.get(host.hipId);
  for (const name of [host.name, simbadRecord?.mainId, ...(simbadRecord?.aliases ?? [])].filter(
    Boolean,
  )) {
    const matches = index.byName.get(normalizeName(name));
    if (matches?.length === 1) return matches[0];
  }
  if (host.distanceParsecs !== null && host.distanceParsecs > 30) return null;
  let nearest = null;
  for (const record of index.records) {
    if (record.raDegrees === null || record.decDegrees === null) continue;
    const position = cnsPositionAtJ2000(record);
    const separationArcsec = angularSeparationArcsec(
      host.raDegrees,
      host.decDegrees,
      position.raDegrees,
      position.decDegrees,
    );
    if (separationArcsec <= 5 && (!nearest || separationArcsec < nearest.separationArcsec)) {
      nearest = { record, separationArcsec };
    }
  }
  return nearest?.record ?? null;
}

function cnsPositionAtJ2000(record) {
  const years = (record.epoch ?? 2000) - 2000;
  const cosDec = Math.max(Math.cos(((record.decDegrees ?? 0) * Math.PI) / 180), 1e-6);
  return {
    raDegrees:
      record.raDegrees === null || record.pmRaMasYr === null
        ? record.raDegrees
        : record.raDegrees - (record.pmRaMasYr * years) / 3_600_000 / cosDec,
    decDegrees:
      record.decDegrees === null || record.pmDecMasYr === null
        ? record.decDegrees
        : record.decDegrees - (record.pmDecMasYr * years) / 3_600_000,
  };
}

function resolveDistance(host, simbadRecord, cnsRecord, localGaiaSource) {
  if (host.distanceParsecs !== null)
    return { value: host.distanceParsecs, basis: "nasa-pscomppars" };
  if (cnsRecord?.parallaxMas > 0)
    return { value: 1_000 / cnsRecord.parallaxMas, basis: "cns5-parallax" };
  if (simbadRecord?.parallaxMas > 0)
    return { value: 1_000 / simbadRecord.parallaxMas, basis: "simbad-parallax" };
  if (localGaiaSource?.parallaxMas > 0)
    return { value: 1_000 / localGaiaSource.parallaxMas, basis: "local-gaia-parallax" };
  return { value: null, basis: "unknown" };
}

async function findLocalGaiaSources(wantedIds) {
  const manifestPath = path.join(PROJECT_ROOT, "public/catalog/gaia-dr3-pack/manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const particlesDirectory = path.join(path.dirname(manifestPath), "particles");
  const names = flattenManifestUrls(manifest.root).map((url) => path.basename(url));
  const found = new Map();
  let scanned = 0;
  for (const name of names) {
    const buffer = await readFile(path.join(particlesDirectory, name));
    scanned += scanGaiaIds(buffer, wantedIds, found);
  }
  if (scanned !== manifest.sourceCount) {
    throw new Error(`Gaia scan read ${scanned} sources; manifest declares ${manifest.sourceCount}`);
  }
  return found;
}

function scanGaiaIds(buffer, wantedIds, found) {
  let offset = 0;
  const token = buffer.readInt32BE(offset);
  offset += 4;
  const version = token < 0 ? buffer.readInt32BE(offset) : 1;
  if (token < 0) offset += 4;
  if (version !== 2 && version !== 3) throw new Error(`Unsupported Gaia binary version ${version}`);
  const count = buffer.readInt32BE(offset);
  offset += 4;
  for (let index = 0; index < count; index += 1) {
    const gaiaX = buffer.readDoubleBE(offset);
    const gaiaY = buffer.readDoubleBE(offset + 8);
    const gaiaZ = buffer.readDoubleBE(offset + 16);
    offset += 36;
    offset += 32;
    const sourceId = buffer.readBigInt64BE(offset).toString();
    offset += 8;
    const nameLength = buffer.readInt32BE(offset);
    offset += 4 + nameLength * 2;
    if (wantedIds.has(sourceId)) {
      const distance = Math.hypot(gaiaZ, gaiaX, gaiaY);
      found.set(sourceId, {
        parallaxMas: distance > 0 ? 1_000 / (distance / 30_856_775.814_913_67) : null,
      });
    }
  }
  return count;
}

function flattenManifestUrls(node) {
  return [...(node.url ? [node.url] : []), ...(node.children?.flatMap(flattenManifestUrls) ?? [])];
}

function buildSummary(hosts) {
  return {
    hosts: hosts.length,
    planets: hosts.reduce((sum, host) => sum + host.planetNames.length, 0),
    identityBasis: countValues(hosts.map((host) => host.identityBasis)),
    gaiaDr3Identifiers: hosts.filter((host) => host.identifiers.gaiaDr3).length,
    localGaiaStatus: countValues(hosts.map((host) => host.localGaiaStatus)),
    mappingStatus: countValues(hosts.map((host) => host.mappingStatus)),
    simbadMatched: hosts.filter((host) => host.identifiers.simbadMain).length,
    cns5Matched: hosts.filter((host) => host.identifiers.cns5).length,
    catalogueClassification: countValues(
      hosts.map((host) => host.catalogueClassification.category),
    ),
    catalogueSubtype: countValues(hosts.map((host) => host.catalogueClassification.subtype)),
  };
}

function buildReport(snapshot) {
  return {
    generatedAt: snapshot.generatedAt,
    sources: snapshot.sources,
    summary: snapshot.summary,
    skyPositionOnlyHosts: snapshot.hosts
      .filter((host) => host.mappingStatus === "sky-position-only")
      .map(compactHost),
    nonGaiaNearbyHosts: snapshot.hosts
      .filter(
        (host) =>
          !host.identifiers.gaiaDr3 &&
          host.astrometry.distanceParsecs !== null &&
          host.astrometry.distanceParsecs <= 25,
      )
      .map(compactHost),
    componentOrBarycenterHosts: snapshot.hosts
      .filter((host) => host.catalogueClassification.category === "system-component-or-barycenter")
      .map(compactHost),
    unresolvedHosts: snapshot.hosts
      .filter((host) => host.catalogueClassification.category === "unresolved")
      .map(compactHost),
  };
}

function compactHost(host) {
  return {
    name: host.name,
    identityBasis: host.identityBasis,
    identifiers: host.identifiers,
    distanceParsecs: host.astrometry.distanceParsecs,
    distanceBasis: host.astrometry.distanceBasis,
    catalogueClassification: host.catalogueClassification,
    gaiaCandidateCount: countGaiaCandidates(host),
  };
}

function renderReport(snapshot) {
  const summary = snapshot.summary;
  const skyOnly = snapshot.hosts.filter((host) => host.mappingStatus === "sky-position-only");
  const nearbyNonGaia = snapshot.hosts.filter(
    (host) =>
      !host.identifiers.gaiaDr3 &&
      host.astrometry.distanceParsecs !== null &&
      host.astrometry.distanceParsecs <= 25,
  );
  const unresolved = snapshot.hosts.filter(
    (host) => host.catalogueClassification.category === "unresolved",
  );
  const componentOrBarycenter = snapshot.hosts.filter(
    (host) => host.catalogueClassification.category === "system-component-or-barycenter",
  );
  const classification = summary.catalogueClassification;
  const subtype = summary.catalogueSubtype;
  return `# Exoplanet host crossmatch

Generated: ${snapshot.generatedAt}

## Result

All **${format(summary.hosts)}** hosts in the current NASA PSCompPars table now have a stable record and a position on the sky. This identity layer lets a system appear in the catalogue even when its host star is absent from the local Gaia LOD pack.

\`\`\`text
All hosts: ${format(summary.hosts)}
├── Exact Gaia DR3 source: ${format(classification["gaia-dr3-source"] ?? 0)}
│   ├── Directly from NASA PSCompPars: ${format(subtype["nasa-pscomppars"] ?? 0)}
│   ├── NASA System Aliases: ${format(subtype["nasa-alias-service"] ?? 0)}
│   ├── CNS5: ${format(subtype.cns5 ?? 0)}
│   ├── SIMBAD alias: ${format(subtype["simbad-alias"] ?? 0)}
│   ├── Gaia external best-neighbour: ${format(subtype["gaia-external-best-neighbour"] ?? 0)}
│   └── Position and parallax/proper motion: ${format(subtype["gaia-position-astrometry"] ?? 0)}
└── Without an exact Gaia DR3 source: ${format(summary.hosts - (classification["gaia-dr3-source"] ?? 0))}
    ├── Exact object of another type or in another catalogue: ${format(classification["non-gaia-catalogued-object"] ?? 0)}
    │   ├── microlensing lens: ${format(subtype["microlensing-lens"] ?? 0)}
    │   ├── pulsar system: ${format(subtype["pulsar-system"] ?? 0)}
    │   ├── Optically faint host: ${format(subtype["optically-faint-host"] ?? 0)}
    │   └── External object without a Gaia DR3 source: ${format(subtype["gaia-dr3-no-source"] ?? 0)}
    ├── System component or barycentre: ${format(classification["system-component-or-barycenter"] ?? 0)}
    └── Unresolved after all checks: ${format(classification.unresolved ?? 0)}
\`\`\`

| Metric | Count |
| --- | ---: |
| Hosts | ${format(summary.hosts)} |
| Planets | ${format(summary.planets)} |
| Direct Gaia DR3 ID | ${format(summary.identityBasis["gaia-dr3"] ?? 0)} |
| Gaia DR3 ID after all enrichment steps | ${format(summary.gaiaDr3Identifiers)} |
| Exact external object without Gaia DR3 | ${format(classification["non-gaia-catalogued-object"] ?? 0)} |
| Component or barycentre without a unique Gaia ID | ${format(classification["system-component-or-barycenter"] ?? 0)} |
| Unresolved cases | ${format(classification.unresolved ?? 0)} |
| Present in the local Gaia pack | ${format(summary.localGaiaStatus.present ?? 0)} |
| Has a Gaia DR3 ID but is absent from the local pack | ${format(summary.localGaiaStatus["external-only"] ?? 0)} |
| Full 3D position | ${format(summary.mappingStatus["three-dimensional"] ?? 0)} |
| Sky position only | ${format(summary.mappingStatus["sky-position-only"] ?? 0)} |

## What a host match establishes

Each system has a canonical NASA host ID, a list of planets, coordinates, known Gaia/HIP/HD/TIC/SIMBAD/CNS5 identifiers, host classification and a separate status for presence in the local Gaia pack. Rendering and assumptions about orbits are handled elsewhere.

## Components and barycentres

${renderClassificationTable(componentOrBarycenter)}

## Unresolved cases

${renderClassificationTable(unresolved)}

## Nearest hosts without Gaia DR3

${renderHostTable(nearbyNonGaia)}

## Hosts with no known distance

${renderHostTable(skyOnly)}

## Sources

- NASA Exoplanet Archive PSCompPars: ${snapshot.sources.nasa.retrievedAt}, SHA-256 \`${snapshot.sources.nasa.sha256}\`.
- SIMBAD TAP (${snapshot.sources.simbad.retrievedAt}) checked ${format(snapshot.sources.simbad.queriedHosts)} hosts without a Gaia DR3 ID.
- NASA System Aliases (${snapshot.sources.nasaAliases.retrievedAt}) checked ${format(snapshot.sources.nasaAliases.queriedHosts)} hosts initially missing a Gaia DR3 match.
- Gaia external best-neighbour tables (${snapshot.sources.gaiaExternalCrossmatches.retrievedAt}) supplied ${format(snapshot.sources.gaiaExternalCrossmatches.records)} crossmatch records.
- Gaia position search (${snapshot.sources.gaiaPositionCandidates.retrievedAt}) checked ${format(snapshot.sources.gaiaPositionCandidates.queriedHosts)} hosts within ${snapshot.sources.gaiaPositionCandidates.radiusArcsec}″ of the original and propagated positions.
- CNS5 supplied ${format(snapshot.sources.cns5?.records ?? 0)} records, SHA-256 \`${snapshot.sources.cns5?.sha256 ?? "—"}\`.
`;
}

function renderClassificationTable(hosts) {
  if (hosts.length === 0) return "_No records._";
  return `| Host | Classification | Gaia candidates | Basis |
| --- | --- | ---: | --- |
${hosts
  .map(
    (host) =>
      `| ${host.name} | ${host.catalogueClassification.subtype} | ${countGaiaCandidates(host)} | ${host.discoveryMethods.join(" · ") || host.identityBasis} |`,
  )
  .join("\n")}`;
}

function countGaiaCandidates(host) {
  if (host.gaiaPositionMatch?.candidates) return host.gaiaPositionMatch.candidates.length;
  return new Set((host.gaiaExternalMatch?.evidence ?? []).map((record) => record.gaiaDr3Id)).size;
}

function renderHostTable(hosts) {
  if (hosts.length === 0) return "_No records._";
  return `| Host | Identity basis | Distance | External IDs |
| --- | --- | ---: | --- |
${hosts
  .map(
    (host) =>
      `| ${host.name} | ${host.identityBasis} | ${host.astrometry.distanceParsecs?.toFixed(3) ?? "—"} pc | ${[
        host.identifiers.hip && `HIP ${host.identifiers.hip}`,
        host.identifiers.hd && `HD ${host.identifiers.hd}`,
        host.identifiers.tic && `TIC ${host.identifiers.tic}`,
        host.identifiers.simbadMain,
        host.identifiers.cns5 && `CNS5 ${host.identifiers.cns5}`,
      ]
        .filter(Boolean)
        .join(" · ")} |`,
  )
  .join("\n")}`;
}

async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, await formatWithPrettier(JSON.stringify(value), { parser: "json" }));
}

async function writeMarkdown(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, await formatWithPrettier(value, { parser: "markdown" }));
}

function parseOptions(args) {
  const values = new Map();
  const flags = new Set();
  for (let index = 0; index < args.length; index += 1) {
    if (
      [
        "--fetch-simbad",
        "--fetch-nasa-aliases",
        "--fetch-gaia-crossmatches",
        "--fetch-gaia-positions",
      ].includes(args[index])
    )
      flags.add(args[index]);
    else {
      values.set(args[index], args[index + 1]);
      index += 1;
    }
  }
  const required = (name) => {
    const value = values.get(name);
    if (!value) throw new Error(`Missing required option ${name}`);
    return path.resolve(PROJECT_ROOT, value);
  };
  const outputBase = values.get("--output-base") ?? "reports/exoplanet-host-map-2026-11-11";
  return {
    nasaInput: required("--nasa-input"),
    cns5Input: values.get("--cns5-input")
      ? path.resolve(PROJECT_ROOT, values.get("--cns5-input"))
      : null,
    simbadCache: path.resolve(
      PROJECT_ROOT,
      values.get("--simbad-cache") ?? ".data-cache/exoplanet-host-map/simbad.json",
    ),
    fetchSimbad: flags.has("--fetch-simbad"),
    nasaAliasesCache: path.resolve(
      PROJECT_ROOT,
      values.get("--nasa-aliases-cache") ?? ".data-cache/exoplanet-host-map/nasa-aliases.json",
    ),
    fetchNasaAliases: flags.has("--fetch-nasa-aliases"),
    gaiaCrossmatchesCache: path.resolve(
      PROJECT_ROOT,
      values.get("--gaia-crossmatches-cache") ??
        ".data-cache/exoplanet-host-map/gaia-external-crossmatches.json",
    ),
    fetchGaiaCrossmatches: flags.has("--fetch-gaia-crossmatches"),
    gaiaPositionsCache: path.resolve(
      PROJECT_ROOT,
      values.get("--gaia-positions-cache") ??
        ".data-cache/exoplanet-host-map/gaia-position-candidates.json",
    ),
    fetchGaiaPositions: flags.has("--fetch-gaia-positions"),
    snapshotDate: values.get("--snapshot-date") ?? new Date().toISOString().slice(0, 10),
    nasaSourceUrl:
      values.get("--nasa-source-url") ?? "https://exoplanetarchive.ipac.caltech.edu/TAP/sync",
    snapshotOutput: path.resolve(
      PROJECT_ROOT,
      values.get("--snapshot-output") ??
        "src/features/stellar/data/exoplanetHostCrosswalk.snapshot.json",
    ),
    reportMarkdown: path.resolve(PROJECT_ROOT, `${outputBase}.md`),
    reportJson: path.resolve(PROJECT_ROOT, `${outputBase}.json`),
  };
}

function parseDelimitedObjects(input, delimiter) {
  const records = parseDelimited(input, delimiter);
  const headers = records.shift() ?? [];
  return records
    .filter((record) => record.some((value) => value !== ""))
    .map((record) =>
      Object.fromEntries(headers.map((header, index) => [header, record[index] ?? ""])),
    );
}

function parseDelimited(input, delimiter) {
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
    } else if (character === delimiter && !quoted) {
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

function angularSeparationArcsec(ra1, dec1, ra2, dec2) {
  if ([ra1, dec1, ra2, dec2].some((value) => value === null)) return Infinity;
  const radians = Math.PI / 180;
  const deltaRa = (ra1 - ra2) * radians;
  const leftDec = dec1 * radians;
  const rightDec = dec2 * radians;
  const cosine =
    Math.sin(leftDec) * Math.sin(rightDec) +
    Math.cos(leftDec) * Math.cos(rightDec) * Math.cos(deltaRa);
  return (Math.acos(Math.min(1, Math.max(-1, cosine))) / radians) * 3600;
}

function normalizeName(value) {
  return text(value)
    .normalize("NFKD")
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/^gl /, "gj ")
    .trim();
}

function numericIdentifier(value) {
  const matches = text(value).match(/\d{1,22}/g) ?? [];
  return matches.sort((left, right) => right.length - left.length)[0] ?? null;
}

function gaiaIdFromAliases(aliases) {
  for (const alias of aliases) {
    const match = alias.match(/^Gaia DR3 (\d{10,22})$/i);
    if (match) return match[1];
  }
  return null;
}

function countValues(values) {
  const result = {};
  for (const value of values) result[value] = (result[value] ?? 0) + 1;
  return result;
}

function chunks(values, size) {
  return Array.from({ length: Math.ceil(values.length / size) }, (_, index) =>
    values.slice(index * size, (index + 1) * size),
  );
}

async function mapWithConcurrency(values, concurrency, callback) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, values.length) }, async () => {
      while (next < values.length) {
        const index = next;
        next += 1;
        await callback(values[index], index);
      }
    }),
  );
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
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
  return value.toLocaleString("en-US");
}
