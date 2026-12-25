import { writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const SNAPSHOT_DATE = "2026-11-09";
const DISCOVERY_URL = "https://ssd.jpl.nasa.gov/sats/discovery.html";
const ELEMENTS_URL = "https://ssd.jpl.nasa.gov/sats/elem/";
const PHYSICAL_URL = "https://ssd.jpl.nasa.gov/sats/phys_par/";
const OUTPUT_PATH = path.resolve(
  process.cwd(),
  "src/features/solar/data/jplPlanetarySatellites.snapshot.json",
);

const PARENT_IDS = new Map([
  ["Earth", "earth"],
  ["Mars", "mars"],
  ["Jupiter", "jupiter"],
  ["Saturn", "saturn"],
  ["Uranus", "uranus"],
  ["Neptune", "neptune"],
  ["Dwarf Planet Pluto", "pluto"],
  ["Pluto", "pluto"],
]);

// The current mean-elements page contains these two truncated/legacy spellings,
// while the discovery table carries the accepted IAU names.
const ELEMENT_NAME_ALIASES = new Map([
  ["Magaclite", "Megaclite"],
  ["Philophrosyn", "Philophrosyne"],
]);

const responseText = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
  return response.text();
};

const decode = (value) =>
  value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&omega;/g, "ω")
    .replace(/&mdash;/g, "—")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

function tableBody(html, id) {
  const match = html.match(
    new RegExp(`<table[^>]+id=["']${id}["'][^>]*>[\\s\\S]*?<tbody>([\\s\\S]*?)<\\/tbody>`, "i"),
  );
  if (!match) throw new Error(`Missing table #${id}`);
  return match[1];
}

function tableBodyByClass(html, className) {
  const match = html.match(
    new RegExp(
      `<table[^>]+class=["'][^"']*${className}[^"']*["'][^>]*>[\\s\\S]*?<tbody>([\\s\\S]*?)<\\/tbody>`,
      "i",
    ),
  );
  if (!match) throw new Error(`Missing table .${className}`);
  return match[1];
}

function rows(body) {
  return [...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((match) => match[1]);
}

function cells(row) {
  return [...row.matchAll(/<td[^>]*>([\s\S]*?)(?=<td\b|<\/tr>|$)/gi)].map((match) =>
    decode(match[1].replace(/<\/td>/gi, "")),
  );
}

const numberOrNull = (value) => {
  if (!value) return null;
  const number = Number(value.replace(/,/g, ""));
  return Number.isFinite(number) ? number : null;
};

const slug = (value) =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function parseDiscovery(html) {
  const result = [];
  let parentId = null;
  for (const row of rows(tableBodyByClass(html, "sat-discovery"))) {
    const group = decode(row).match(/^Satellites of\s+(.+?):\s+(\d+)$/i);
    if (group) {
      parentId = PARENT_IDS.get(group[1]) ?? null;
      continue;
    }
    const values = cells(row);
    if (!parentId || values.length < 6) continue;
    const [iauNumber, iauName, provisionalDesignation, discoveryYear, discoverers, reference] =
      values;
    const name = iauName || provisionalDesignation;
    if (!name) continue;
    result.push({
      parentId,
      name,
      iauName: iauName || null,
      iauNumber: iauNumber || null,
      provisionalDesignation: provisionalDesignation || null,
      discoveryYear: numberOrNull(discoveryYear),
      discoverers,
      discoveryReference: reference,
    });
  }
  return result;
}

function parseElements(html) {
  return rows(tableBody(html, "sat_elem"))
    .map(cells)
    .filter((values) => values.length >= 20)
    .map((values) => ({
      parentId: PARENT_IDS.get(values[1]),
      name: values[2],
      jplCode: values[3],
      ephemeris: values[4],
      frame: values[5].toLowerCase(),
      epoch: values[6],
      semimajorAxisKm: numberOrNull(values[7]),
      eccentricity: numberOrNull(values[8]),
      argumentOfPeriapsisDegrees: numberOrNull(values[9]),
      meanAnomalyDegreesAtEpoch: numberOrNull(values[10]),
      inclinationDegrees: numberOrNull(values[11]),
      ascendingNodeDegrees: numberOrNull(values[12]),
      orbitalPeriodDays: numberOrNull(values[13]),
      framePoleRaDegrees: numberOrNull(values[16]),
      framePoleDecDegrees: numberOrNull(values[17]),
    }))
    .filter((record) => record.parentId && record.name && record.semimajorAxisKm);
}

function parsePhysical(html) {
  return new Map(
    rows(tableBody(html, "sat_phys_par"))
      .map(cells)
      .filter((values) => values.length >= 9)
      .map((values) => [
        values[2],
        {
          physicalRadiusKm: numberOrNull(values[6]),
          physicalRadiusSigmaKm: numberOrNull(values[7]),
        },
      ]),
  );
}

function lookupKey(parentId, value) {
  return `${parentId}:${value.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
}

function buildRecords(discovery, elements, physical) {
  const discoveryByIdentity = new Map();
  for (const item of discovery) {
    for (const identity of [item.name, item.iauName, item.provisionalDesignation].filter(Boolean)) {
      discoveryByIdentity.set(lookupKey(item.parentId, identity), item);
    }
  }

  const latestElements = new Map();
  for (const orbit of elements) {
    const key = lookupKey(orbit.parentId, orbit.jplCode || orbit.name);
    const previous = latestElements.get(key);
    if (!previous || orbit.epoch > previous.epoch) latestElements.set(key, orbit);
  }

  const records = [...latestElements.values()].map((orbit) => {
    const acceptedOrbitName = ELEMENT_NAME_ALIASES.get(orbit.name) ?? orbit.name;
    const found = discoveryByIdentity.get(lookupKey(orbit.parentId, acceptedOrbitName));
    const name = found?.name ?? acceptedOrbitName;
    const designation = found?.provisionalDesignation ?? null;
    const aliases = [...new Set([found?.iauName, designation, orbit.name].filter(Boolean))].filter(
      (value) => value !== name,
    );
    const radius = physical.get(orbit.jplCode);
    return {
      id: slug(name),
      parentId: orbit.parentId,
      name,
      aliases,
      iauName: found?.iauName ?? null,
      iauNumber: found?.iauNumber ?? null,
      provisionalDesignation: designation,
      discoveryYear: found?.discoveryYear ?? null,
      discoverers: found?.discoverers ?? "",
      discoveryReference: found?.discoveryReference ?? "",
      jplCode: orbit.jplCode,
      ephemeris: orbit.ephemeris,
      physicalRadiusKm: radius?.physicalRadiusKm ?? null,
      physicalRadiusSigmaKm: radius?.physicalRadiusSigmaKm ?? null,
      orbit: {
        frame: orbit.frame,
        epoch: orbit.epoch,
        semimajorAxisKm: orbit.semimajorAxisKm,
        eccentricity: orbit.eccentricity ?? 0,
        inclinationDegrees: orbit.inclinationDegrees ?? 0,
        ascendingNodeDegrees: orbit.ascendingNodeDegrees ?? 0,
        argumentOfPeriapsisDegrees: orbit.argumentOfPeriapsisDegrees ?? 0,
        meanAnomalyDegreesAtEpoch: orbit.meanAnomalyDegreesAtEpoch ?? 0,
        orbitalPeriodDays: orbit.orbitalPeriodDays,
        framePoleRaDegrees: orbit.framePoleRaDegrees,
        framePoleDecDegrees: orbit.framePoleDecDegrees,
      },
    };
  });

  const recordKeys = new Set(
    records.flatMap((record) =>
      [record.name, record.iauName, record.provisionalDesignation]
        .filter(Boolean)
        .map((identity) => lookupKey(record.parentId, identity)),
    ),
  );
  for (const item of discovery) {
    const identities = [item.name, item.iauName, item.provisionalDesignation].filter(Boolean);
    if (identities.some((identity) => recordKeys.has(lookupKey(item.parentId, identity)))) continue;
    records.push({
      id: slug(item.name),
      parentId: item.parentId,
      name: item.name,
      aliases: identities.filter((value) => value !== item.name),
      iauName: item.iauName,
      iauNumber: item.iauNumber,
      provisionalDesignation: item.provisionalDesignation,
      discoveryYear: item.discoveryYear,
      discoverers: item.discoverers,
      discoveryReference: item.discoveryReference,
      jplCode: null,
      ephemeris: null,
      physicalRadiusKm: null,
      physicalRadiusSigmaKm: null,
      orbit: null,
    });
  }
  return records.sort(
    (left, right) =>
      [...PARENT_IDS.values()].indexOf(left.parentId) -
        [...PARENT_IDS.values()].indexOf(right.parentId) ||
      (Number(left.jplCode) || Number.MAX_SAFE_INTEGER) -
        (Number(right.jplCode) || Number.MAX_SAFE_INTEGER) ||
      left.name.localeCompare(right.name),
  );
}

const [discoveryHtml, elementsHtml, physicalHtml] = await Promise.all([
  responseText(DISCOVERY_URL),
  responseText(ELEMENTS_URL),
  responseText(PHYSICAL_URL),
]);
const records = buildRecords(
  parseDiscovery(discoveryHtml),
  parseElements(elementsHtml),
  parsePhysical(physicalHtml),
);
const parentCounts = Object.fromEntries(
  [...PARENT_IDS.values()].map((parentId) => [
    parentId,
    records.filter((record) => record.parentId === parentId).length,
  ]),
);
const snapshot = {
  schemaVersion: 1,
  snapshotDate: SNAPSHOT_DATE,
  sources: {
    discovery: DISCOVERY_URL,
    meanElements: ELEMENTS_URL,
    physicalParameters: PHYSICAL_URL,
  },
  caveat:
    "JPL mean elements describe average orbit geometry and are not high-fidelity ephemerides.",
  parentCounts,
  records,
};

await writeFile(OUTPUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
console.log(`Wrote ${records.length} satellite records to ${OUTPUT_PATH}`);
console.log(parentCounts);
