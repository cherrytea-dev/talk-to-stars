import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
  args.set(process.argv[index], process.argv[index + 1]);
}
const directory = args.get("--msc-dir");
if (!directory) throw new Error("Required: --msc-dir; optional: --msc-archive, --wds, --wds-gaia");
const sources = {};
async function source(key, filename, url) {
  const bytes = await readFile(filename);
  sources[key] = { url, sha256: createHash("sha256").update(bytes).digest("hex") };
  return bytes.toString("utf8");
}
const mscUrl = "https://www.ctio.noirlab.edu/~atokovin/stars/newmsc-20260619.tar.gz";
const compText = await source("mscComponents", path.join(directory, "comp.tsv"), mscUrl);
const sysText = await source("mscSubsystems", path.join(directory, "sys.tsv"), mscUrl);
const orbText = await source("mscOrbits", path.join(directory, "orb.tsv"), mscUrl);
await source("mscReadme", path.join(directory, "Readme"), mscUrl);
if (args.has("--msc-archive")) await source("mscArchive", args.get("--msc-archive"), mscUrl);
const identityRegistryText = await source(
  "identityRegistry",
  path.resolve(
    root,
    args.get("--identity-registry") ??
      "src/features/stellar/data/multipleStarIdentity.snapshot.json",
  ),
  "repository:src/features/stellar/data/multipleStarIdentity.snapshot.json",
);
const identityRegistry = JSON.parse(identityRegistryText);
if (identityRegistry.schemaVersion !== 1) throw new Error("Unsupported stellar identity registry");
let gaiaRows = [];
if (args.has("--wds-gaia")) {
  const text = await source(
    "wdsGaia",
    args.get("--wds-gaia"),
    "https://www.astro.gsu.edu/wds/misc/wds_comp_dr3.txt",
  );
  gaiaRows = text.split(/\r?\n/).flatMap((line) => {
    const match = /\*\*([ps])\s+DR3\s+(\d+)\s*$/.exec(line);
    return match
      ? [
          {
            wds: line.slice(0, 10),
            label: line.slice(17, 22).trim() || (match[1] === "p" ? "A" : "B"),
            sourceId: match[2],
          },
        ]
      : [];
  });
}
const gaiaByWds = Map.groupBy(gaiaRows, (r) => r.wds);

const rows = (text) =>
  text
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split("|").map((v) => v.trim()));
const positive = (value) => (Number(value) > 0 ? Number(value) : undefined);
const optional = (value) =>
  value !== "" && Number.isFinite(Number(value)) ? Number(value) : undefined;
const group = (values, key) => Map.groupBy(values, key);
const components = group(rows(compText), (r) => r[0]);
const subsystems = group(rows(sysText), (r) => r[0]);
const orbits = group(rows(orbText), (r) => r[0]);
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: "custom",
});
let existing;
let curatedIds;
let curatedWds;
let validateTopology;
try {
  ({ validateCelestialSystemTopology: validateTopology } = await server.ssrLoadModule(
    "/src/features/celestial/celestialSystemTopology.ts",
  ));
  const stellar = await server.ssrLoadModule("/src/features/stellar/stellarCatalog.ts");
  const figures = await server.ssrLoadModule(
    "/src/features/cosmos/constellationFigureStars.generated.ts",
  );
  const registry = await server.ssrLoadModule(
    "/src/features/celestial/baseCelestialTopologyRegistry.ts",
  );
  const hostCatalog = await server.ssrLoadModule("/src/features/stellar/exoplanetHostCatalog.ts");
  const knownSystems = await server.ssrLoadModule("/src/features/stellar/stellarSystemCatalog.ts");
  curatedWds = new Set(
    hostCatalog.EXOPLANET_HOST_CATALOG.filter((h) =>
      knownSystems.KNOWN_STELLAR_SYSTEMS_BY_ID.has(h.systemId),
    ).flatMap((h) => (h.multipleTopology ? [h.multipleTopology.wds] : [])),
  );
  // Figure identities take precedence over legacy duplicates with the same HIP identifier.
  existing = [...figures.CONSTELLATION_FIGURE_STELLAR_OBJECTS, ...stellar.STELLAR_OBJECTS];
  curatedIds = new Set(
    registry.BASE_CELESTIAL_SYSTEM_TOPOLOGIES.flatMap((t) =>
      t.nodes.flatMap((n) => (n.kind === "body" && n.objectId ? [n.objectId] : [])),
    ),
  );
} finally {
  await server.close();
}
const normalize = (value) => value.replace(/[_\s-]/g, "").toUpperCase();
const identifiers = (star) =>
  [star.id, star.sourceId, star.designation, ...star.aliases].flatMap((value) => {
    const tokens = [...value.matchAll(/(?:HIP|HD)\s*-?\s*\d+/gi)].map((m) => normalize(m[0]));
    if (/^\d{10,22}$/.test(value)) tokens.push(`GAIADR3${value}`);
    return tokens;
  });
const objectsByIdentifier = new Map();
for (const star of existing)
  for (const id of identifiers(star)) {
    const objects = objectsByIdentifier.get(id) ?? [];
    if (!objects.some((s) => s.id === star.id)) objects.push(star);
    objectsByIdentifier.set(id, objects);
  }
const audit = {
  sourceSystems: components.size,
  confirmedMsc: 0,
  admitted: 0,
  catalogued: 0,
  structureOnly: [],
  excluded: [],
  bindings: [],
  wds: { considered: 0, admitted: 0, rejected: [] },
};
const result = [];
const nodeId = (label, aggregates) =>
  label === "*"
    ? "msc-root"
    : `${aggregates.has(label) ? "msc-subsystem" : "msc-component"}-${label}`;
const periodDays = (period, unit) =>
  positive(period)
    ? Number(period) * ({ d: 1, y: 365.25, k: 365250, M: 365250000 }[unit] ?? NaN)
    : undefined;
for (const [wds, comps] of components) {
  const primary = comps.find((r) => Number(r[19]) >= 3 && Number(r[20]) >= 3);
  if (!primary) {
    audit.excluded.push({ wds, reason: "unconfirmed-or-refuted" });
    continue;
  }
  audit.confirmedMsc++;
  const candidates = (subsystems.get(wds) ?? []).filter(
    (r) => !r[4].split(",").some((t) => t.startsWith("X")),
  );
  const reasons = [];
  const roots = candidates.filter((r) => r[3] === "*");
  if (roots.length !== 1) reasons.push("non-unique-hierarchical-root");
  const selected = [];
  const pending = roots.length === 1 ? [roots[0]] : [];
  const visited = new Set();
  let invalid = false;
  while (pending.length) {
    const row = pending.shift();
    if (visited.has(row[3])) {
      invalid = true;
      break;
    }
    visited.add(row[3]);
    selected.push(row);
    for (const label of [row[1], row[2]]) {
      const children = candidates.filter((r) => r[3] === label);
      if (children.length > 1 || label === row[3]) {
        invalid = true;
        break;
      }
      pending.push(...children);
    }
    if (invalid) break;
  }
  if (roots.length !== 1) selected.push(...candidates);
  const aggregates = new Set(selected.map((r) => r[3]).filter((v) => v !== "*" && v !== "t"));
  const leaves = new Set(selected.flatMap((r) => [r[1], r[2]]).filter((v) => !aggregates.has(v)));
  if (!invalid && roots.length === 1) {
    const graph = {
      schemaVersion: 1,
      id: wds,
      name: wds,
      rootNodeId: "*",
      spatialAnchor: { address: { systemId: wds, nodeId: "*" }, basis: "real" },
      completeness: "partial",
      nodes: [
        { id: "*", kind: "barycentre", name: wds, role: "system" },
        ...[...aggregates].map((id) => ({ id, kind: "barycentre", name: id, role: "subsystem" })),
        ...[...leaves].map((id) => ({
          id,
          kind: "body",
          name: id,
          bodyKind: "star",
          objectId: null,
        })),
      ],
      orbits: selected.flatMap((r) =>
        [r[1], r[2]].map((id) => ({
          id: `${id}:${r[3]}`,
          orbiterId: id,
          centreId: r[3],
          binding: "bound",
          basis: "real",
          geometry: { kind: "unknown" },
        })),
      ),
    };
    invalid = validateTopology(graph).length > 0;
  }
  if (invalid || leaves.size !== Number(primary[19])) {
    reasons.push("incomplete-or-ambiguous-hierarchy");
  }
  const parallax = positive(primary[3]);
  if (!parallax) {
    reasons.push("missing-positive-distance");
  }
  const componentRecords = comps.map((r) => ({
    label: r[8],
    hip: positive(r[11]),
    hd: positive(r[12]),
    aliases: r[21]
      .split(",")
      .map((v) => v.trim().replaceAll("_", " "))
      .filter((v) => v && v !== "."),
    spectralType: r[10] || undefined,
    apparentMagnitude: positive(r[15]) ?? positive(r[14]),
    magnitudeBand: positive(r[15]) ? "Gaia G" : positive(r[14]) ? "Johnson V" : undefined,
  }));
  for (const label of leaves)
    if (!componentRecords.some((c) => c.label === label))
      componentRecords.push({ label, aliases: [] });
  for (const component of componentRecords.filter((c) => leaves.has(c.label))) {
    const row = selected.find((r) => r[1] === component.label || r[2] === component.label);
    if (!row) continue;
    const isPrimary = row[1] === component.label;
    component.massSolar = positive(row[isPrimary ? 14 : 16]);
    component.spectralType ||= row[isPrimary ? 11 : 13] || undefined;
    if (component.apparentMagnitude === undefined) {
      component.apparentMagnitude = positive(row[isPrimary ? 10 : 12]);
      if (component.apparentMagnitude !== undefined) component.magnitudeBand = "Johnson V";
    }
  }
  const bindings = [];
  let covered = false;
  for (const c of componentRecords) {
    if (!leaves.has(c.label) && !aggregates.has(c.label)) continue;
    const keys = [
      c.hip ? `HIP${c.hip}` : "",
      c.hd && componentRecords.filter((other) => other.hd === c.hd).length === 1 ? `HD${c.hd}` : "",
    ];
    const matches = [
      ...new Map(
        keys.flatMap((id) => objectsByIdentifier.get(id) ?? []).map((s) => [s.id, s]),
      ).values(),
    ];
    if (matches.some((s) => curatedIds.has(s.id))) covered = true;
    for (const star of matches)
      bindings.push({
        objectId: star.id,
        nodeId: nodeId(c.label, aggregates),
        kind: aggregates.has(c.label) ? "unresolved-subsystem" : "body",
      });
  }
  if (covered || curatedWds.has(wds)) {
    audit.excluded.push({ wds, reason: "covered-by-curated-system" });
    continue;
  }
  const boundObjects = bindings.map((b) => existing.find((s) => s.id === b.objectId));
  const name =
    boundObjects[0]?.name ??
    componentRecords[0].aliases.find(
      (v) => !/^(?:BD|CD|CPD|ADS|HR|TYC|2MASS|WISE|TIC|SAO|GSC|UCAC|Gaia|\*)/i.test(v),
    ) ??
    `WDS ${wds}`;
  const record = {
    id: `wds:system:${wds.toLowerCase()}`,
    wds,
    name,
    source: "msc",
    grade: Number(primary[20]),
    declaredStarCount: Number(primary[19]),
    aliases: [
      ...new Set([
        `WDS ${wds}`,
        ...componentRecords.flatMap((c) => [
          ...c.aliases,
          ...(c.hip ? [`HIP ${c.hip}`] : []),
          ...(c.hd ? [`HD ${c.hd}`] : []),
        ]),
        ...boundObjects.flatMap((s) => [s.name, ...s.aliases]),
      ]),
    ],
    anchor: parallax
      ? {
          raDegrees: Number(primary[1]),
          decDegrees: Number(primary[2]),
          distanceParsecs: 1000 / parallax,
        }
      : undefined,
    anchorLabel: primary[8],
    components: componentRecords,
    bindings,
    subsystems: selected.map((r) => {
      // Prefer the last visual orbit with an angular axis; never mix elements of different solutions.
      const solutions = (orbits.get(wds) ?? []).filter(
        (o) => o[1].replaceAll(".", ",") === `${r[1]},${r[2]}`,
      );
      const elliptical = solutions.filter(
        (o) => positive(o[2]) && optional(o[4]) >= 0 && optional(o[4]) < 1,
      );
      const orbit = elliptical.filter((o) => positive(o[5])).at(-1) ?? elliptical.at(-1);
      const axisArcsec = positive(orbit?.[5]);
      const separationArcsec = positive(r[7])
        ? Number(r[7]) * ({ '"': 1, "'": 60, m: 0.001 }[r[8]] ?? NaN)
        : undefined;
      const epoch = positive(orbit?.[3]);
      const hasVisualOrientation = axisArcsec !== undefined && positive(orbit?.[8]) !== undefined;
      return {
        unsupportedOrbit: solutions.length > 0 && elliptical.length === 0 ? true : undefined,
        parent: r[3],
        primary: r[1],
        secondary: r[2],
        primaryMassSolar: positive(r[14]),
        secondaryMassSolar: positive(r[16]),
        periodDays: periodDays(orbit?.[2] ?? r[5], orbit?.[13] ?? r[6]),
        relativeAxisAu:
          (axisArcsec ?? separationArcsec) && parallax
            ? ((axisArcsec ?? separationArcsec) * 1000) / parallax
            : undefined,
        axisBasis: axisArcsec ? "real" : "modelled",
        eccentricity: orbit ? optional(orbit[4]) : undefined,
        inclinationDegrees: hasVisualOrientation ? Number(orbit[8]) : undefined,
        ascendingNodeDegrees: hasVisualOrientation ? Number(orbit[6]) : undefined,
        argumentPeriapsisDegrees: hasVisualOrientation ? Number(orbit[7]) : undefined,
        epochJulianDate: epoch
          ? epoch > 10000
            ? 2400000 + epoch
            : 2451545 + (epoch - 2000) * 365.25
          : undefined,
        positionAngleDegrees: positive(r[9]),
        orbitReference: orbit?.[14],
      };
    }),
  };
  if (record.subsystems.some((r) => r.unsupportedOrbit)) {
    reasons.push("no-valid-elliptic-orbit");
  }
  if (
    record.subsystems.some(
      (r) =>
        r.relativeAxisAu === undefined &&
        !(r.periodDays && r.primaryMassSolar && r.secondaryMassSolar),
    )
  ) {
    reasons.push("insufficient-spatial-geometry");
  }
  record.capabilities = {
    spatialNavigation: reasons.length === 0,
    topology:
      invalid || roots.length !== 1
        ? "unresolved"
        : leaves.size === Number(primary[19])
          ? "complete"
          : "partial",
    reasons,
  };
  if (record.capabilities.topology === "unresolved") record.bindings = [];
  result.push(record);
  audit.bindings.push(...record.bindings.map((b) => ({ systemId: record.id, ...b })));
}

// WDS is a pair catalogue, not proof of physical binding. Only explicit Z (physical
// parallax) pairs are admitted here; multi-pair hierarchies must come from MSC.
if (args.has("--wds") && args.has("--wds-gaia")) {
  const wdsText = await source(
    "wds",
    args.get("--wds"),
    "https://www.astro.gsu.edu/wds/Webtextfiles/wdsweb_summ.txt",
  );
  const gaiaText = await source(
    "wdsGaia",
    args.get("--wds-gaia"),
    "https://www.astro.gsu.edu/wds/misc/wds_comp_dr3.txt",
  );
  const gaiaRows = gaiaText.split(/\r?\n/).flatMap((line) => {
    const match = /\*\*([ps])\s+DR3\s+(\d+)\s*$/.exec(line);
    return match
      ? [
          {
            wds: line.slice(0, 10),
            label: line.slice(17, 22).trim() || (match[1] === "p" ? "A" : "B"),
            gaiaDr3: match[2],
          },
        ]
      : [];
  });
  const byWds = group(gaiaRows, (r) => r.wds);
  const targetCodes = new Set(
    gaiaRows.filter((r) => objectsByIdentifier.has(`GAIADR3${r.gaiaDr3}`)).map((r) => r.wds),
  );
  const summaries = group(
    wdsText.split(/\r?\n/).filter((line) => targetCodes.has(line.slice(0, 10))),
    (line) => line.slice(0, 10),
  );
  for (const [wds, lines] of summaries) {
    if (components.has(wds)) continue;
    audit.wds.considered++;
    const physical = lines.filter(
      (l) => /Z/.test(l.slice(107, 112)) && !/[SUYX]/.test(l.slice(107, 112)),
    );
    const labels = [...new Set(physical.map((l) => l.slice(17, 22).trim() || "AB"))];
    if (labels.length !== 1 || !/^[A-Z][A-Z]$/.test(labels[0])) {
      audit.wds.rejected.push({ wds, reason: "no-unique-confirmed-physical-pair" });
      continue;
    }
    const [first, second] = [...labels[0]];
    const members = [first, second].map((label) => [
      ...new Set((byWds.get(wds) ?? []).filter((r) => r.label === label).map((r) => r.gaiaDr3)),
    ]);
    if (members.some((m) => m.length !== 1) || members[0][0] === members[1][0]) {
      audit.wds.rejected.push({ wds, reason: "ambiguous-component-identity" });
      continue;
    }
    const matched = members.map(([id]) => objectsByIdentifier.get(`GAIADR3${id}`)?.[0]);
    if (matched.some((s) => s && curatedIds.has(s.id))) {
      audit.wds.rejected.push({ wds, reason: "covered-by-curated-system" });
      continue;
    }
    const anchor = matched[0] ?? matched[1];
    const distance =
      anchor.distanceParsecs ?? (anchor.parallaxMas > 0 ? 1000 / anchor.parallaxMas : undefined);
    const line = physical.at(-1);
    const separation = positive(line.slice(52, 57));
    if (!distance || !separation) {
      audit.wds.rejected.push({ wds, reason: "missing-distance-or-separation" });
      continue;
    }
    const bindings = matched.flatMap((s, i) =>
      s ? [{ objectId: s.id, nodeId: `msc-component-${[first, second][i]}`, kind: "body" }] : [],
    );
    const record = {
      id: `wds:system:${wds.toLowerCase()}:${labels[0].toLowerCase()}`,
      wds,
      name: `${anchor.name} system`,
      source: "wds",
      declaredStarCount: 2,
      aliases: [
        `WDS ${wds}`,
        ...matched.flatMap((s) => (s ? [s.name, ...s.aliases] : [])),
        ...members.map(([id]) => `Gaia DR3 ${id}`),
      ],
      anchor: {
        raDegrees: anchor.raDegrees,
        decDegrees: anchor.decDegrees,
        distanceParsecs: distance,
      },
      anchorLabel: matched[0] ? first : second,
      components: [first, second].map((label, i) => ({
        label,
        gaiaDr3: members[i][0],
        aliases: [`Gaia DR3 ${members[i][0]}`],
      })),
      bindings,
      subsystems: [
        {
          parent: "*",
          primary: first,
          secondary: second,
          relativeAxisAu: separation * distance,
          axisBasis: "modelled",
          positionAngleDegrees: optional(line.slice(42, 45)),
        },
      ],
    };
    result.push(record);
    audit.wds.admitted++;
    audit.bindings.push(...bindings.map((b) => ({ systemId: record.id, ...b })));
  }
}
// ORB6 supplies relative visual orbits. Restrict the first binary enrichment to
// existing identities and grades 1–3; astrometric photocentre orbits are excluded.
if (args.has("--orb6") && args.has("--wds-gaia")) {
  const text = await source(
    "orb6",
    args.get("--orb6"),
    "https://www.astro.gsu.edu/wds/orb6/orb6orbits.txt",
  );
  const crossText = await readFile(args.get("--wds-gaia"), "utf8");
  const cross = group(
    crossText.split(/\r?\n/).flatMap((line) => {
      const m = /\*\*([ps])\s+DR3\s+(\d+)\s*$/.exec(line);
      return m
        ? [
            {
              wds: line.slice(0, 10),
              label: line.slice(17, 22).trim() || (m[1] === "p" ? "A" : "B"),
              gaia: m[2],
            },
          ]
        : [];
    }),
    (r) => r.wds,
  );
  const occupied = new Set(
    result.filter((r) => r.capabilities?.spatialNavigation !== false).map((r) => r.wds),
  );
  const candidates = group(
    text
      .split(/\r?\n/)
      .filter((l) => /^\d{6}/.test(l) && Number(l[233]) >= 1 && Number(l[233]) <= 3),
    (l) => l.slice(19, 29),
  );
  audit.orb6 = { considered: 0, admitted: 0, rejected: [] };
  for (const [wds, lines] of candidates) {
    if (occupied.has(wds)) continue;
    const byPair = group(lines, (l) => l.slice(37, 44).trim() || "AB");
    if (byPair.size !== 1) continue;
    const [pair, solutions] = [...byPair][0];
    if (!/^[A-Z][A-Z]$/.test(pair)) continue;
    const line = solutions.sort(
      (a, b) =>
        Number(a[233]) - Number(b[233]) || Number(b.slice(228, 232)) - Number(a.slice(228, 232)),
    )[0];
    const labels = [...pair];
    const gaiaIds = labels.map((label) => [
      ...new Set((cross.get(wds) ?? []).filter((r) => r.label === label).map((r) => r.gaia)),
    ]);
    const resolved = gaiaIds.map((ids) =>
      ids.length === 1 ? objectsByIdentifier.get(`GAIADR3${ids[0]}`)?.[0] : undefined,
    );
    const hip = positive(line.slice(58, 64));
    const hd = positive(line.slice(51, 57));
    const unresolved =
      (hip ? objectsByIdentifier.get(`HIP${hip}`)?.[0] : undefined) ??
      (hd ? objectsByIdentifier.get(`HD${hd}`)?.[0] : undefined);
    const anchor = unresolved ?? resolved.find(Boolean);
    if (!anchor) continue;
    audit.orb6.considered++;
    if ([unresolved, ...resolved].some((s) => s && curatedIds.has(s.id))) {
      audit.orb6.rejected.push({ wds, reason: "covered-by-curated-system" });
      continue;
    }
    const distance =
      anchor.distanceParsecs ?? (anchor.parallaxMas > 0 ? 1000 / anchor.parallaxMas : undefined);
    const period = positive(line.slice(80, 92));
    const periodScale = { m: 1 / 1440, h: 1 / 24, d: 1, y: 365.25, c: 36525 }[line[92]];
    const axis = positive(line.slice(105, 114));
    const axisScale = { a: 1, m: 0.001, M: 60, u: 0.000001 }[line[114]];
    const eccentricity = optional(line.slice(187, 195).trim());
    const epoch = positive(line.slice(162, 174));
    const epochUnit = line[174];
    const epochJD =
      epochUnit === "d"
        ? 2400000 + epoch
        : epochUnit === "m"
          ? 2400000.5 + epoch
          : epochUnit === "y" || epochUnit === " "
            ? 2415020.31352 + (epoch - 1900) * 365.242198781
            : undefined;
    const inclination = optional(line.slice(125, 133).trim());
    const node = optional(line.slice(143, 151).trim());
    const periapsis = optional(line.slice(205, 213).trim());
    if (
      !distance ||
      !period ||
      !periodScale ||
      !axis ||
      !axisScale ||
      eccentricity === undefined ||
      eccentricity >= 1 ||
      !epochJD ||
      inclination === undefined ||
      node === undefined ||
      periapsis === undefined
    ) {
      audit.orb6.rejected.push({ wds, reason: "incomplete-visual-orbit" });
      continue;
    }
    const bindings = resolved.flatMap((s, i) =>
      s ? [{ objectId: s.id, nodeId: `msc-component-${labels[i]}`, kind: "body" }] : [],
    );
    if (unresolved && !resolved.some((s) => s?.id === unresolved.id))
      bindings.push({ objectId: unresolved.id, nodeId: "msc-root", kind: "unresolved-subsystem" });
    const record = {
      id: `wds:system:${wds.toLowerCase()}:${pair.toLowerCase()}`,
      wds,
      name: `${unresolved?.name ?? anchor.name} system`,
      source: "orb6",
      declaredStarCount: 2,
      aliases: [
        `WDS ${wds}`,
        ...[unresolved, ...resolved].flatMap((s) => (s ? [s.name, ...s.aliases] : [])),
      ],
      anchor: {
        raDegrees: anchor.raDegrees,
        decDegrees: anchor.decDegrees,
        distanceParsecs: distance,
      },
      anchorLabel: unresolved ? "*" : labels[resolved.findIndex(Boolean)],
      bindings,
      components: labels.map((label, i) => ({
        label,
        aliases: [],
        gaiaDr3: gaiaIds[i].length === 1 ? gaiaIds[i][0] : undefined,
        apparentMagnitude: !line[i === 0 ? 71 : 78]?.trim()
          ? optional(line.slice(i === 0 ? 66 : 73, i === 0 ? 71 : 78).trim())
          : undefined,
        magnitudeBand: "Johnson V",
      })),
      subsystems: [
        {
          parent: "*",
          primary: labels[0],
          secondary: labels[1],
          periodDays: period * periodScale,
          relativeAxisAu: axis * axisScale * distance,
          axisBasis: "real",
          eccentricity,
          inclinationDegrees: inclination,
          ascendingNodeDegrees: node,
          argumentPeriapsisDegrees: periapsis,
          epochJulianDate: epochJD,
          orbitReference: line.slice(237, 245).trim(),
        },
      ],
    };
    result.push(record);
    audit.orb6.admitted++;
    audit.bindings.push(...bindings.map((b) => ({ systemId: record.id, ...b })));
  }
}
// A source cannot silently become a component of two different systems.
const owners = group(
  result.flatMap((r) => r.bindings.map((b) => ({ id: r.id, ...b }))),
  (b) => b.objectId,
);
const conflictingSystems = new Set();
for (const assignments of owners.values()) {
  const unique = [...new Map(assignments.map((b) => [`${b.id}#${b.nodeId}`, b])).values()];
  if (unique.length < 2) continue;
  const spatial = unique.filter(
    (b) => result.find((r) => r.id === b.id).capabilities?.spatialNavigation !== false,
  );
  const rejected = spatial.length === 1 ? unique.filter((b) => b.id !== spatial[0].id) : unique;
  for (const b of rejected) conflictingSystems.add(b.id);
}
const accepted = result.map((record) => {
  const capabilities = record.capabilities ?? {
    spatialNavigation: true,
    topology: "complete",
    reasons: [],
  };
  if (conflictingSystems.has(record.id)) {
    capabilities.spatialNavigation = false;
    capabilities.reasons = [...capabilities.reasons, "conflicting-existing-object-membership"];
    record.bindings = [];
  }
  const aggregates = new Set(
    record.subsystems.map((r) => r.parent).filter((label) => label !== "*" && label !== "t"),
  );
  for (const component of record.components) {
    component.objectId =
      identityRegistry.objectIds[`${record.id}#${component.label}`] ??
      record.bindings.find(
        (b) => b.nodeId === nodeId(component.label, aggregates) && b.kind === "body",
      )?.objectId ??
      (component.gaiaDr3
        ? `gaia-catalog-${component.gaiaDr3}`
        : `msc:${record.wds}:${component.label}`);
  }
  return { ...record, capabilities };
});
const identityCandidates = accepted.flatMap((record) => {
  if (
    record.capabilities.topology === "unresolved" ||
    record.capabilities.reasons.includes("conflicting-existing-object-membership")
  )
    return [];
  const aggregates = new Set(
    record.subsystems.map((r) => r.parent).filter((p) => p !== "*" && p !== "t"),
  );
  const leaves = new Set(
    record.subsystems.flatMap((r) => [r.primary, r.secondary]).filter((p) => !aggregates.has(p)),
  );
  return (gaiaByWds.get(record.wds) ?? [])
    .filter((r) => leaves.has(r.label) || aggregates.has(r.label))
    .map((r) => ({
      sourceId: r.sourceId,
      systemId: record.id,
      nodeId: nodeId(r.label, aggregates),
      kind: aggregates.has(r.label) ? "unresolved-subsystem" : "body",
      evidence: "wds-gaia-dr3",
    }));
});
const sourceIdentities = [];
const ambiguousSourceIdentities = [];
for (const [sourceId, candidates] of group(identityCandidates, (r) => r.sourceId)) {
  const unique = [...new Map(candidates.map((r) => [`${r.systemId}#${r.nodeId}`, r])).values()];
  if (unique.length === 1) sourceIdentities.push(unique[0]);
  else ambiguousSourceIdentities.push({ sourceId, candidates: unique });
}
sourceIdentities.sort((a, b) => a.sourceId.localeCompare(b.sourceId));
ambiguousSourceIdentities.sort((a, b) => a.sourceId.localeCompare(b.sourceId));
audit.catalogued = accepted.length;
audit.admitted = accepted.filter((r) => r.capabilities.spatialNavigation).length;
audit.structureOnly = accepted
  .filter((r) => !r.capabilities.spatialNavigation)
  .map((r) => ({ wds: r.wds, systemId: r.id, reasons: r.capabilities.reasons }));
audit.bindings = accepted.flatMap((r) => r.bindings.map((b) => ({ systemId: r.id, ...b })));
audit.sourceIdentities = {
  matched: sourceIdentities.length,
  ambiguous: ambiguousSourceIdentities.length,
};
const output = path.resolve(
  root,
  args.get("--output") ?? "src/features/stellar/data/multipleStarCatalog.snapshot.json",
);
await emit(
  output,
  `${JSON.stringify({ schemaVersion: 2, sources, systems: accepted.sort((a, b) => a.id.localeCompare(b.id)), sourceIdentities, ambiguousSourceIdentities })}\n`,
);
await emit(
  path.join(root, "reports/multiple-star-import-audit.json"),
  `${JSON.stringify({ sources, ...audit }, null, 2)}\n`,
);
console.log(
  `Catalogued ${accepted.length} systems (${audit.admitted} spatial); ${audit.bindings.length} existing-object bindings; WDS ${audit.wds.admitted}/${audit.wds.considered}.`,
);

async function emit(filename, text) {
  if (args.has("--check")) {
    if ((await readFile(filename, "utf8")) !== text)
      throw new Error(`Catalogue differs: ${filename}`);
  } else await writeFile(filename, text);
}
