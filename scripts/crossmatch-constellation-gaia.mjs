import fs from "node:fs";

const [figuresPath, outputPath] = process.argv.slice(2);
if (!figuresPath || !outputPath) {
  throw new Error(
    "Usage: node scripts/crossmatch-constellation-gaia.mjs <constellation-figures.ts> <output.json>",
  );
}

const hips = [
  ...new Set(
    [...fs.readFileSync(figuresPath, "utf8").matchAll(/hip: (\d+)/g)].map((match) => match[1]),
  ),
];
const rows = [];
for (let index = 0; index < hips.length; index += 100) {
  const batch = hips.slice(index, index + 100);
  rows.push(
    ...(await tapQuery(`SELECT h.original_ext_source_id, h.source_id, h.angular_distance,
  h.number_of_neighbours, h.xm_flag, g.ra, g.dec, g.parallax, g.parallax_error,
  g.phot_g_mean_mag, g.bp_rp, g.teff_gspphot, g.ruwe, g.duplicated_source,
  g.astrometric_params_solved, d.r_med_geo, d.r_lo_geo, d.r_hi_geo,
  d.r_med_photogeo, d.r_lo_photogeo, d.r_hi_photogeo
FROM gaiadr3.hipparcos2_best_neighbour AS h
JOIN gaiadr3.gaia_source AS g ON h.source_id = g.source_id
LEFT OUTER JOIN external.gaiaedr3_distance AS d ON h.source_id = d.source_id
WHERE h.original_ext_source_id IN (${batch.join(",")})`)),
  );
  process.stderr.write(`Gaia DR3 ${Math.min(index + batch.length, hips.length)}/${hips.length}\n`);
}

const records = rows
  .map((row) => ({
    hip: Number(row.original_ext_source_id),
    sourceId: String(row.source_id),
    angularDistanceArcsec: numberOrNull(row.angular_distance),
    numberOfNeighbours: numberOrNull(row.number_of_neighbours),
    crossmatchFlag: numberOrNull(row.xm_flag),
    ra: numberOrNull(row.ra),
    dec: numberOrNull(row.dec),
    parallax: numberOrNull(row.parallax),
    parallax_error: numberOrNull(row.parallax_error),
    phot_g_mean_mag: numberOrNull(row.phot_g_mean_mag),
    bp_rp: numberOrNull(row.bp_rp),
    teff_gspphot: numberOrNull(row.teff_gspphot),
    ruwe: numberOrNull(row.ruwe),
    duplicatedSource: booleanOrNull(row.duplicated_source),
    astrometricParamsSolved: numberOrNull(row.astrometric_params_solved),
    distanceGeometricParsecs: numberOrNull(row.r_med_geo),
    distanceGeometricLowParsecs: numberOrNull(row.r_lo_geo),
    distanceGeometricHighParsecs: numberOrNull(row.r_hi_geo),
    distancePhotogeometricParsecs: numberOrNull(row.r_med_photogeo),
    distancePhotogeometricLowParsecs: numberOrNull(row.r_lo_photogeo),
    distancePhotogeometricHighParsecs: numberOrNull(row.r_hi_photogeo),
  }))
  .sort((left, right) => left.hip - right.hip);

fs.writeFileSync(outputPath, `${JSON.stringify(records, null, 2)}\n`);
process.stderr.write(`Official Gaia DR3 matches ${records.length}/${hips.length}.\n`);

async function tapQuery(query) {
  const body = new URLSearchParams({
    REQUEST: "doQuery",
    LANG: "ADQL",
    FORMAT: "json",
    QUERY: query,
  });
  const endpoints = [
    "https://gea.esac.esa.int/tap-server/tap/sync",
    "https://gaia.ari.uni-heidelberg.de/tap/sync",
  ];
  let lastError;
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        body,
        signal: AbortSignal.timeout(90_000),
      });
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      const payload = await response.json();
      if (Array.isArray(payload)) return payload;
      const columns = payload.metadata?.map((column) => column.name) ?? [];
      return (payload.data ?? []).map((values) =>
        Object.fromEntries(columns.map((column, index) => [column, values[index]])),
      );
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function numberOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function booleanOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  return value === true || value === "true" || value === "1" || value === 1;
}
