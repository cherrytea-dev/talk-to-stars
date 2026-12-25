import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MSC_SOURCE_URL = "https://www.ctio.noirlab.edu/~atokovin/stars/newmsc-20260619.tar.gz";
const MSC_RELEASE_DATE = "2026-06-19";
const WDS_SOURCE_URL = "https://www.astro.gsu.edu/wds/Webtextfiles/wdsweb_summ.txt";
const WDS_GAIA_SOURCE_URL = "https://www.astro.gsu.edu/wds/misc/wds_comp_dr3.txt";
const POSITION_MATCH_ARCSECONDS = 5;

const options = parseOptions(process.argv.slice(2));
const mscDirectory = requiredOption(options, "--msc-dir");
const outputPath = path.resolve(
  PROJECT_ROOT,
  options.get("--output") ?? "src/features/stellar/data/exoplanetMultipleTopology.snapshot.json",
);
const hostSnapshotPath = path.resolve(
  PROJECT_ROOT,
  options.get("--hosts") ?? "src/features/stellar/data/exoplanetHostCrosswalk.snapshot.json",
);
const archivePath = options.get("--msc-archive");
const wdsPath = requiredOption(options, "--wds");
const wdsGaiaPath = requiredOption(options, "--wds-gaia");

const [hostSnapshot, compText, systemText, orbitText, readmeText, wdsText, wdsGaiaText] =
  await Promise.all([
    readJson(hostSnapshotPath),
    readFile(path.join(mscDirectory, "comp.tsv"), "utf8"),
    readFile(path.join(mscDirectory, "sys.tsv"), "utf8"),
    readFile(path.join(mscDirectory, "orb.tsv"), "utf8"),
    readFile(path.join(mscDirectory, "Readme"), "utf8"),
    readFile(wdsPath, "utf8"),
    readFile(wdsGaiaPath, "utf8"),
  ]);

const components = parseLines(compText, parseComponent);
const subsystemRows = parseLines(systemText, parseSubsystem);
const orbitRows = parseLines(orbitText, parseOrbit);
const systems = buildMscSystems(components, subsystemRows, orbitRows);
const gaiaHostCounts = new Map();
for (const host of hostSnapshot.hosts) {
  const gaiaId = host.identifiers.gaiaDr3;
  if (gaiaId) gaiaHostCounts.set(gaiaId, (gaiaHostCounts.get(gaiaId) ?? 0) + 1);
}
const multipleHosts = hostSnapshot.hosts.filter((host) => host.stellarCount > 1);
const matches = [];
const unmatched = [];
const ambiguous = [];

for (const host of multipleHosts) {
  const result = matchHost(host, systems);
  if (result.status === "matched") {
    const compiled = compileHierarchy(host, result.match.system, result.match.component);
    if (compiled.status === "compiled") {
      matches.push({
        hostId: host.id,
        hostName: host.name,
        nasaStellarCount: host.stellarCount,
        circumbinary: host.hasCircumbinaryPlanet,
        topologySource: "msc",
        wds: result.match.system.wds,
        catalogSystemKey: result.match.system.wds,
        grade: result.match.system.grade,
        catalogStellarCount: result.match.system.stellarCount,
        matchBasis: result.match.basis,
        separationArcseconds: result.match.separationArcseconds,
        matchedComponent: result.match.component.label,
        ...compiled.value,
      });
    } else {
      ambiguous.push({
        hostId: host.id,
        hostName: host.name,
        reason: compiled.reason,
        candidates: [result.match.system.wds],
      });
    }
  } else if (result.status === "ambiguous") {
    ambiguous.push({
      hostId: host.id,
      hostName: host.name,
      reason: result.reason,
      candidates: result.candidates,
    });
  } else {
    unmatched.push({ hostId: host.id, hostName: host.name, reason: result.reason });
  }
}

const wdsMatches = matchUnresolvedHostsWithWds(
  multipleHosts.filter((host) => !matches.some((match) => match.hostId === host.id)),
  wdsText,
  wdsGaiaText,
);
for (const match of wdsMatches.matches) matches.push(match);
const wdsMatchedHostIds = new Set(wdsMatches.matches.map(({ hostId }) => hostId));
for (let index = unmatched.length - 1; index >= 0; index -= 1) {
  if (wdsMatchedHostIds.has(unmatched[index].hostId)) unmatched.splice(index, 1);
}
for (const issue of wdsMatches.ambiguous) {
  const unmatchedIndex = unmatched.findIndex(({ hostId }) => hostId === issue.hostId);
  if (unmatchedIndex >= 0) unmatched.splice(unmatchedIndex, 1);
  ambiguous.push(issue);
}

matches.sort((left, right) => left.hostId.localeCompare(right.hostId));
unmatched.sort((left, right) => left.hostId.localeCompare(right.hostId));
ambiguous.sort((left, right) => left.hostId.localeCompare(right.hostId));

const matchBasis = countBy(matches, ({ matchBasis: basis }) => basis);
const orbitCentres = countBy(matches, ({ resolvedPlanetCentre }) => resolvedPlanetCentre.kind);
const payload = {
  schemaVersion: 2,
  generatedAt: new Date().toISOString(),
  sources: {
    hosts: {
      sourceRevision: `sha256:${hostSnapshot.sources.nasa.sha256}`,
      generatedAt: hostSnapshot.generatedAt,
    },
    msc: {
      catalog: "Multiple Star Catalog",
      releaseDate: MSC_RELEASE_DATE,
      sourceUrl: MSC_SOURCE_URL,
      archiveSha256: archivePath ? sha256(await readFile(path.resolve(archivePath))) : null,
      readmeSha256: sha256(readmeText),
      confirmedSystems: systems.length,
    },
    wds: {
      catalog: "Washington Double Star Catalog",
      sourceUrl: WDS_SOURCE_URL,
      gaiaCrossReferenceUrl: WDS_GAIA_SOURCE_URL,
      catalogSha256: sha256(wdsText),
      gaiaCrossReferenceSha256: sha256(wdsGaiaText),
    },
  },
  summary: {
    multipleHosts: multipleHosts.length,
    matched: matches.length,
    unmatched: unmatched.length,
    ambiguous: ambiguous.length,
    matchBasis,
    orbitCentres,
    topologySource: countBy(matches, ({ topologySource }) => topologySource),
  },
  systems: matches,
  unmatched,
  ambiguous,
};

await writeFile(outputPath, `${JSON.stringify(payload, null, 2)}\n`);
console.log(`Wrote ${path.relative(PROJECT_ROOT, outputPath)}`);
console.log(
  `Matched ${matches.length}/${multipleHosts.length} multiple hosts; ` +
    `${unmatched.length} unmatched, ${ambiguous.length} ambiguous.`,
);
console.log(`Match basis: ${JSON.stringify(matchBasis)}`);
console.log(`Resolved centres: ${JSON.stringify(orbitCentres)}`);

function buildMscSystems(componentRows, systemRows, orbitalRows) {
  const componentsByWds = groupBy(componentRows, ({ wds }) => wds);
  const subsystemsByWds = groupBy(systemRows, ({ wds }) => wds);
  const orbitsByWds = groupBy(orbitalRows, ({ wds }) => wds);
  const result = [];
  for (const [wds, systemComponents] of componentsByWds) {
    const primary = systemComponents.find(
      ({ stellarCount, grade }) => stellarCount >= 3 && grade >= 3,
    );
    if (!primary) continue;
    result.push({
      wds,
      grade: primary.grade,
      stellarCount: primary.stellarCount,
      parallaxMas: primary.parallaxMas > 0 ? primary.parallaxMas : null,
      identifiers: new Set(systemComponents.flatMap(({ identifiers }) => identifiers)),
      components: systemComponents,
      subsystems: subsystemsByWds.get(wds) ?? [],
      orbits: orbitsByWds.get(wds) ?? [],
    });
  }
  return result;
}

function matchUnresolvedHostsWithWds(hosts, wdsText, wdsGaiaText) {
  const hostsByGaiaId = new Map(
    hosts.flatMap((host) => (host.identifiers.gaiaDr3 ? [[host.identifiers.gaiaDr3, host]] : [])),
  );
  const lines = wdsGaiaText.split(/\r?\n/).filter(Boolean);
  const parsedGaiaRows = lines.map(parseWdsGaiaRow);
  const targetWdsCodes = new Set(
    parsedGaiaRows
      .filter((row) => row.gaiaDr3 && hostsByGaiaId.has(row.gaiaDr3))
      .map(({ wds }) => wds),
  );
  const gaiaRowsByWds = groupBy(
    parsedGaiaRows.filter(({ wds }) => targetWdsCodes.has(wds)),
    ({ wds }) => wds,
  );
  const summariesByWds = new Map();
  for (const line of wdsText.split(/\r?\n/).filter(Boolean)) {
    const row = parseWdsSummaryRow(line);
    if (!targetWdsCodes.has(row.wds)) continue;
    summariesByWds.set(row.wds, [...(summariesByWds.get(row.wds) ?? []), row]);
  }

  const matches = [];
  const ambiguous = [];
  for (const [gaiaDr3, host] of hostsByGaiaId) {
    const targetRows = [...gaiaRowsByWds.values()].flat().filter((row) => row.gaiaDr3 === gaiaDr3);
    const candidates = [];
    for (const target of targetRows) {
      for (const summary of summariesByWds.get(target.wds) ?? []) {
        const components = parseWdsComponents(summary.components);
        if (!components.includes(target.component)) continue;
        if (hasNonPhysicalWdsFlag(summary?.notes ?? target.notes)) continue;
        const companionComponent = components.find((component) => component !== target.component);
        if (!companionComponent) continue;
        const companionRows = (gaiaRowsByWds.get(target.wds) ?? []).filter(
          (row) => row.component === companionComponent,
        );
        const companion = companionRows.find(({ gaiaDr3: candidateId }) => candidateId !== null) ??
          companionRows[0] ?? {
            ...target,
            component: companionComponent,
            gaiaDr3: null,
          };
        candidates.push({
          target,
          companion,
          summary,
          score:
            (hasPhysicalWdsFlag(summary.notes) ? 10_000 : 0) +
            (summary.notes.includes("O") || summary.notes.includes("C") ? 1_000 : 0) -
            (summary.separationArcseconds ?? Number.POSITIVE_INFINITY),
        });
      }
    }
    const uniqueCandidates = uniqueWdsCandidates(candidates).sort(
      (left, right) => right.score - left.score,
    );
    if (uniqueCandidates.length === 0) continue;
    const best = uniqueCandidates[0];
    const competing = uniqueCandidates.filter(
      (candidate, index) => index > 0 && candidate.score === best.score,
    );
    if (competing.length > 0) {
      ambiguous.push({
        hostId: host.id,
        hostName: host.name,
        reason: "multiple-wds-gaia-pairs",
        candidates: [best, ...competing].map(
          ({ summary }) => `${summary.wds}:${summary.components || "AB"}`,
        ),
      });
      continue;
    }
    matches.push(compileWdsBinary(host, best));
  }
  return { matches, ambiguous };
}

function compileWdsBinary(host, { target, companion, summary }) {
  const baseName = systemBaseName(host.name, target.component);
  const targetId = componentNodeId(target.component);
  const companionId = componentNodeId(companion.component);
  const separationArcseconds =
    summary?.separationArcseconds ??
    Math.max(target.separationArcseconds, companion.separationArcseconds);
  const separationAu =
    host.astrometry.parallaxMas && host.astrometry.parallaxMas > 0
      ? (separationArcseconds * 1_000) / host.astrometry.parallaxMas
      : null;
  const notes = summary?.notes ?? target.notes;
  const binding = hasPhysicalWdsFlag(notes) ? "bound" : "candidate";
  const componentOrbit = (id, primary) => ({
    id: `${id}-around-wds-root`,
    orbiterId: id,
    centreId: "wds-root",
    binding,
    basis: "modelled",
    geometry:
      separationAu === null
        ? { kind: "unknown" }
        : {
            kind: "projected-separation",
            separationAu: topologyValue(separationAu / 2, "modelled", WDS_SOURCE_URL),
            ...(summary?.positionAngleDegrees === null ||
            summary?.positionAngleDegrees === undefined
              ? {}
              : {
                  positionAngleDegrees: topologyValue(
                    (summary.positionAngleDegrees + (primary ? 0 : 180)) % 360,
                    "real",
                    WDS_SOURCE_URL,
                  ),
                }),
          },
    sourceId: WDS_SOURCE_URL,
  });
  return {
    hostId: host.id,
    hostName: host.name,
    nasaStellarCount: host.stellarCount,
    circumbinary: host.hasCircumbinaryPlanet,
    topologySource: "wds",
    wds: target.wds,
    catalogSystemKey: `${target.wds}:${summary?.components || "AB"}`,
    grade: null,
    catalogStellarCount: 2,
    matchBasis: "gaia-dr3",
    separationArcseconds: 0,
    matchedComponent: target.component,
    rootNodeId: "wds-root",
    spatialAnchorNodeId: targetId,
    componentProperties: [],
    nodes: [
      {
        id: "wds-root",
        kind: "barycentre",
        name: `${baseName} system barycentre`,
        role: "system",
      },
      {
        id: targetId,
        kind: "body",
        name: host.name,
        bodyKind: "star",
        objectId: hostObjectId(host),
      },
      {
        id: companionId,
        kind: "body",
        name: `${baseName} ${companion.component}`,
        bodyKind: "star",
        objectId: companion.gaiaDr3
          ? `gaia-catalog-${companion.gaiaDr3}`
          : `wds:${target.wds}:${companion.component}`,
      },
    ],
    orbits: [componentOrbit(targetId, true), componentOrbit(companionId, false)],
    resolvedPlanetCentre: host.hasCircumbinaryPlanet
      ? { kind: "system-barycentre", nodeId: "wds-root", basis: "wds-pair" }
      : { kind: "stellar-component", nodeId: targetId, basis: "wds-gaia-component" },
  };
}

function parseWdsGaiaRow(line) {
  const wds = line.slice(0, 10).trim();
  const discoverer = line.slice(10, 17).trim();
  const component = line.slice(17, 22).trim();
  const tail = /\*\*([ps])\s+(?:DR3\s+(\d+)|\.)\s*$/.exec(line);
  const values = /^\s*(\d{4})\s+(\d{4})\s+(\d+)\s+([\d.]+)\s+([\d.]+)/.exec(line.slice(22));
  return {
    wds,
    discoverer,
    component: component || (tail?.[1] === "p" ? "A" : "B"),
    role: tail?.[1] ?? "unknown",
    gaiaDr3: tail?.[2] ?? null,
    positionAngleDegrees: values ? Number(values[4]) : null,
    separationArcseconds: values ? Number(values[5]) : Number.NaN,
    notes: line.slice(107, 112).trim(),
  };
}

function parseWdsSummaryRow(line) {
  return {
    wds: line.slice(0, 10).trim(),
    discoverer: line.slice(10, 17).trim(),
    components: line.slice(17, 22).trim(),
    positionAngleDegrees: optionalNumber(line.slice(42, 45).trim()),
    separationArcseconds: positiveNumber(line.slice(52, 57).trim()),
    notes: line.slice(107, 112).trim(),
  };
}

function uniqueWdsCandidates(candidates) {
  return [
    ...new Map(
      candidates.map((candidate) => [
        `${candidate.summary.wds}|${candidate.summary.components || "AB"}`,
        candidate,
      ]),
    ).values(),
  ];
}

function parseWdsComponents(value) {
  const normalized = value.trim() || "AB";
  if (normalized.includes("-")) return normalized.split("-").filter(Boolean);
  if (normalized.includes(",")) return normalized.split(",").filter(Boolean);
  if (normalized.length === 2) return [...normalized];
  return [];
}

function hasNonPhysicalWdsFlag(notes) {
  return /[SUYX]/.test(notes);
}

function hasPhysicalWdsFlag(notes) {
  return /[TVZOC]/.test(notes);
}

function matchHost(host, systems) {
  const hostNames = new Set(
    [host.name, ...(host.aliases ?? []), host.identifiers.simbadMain]
      .filter(Boolean)
      .map(normalizeIdentifier)
      .filter((value) => value.length >= 4),
  );
  const candidates = [];
  for (const system of systems) {
    for (const component of system.components) {
      const separationArcseconds = angularSeparationArcseconds(
        host.astrometry.raDegrees,
        host.astrometry.decDegrees,
        component.raDegrees,
        component.decDegrees,
      );
      const hipMatch =
        host.identifiers.hip !== null && component.hip === Number(host.identifiers.hip);
      const hdMatch = host.identifiers.hd !== null && component.hd === Number(host.identifiers.hd);
      const nameMatch = component.identifiers.some((identifier) =>
        hostNames.has(normalizeIdentifier(identifier)),
      );
      const positionMatch = separationArcseconds <= POSITION_MATCH_ARCSECONDS;
      if (!hipMatch && !hdMatch && !nameMatch && !positionMatch) continue;
      const basis = hipMatch ? "hip" : hdMatch ? "hd" : nameMatch ? "identifier" : "position";
      const score =
        (hipMatch ? 4_000 : 0) +
        (hdMatch ? 3_000 : 0) +
        (nameMatch ? 2_000 : 0) +
        Math.max(0, 100 - separationArcseconds);
      candidates.push({ system, component, basis, separationArcseconds, score });
    }
  }
  candidates.sort(
    (left, right) =>
      right.score - left.score || left.separationArcseconds - right.separationArcseconds,
  );
  if (candidates.length === 0) return { status: "unmatched", reason: "no-msc-counterpart" };
  const best = candidates[0];
  const competingSystems = candidates.filter(
    (candidate) =>
      candidate.system.wds !== best.system.wds &&
      (candidate.score === best.score ||
        (best.basis === "position" &&
          candidate.basis === "position" &&
          candidate.separationArcseconds <= best.separationArcseconds + 1)),
  );
  if (competingSystems.length > 0) {
    return {
      status: "ambiguous",
      reason: "multiple-msc-counterparts",
      candidates: [...new Set([best, ...competingSystems].map(({ system }) => system.wds))],
    };
  }
  return { status: "matched", match: best };
}

function compileHierarchy(host, system, matchedComponent) {
  const candidateRows = system.subsystems.filter(({ type }) => !isRejectedSubsystem(type));
  const rootRows = candidateRows.filter(({ parent }) => parent === "*");
  if (rootRows.length !== 1) {
    return {
      status: "ambiguous",
      reason: rootRows.length === 0 ? "missing-msc-root" : "multiple-msc-roots",
    };
  }
  const rows = reachableSubsystemRows(rootRows[0], candidateRows);
  const rowsByParent = groupBy(rows, ({ parent }) => parent);
  const duplicateParent = [...rowsByParent].find(
    ([parent, parentRows]) => parent !== "*" && parentRows.length !== 1,
  );
  if (duplicateParent) return { status: "ambiguous", reason: "ambiguous-msc-parent" };

  const aggregateLabels = new Set(
    rows.map(({ parent }) => parent).filter((parent) => parent !== "*" && parent !== "t"),
  );
  const leafLabels = new Set(
    rows.flatMap(({ primary, secondary }) => [primary, secondary]).filter(Boolean),
  );
  for (const aggregate of aggregateLabels) leafLabels.delete(aggregate);
  if (leafLabels.size < 2) return { status: "ambiguous", reason: "insufficient-msc-components" };

  const matchedLabel = preferredHostComponentLabel(
    host.name,
    matchedComponent.label,
    new Set([...aggregateLabels, ...leafLabels]),
  );
  const baseName = systemBaseName(host.name, matchedLabel);
  const nodes = [
    {
      id: "msc-root",
      kind: "barycentre",
      name: `${baseName} system barycentre`,
      role: "system",
    },
    ...[...aggregateLabels].sort().map((label) => ({
      id: aggregateNodeId(label),
      kind: "barycentre",
      name: `${baseName} ${label} barycentre`,
      role: "subsystem",
    })),
    ...[...leafLabels].sort().map((label) => ({
      id: componentNodeId(label),
      kind: "body",
      name: componentName(baseName, host.name, matchedLabel, label),
      bodyKind: componentBodyKind(label, rows, system.components),
      objectId: label === matchedLabel ? hostObjectId(host) : `msc:${system.wds}:${label}`,
    })),
  ];
  const componentProperties = [...leafLabels]
    .sort()
    .map((label) => compileComponentProperties(label, rows, system.components));
  const orbits = [];
  for (const row of rows) {
    const centreId = row.parent === "*" ? "msc-root" : aggregateNodeId(row.parent);
    for (const label of [row.primary, row.secondary]) {
      const orbiterId = aggregateLabels.has(label)
        ? aggregateNodeId(label)
        : componentNodeId(label);
      const geometry = subsystemGeometry(row, system, label);
      orbits.push({
        id: `${orbiterId}-around-${centreId}`,
        orbiterId,
        centreId,
        binding: "bound",
        basis: geometryBasis(geometry),
        geometry,
      });
    }
  }

  const matchedNodeId = aggregateLabels.has(matchedLabel)
    ? aggregateNodeId(matchedLabel)
    : leafLabels.has(matchedLabel)
      ? componentNodeId(matchedLabel)
      : "msc-root";
  const resolvedPlanetCentre = resolvePlanetCentre(
    host,
    matchedLabel,
    matchedNodeId,
    aggregateLabels,
    rows,
  );
  return {
    status: "compiled",
    value: {
      matchedComponent: matchedLabel,
      rootNodeId: "msc-root",
      spatialAnchorNodeId: matchedNodeId,
      componentProperties,
      nodes,
      orbits,
      resolvedPlanetCentre,
    },
  };
}

function resolvePlanetCentre(host, matchedLabel, matchedNodeId, aggregateLabels, rows) {
  if (!host.hasCircumbinaryPlanet) {
    return aggregateLabels.has(matchedLabel)
      ? { kind: "unknown", nodeId: null, basis: "unresolved-host-subsystem" }
      : { kind: "stellar-component", nodeId: matchedNodeId, basis: "msc-component" };
  }
  if (aggregateLabels.has(matchedLabel)) {
    return {
      kind: "subsystem-barycentre",
      nodeId: aggregateNodeId(matchedLabel),
      basis: "msc-component-subsystem",
    };
  }
  const containing = rows.find(
    ({ primary, secondary }) => primary === matchedLabel || secondary === matchedLabel,
  );
  if (!containing) return { kind: "unknown", nodeId: null, basis: "missing-containing-binary" };
  return containing.parent === "*"
    ? { kind: "system-barycentre", nodeId: "msc-root", basis: "msc-containing-binary" }
    : {
        kind: "subsystem-barycentre",
        nodeId: aggregateNodeId(containing.parent),
        basis: "msc-containing-binary",
      };
}

function subsystemGeometry(row, system, orbiterLabel) {
  const orbit = system.orbits.find(
    ({ primary, secondary }) => primary === row.primary && secondary === row.secondary,
  );
  const periodDays = periodToDays(orbit?.period ?? row.period, orbit?.periodUnit ?? row.periodUnit);
  const usesOrbitalAxis =
    orbit?.semimajorAxisArcseconds !== null && orbit?.semimajorAxisArcseconds !== undefined;
  const angularAxis = usesOrbitalAxis ? orbit.semimajorAxisArcseconds : row.separation;
  const angularUnit = usesOrbitalAxis ? '"' : row.separationUnit;
  const semimajorAxisAu = angularSeparationToAu(angularAxis, angularUnit, system.parallaxMas);
  const barycentricAxisAu = splitRelativeAxis(
    semimajorAxisAu,
    orbiterLabel === row.primary ? row.primaryMassSolar : row.secondaryMassSolar,
    orbiterLabel === row.primary ? row.secondaryMassSolar : row.primaryMassSolar,
  );
  if (orbit || (periodDays !== null && barycentricAxisAu !== null)) {
    return {
      kind: "keplerian",
      ...(barycentricAxisAu === null
        ? {}
        : {
            semimajorAxisAu: topologyValue(
              barycentricAxisAu,
              usesOrbitalAxis ? "real" : "modelled",
            ),
          }),
      ...(periodDays === null
        ? {}
        : { orbitalPeriodDays: topologyValue(periodDays, orbit ? "real" : "modelled") }),
      ...(orbit?.eccentricity === null || orbit?.eccentricity === undefined
        ? {}
        : { eccentricity: topologyValue(orbit.eccentricity, "real") }),
      ...(orbit?.inclinationDegrees === null || orbit?.inclinationDegrees === undefined
        ? {}
        : { inclinationDegrees: topologyValue(orbit.inclinationDegrees, "real") }),
      ...(orbit?.ascendingNodeDegrees === null || orbit?.ascendingNodeDegrees === undefined
        ? {}
        : {
            longitudeAscendingNodeDegrees: topologyValue(orbit.ascendingNodeDegrees, "real"),
          }),
      ...(orbit?.longitudePeriastronDegrees === null ||
      orbit?.longitudePeriastronDegrees === undefined
        ? {}
        : { argumentPeriapsisDegrees: topologyValue(orbit.longitudePeriastronDegrees, "real") }),
    };
  }
  if (barycentricAxisAu !== null) {
    return {
      kind: "projected-separation",
      separationAu: topologyValue(barycentricAxisAu, "modelled"),
      ...(row.positionAngleDegrees === null
        ? {}
        : { positionAngleDegrees: topologyValue(row.positionAngleDegrees, "real") }),
    };
  }
  return { kind: "unknown" };
}

function parseComponent(line) {
  const values = fields(line);
  const identifiers = values[21]
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value && value !== ".")
    .map((value) => value.replaceAll("_", " "));
  return {
    wds: values[0],
    raDegrees: number(values[1]),
    decDegrees: number(values[2]),
    parallaxMas: number(values[3]),
    label: values[8],
    separationArcseconds: number(values[9]),
    spectralType: values[10],
    apparentMagnitudeG: positiveNumber(values[15]),
    hip: integer(values[11]),
    hd: integer(values[12]),
    stellarCount: integer(values[19]),
    grade: integer(values[20]),
    identifiers,
  };
}

function parseSubsystem(line) {
  const values = fields(line);
  return {
    wds: values[0],
    primary: values[1],
    secondary: values[2],
    parent: values[3],
    type: values[4],
    period: positiveNumber(values[5]),
    periodUnit: values[6],
    separation: positiveNumber(values[7]),
    separationUnit: values[8],
    positionAngleDegrees: optionalNumber(values[9]),
    primarySpectralType: values[11],
    primaryMagnitudeV: positiveNumber(values[10]),
    secondarySpectralType: values[13],
    secondaryMagnitudeV: positiveNumber(values[12]),
    primaryMassSolar: positiveNumber(values[14]),
    secondaryMassSolar: positiveNumber(values[16]),
  };
}

function compileComponentProperties(label, rows, components) {
  const component = components.find((candidate) => candidate.label === label);
  const memberships = rows.filter(
    ({ primary, secondary }) => primary === label || secondary === label,
  );
  const firstValue = (values) => values.find((value) => value !== null && value !== "") ?? null;
  const spectralType = firstValue([
    component?.spectralType || null,
    ...memberships.map((row) =>
      row.primary === label ? row.primarySpectralType : row.secondarySpectralType,
    ),
  ]);
  const massSolar = firstValue(
    memberships.map((row) =>
      row.primary === label ? row.primaryMassSolar : row.secondaryMassSolar,
    ),
  );
  const apparentMagnitude = firstValue([
    component?.apparentMagnitudeG ?? null,
    ...memberships.map((row) =>
      row.primary === label ? row.primaryMagnitudeV : row.secondaryMagnitudeV,
    ),
  ]);
  return {
    nodeId: componentNodeId(label),
    ...(spectralType ? { spectralType } : {}),
    ...(massSolar === null ? {} : { massSolar }),
    ...(apparentMagnitude === null ? {} : { apparentMagnitude }),
    ...(apparentMagnitude === null
      ? {}
      : { magnitudeBand: component?.apparentMagnitudeG ? "Gaia G" : "Johnson V" }),
  };
}

function parseOrbit(line) {
  const values = fields(line);
  const [primary, secondary] = values[1].split(",").map((value) => value.trim());
  return {
    wds: values[0],
    primary,
    secondary,
    period: positiveNumber(values[2]),
    eccentricity: optionalPositiveOrZero(values[4]),
    semimajorAxisArcseconds: positiveNumber(values[5]),
    ascendingNodeDegrees: optionalPositiveOrZero(values[6]),
    longitudePeriastronDegrees: optionalPositiveOrZero(values[7]),
    inclinationDegrees: optionalPositiveOrZero(values[8]),
    periodUnit: values[13],
  };
}

function componentBodyKind(label, rows, components) {
  const spectralTypes = [
    components.find((component) => component.label === label)?.spectralType ?? "",
    ...rows.flatMap((row) => [
      row.primary === label ? row.primarySpectralType : "",
      row.secondary === label ? row.secondarySpectralType : "",
    ]),
  ];
  if (spectralTypes.some((value) => /^WD/i.test(value))) return "white-dwarf";
  if (spectralTypes.some((value) => /^[LTY]/i.test(value))) return "brown-dwarf";
  return "star";
}

function hostObjectId(host) {
  if (host.identifiers.gaiaDr3 && (gaiaHostCounts.get(host.identifiers.gaiaDr3) ?? 0) > 1) {
    return host.id;
  }
  if (host.identifiers.gaiaDr3) return `gaia-catalog-${host.identifiers.gaiaDr3}`;
  return host.id;
}

function preferredHostComponentLabel(hostName, catalogueLabel, availableLabels) {
  const suffix = /\s([A-Z](?:[a-z]|\d)?)$/.exec(hostName)?.[1];
  return suffix && availableLabels.has(suffix) ? suffix : catalogueLabel;
}

function systemBaseName(hostName, matchedLabel) {
  const escaped = matchedLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const stripped = hostName.replace(new RegExp(`\\s*${escaped}$`, "i"), "").trim();
  return stripped || hostName;
}

function componentName(baseName, hostName, matchedLabel, label) {
  return label === matchedLabel ? hostName : `${baseName} ${label}`;
}

function componentNodeId(label) {
  return `msc-component-${nodeToken(label)}`;
}

function aggregateNodeId(label) {
  return `msc-subsystem-${nodeToken(label)}`;
}

function nodeToken(value) {
  return value.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function isRejectedSubsystem(type) {
  return type
    .split(",")
    .map((value) => value.trim())
    .some((value) => value.startsWith("X"));
}

function periodToDays(period, unit) {
  if (period === null) return null;
  if (unit === "d") return period;
  if (unit === "y") return period * 365.2568983;
  if (unit === "k") return period * 1_000 * 365.2568983;
  if (unit === "M") return period * 1_000_000 * 365.2568983;
  return null;
}

function angularSeparationToAu(separation, unit, parallaxMas) {
  if (separation === null || parallaxMas === null || parallaxMas <= 0) return null;
  const arcseconds =
    unit === "m" ? separation / 1_000 : unit === "'" ? separation * 60 : separation;
  return arcseconds * (1_000 / parallaxMas);
}

function topologyValue(value, basis, sourceId = MSC_SOURCE_URL) {
  return { value, basis, sourceId };
}

function reachableSubsystemRows(root, rows) {
  const result = [root];
  const pendingAggregates = [root.primary, root.secondary];
  const visitedParents = new Set(["*"]);
  while (pendingAggregates.length > 0) {
    const parent = pendingAggregates.shift();
    if (!parent || visitedParents.has(parent)) continue;
    visitedParents.add(parent);
    for (const row of rows.filter((candidate) => candidate.parent === parent)) {
      result.push(row);
      pendingAggregates.push(row.primary, row.secondary);
    }
  }
  return result;
}

function splitRelativeAxis(relativeAxisAu, orbiterMassSolar, companionMassSolar) {
  if (relativeAxisAu === null) return null;
  if (
    orbiterMassSolar === null ||
    companionMassSolar === null ||
    orbiterMassSolar + companionMassSolar <= 0
  ) {
    return relativeAxisAu / 2;
  }
  return (relativeAxisAu * companionMassSolar) / (orbiterMassSolar + companionMassSolar);
}

function geometryBasis(geometry) {
  if (geometry.kind === "unknown") return "modelled";
  const values =
    geometry.kind === "projected-separation"
      ? [geometry.separationAu, geometry.positionAngleDegrees]
      : Object.values(geometry).filter(
          (value) => value && typeof value === "object" && "basis" in value,
        );
  return values.some((value) => value?.basis === "modelled") ? "modelled" : "real";
}

function angularSeparationArcseconds(ra1, dec1, ra2, dec2) {
  const radians = Math.PI / 180;
  const dec1Radians = dec1 * radians;
  const dec2Radians = dec2 * radians;
  const deltaRa = (ra1 - ra2) * radians;
  const cosine =
    Math.sin(dec1Radians) * Math.sin(dec2Radians) +
    Math.cos(dec1Radians) * Math.cos(dec2Radians) * Math.cos(deltaRa);
  return (Math.acos(Math.max(-1, Math.min(1, cosine))) / radians) * 3_600;
}

function normalizeIdentifier(value) {
  return String(value)
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, "");
}

function parseLines(text, parser) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter(Boolean)
    .map(parser);
}

function fields(line) {
  return line.split("|").map((value) => value.trim());
}

function number(value) {
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
}

function integer(value) {
  return Math.trunc(number(value));
}

function positiveNumber(value) {
  const result = number(value);
  return result > 0 ? result : null;
}

function optionalNumber(value) {
  const result = number(value);
  return result === 0 ? null : result;
}

function optionalPositiveOrZero(value) {
  const result = Number(value);
  return Number.isFinite(result) && result >= 0 ? result : null;
}

function groupBy(values, getKey) {
  const groups = new Map();
  for (const value of values) {
    const key = getKey(value);
    groups.set(key, [...(groups.get(key) ?? []), value]);
  }
  return groups;
}

function countBy(values, getKey) {
  const counts = {};
  for (const value of values) {
    const key = getKey(value);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.fromEntries(
    Object.entries(counts).sort(([left], [right]) => left.localeCompare(right)),
  );
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

function parseOptions(args) {
  const result = new Map();
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index];
    const value = args[index + 1];
    if (!key?.startsWith("--") || value === undefined) {
      throw new Error(`Expected --option value, received ${args.slice(index).join(" ")}`);
    }
    result.set(key, value);
  }
  return result;
}

function requiredOption(values, key) {
  const value = values.get(key);
  if (!value) throw new Error(`Missing required option ${key}`);
  return path.resolve(value);
}
