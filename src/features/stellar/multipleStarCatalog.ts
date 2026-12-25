import snapshotText from "./data/multipleStarCatalog.snapshot.json?raw";
import {
  assertValidCelestialSystemTopology,
  type CelestialSystemTopology,
  type SystemOrbitGeometry,
  type SystemOrbitRelation,
  type SystemTopologyValue,
} from "../celestial/celestialSystemTopology";
import { CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID } from "../cosmos/constellationFigureStars.generated";
import { getCataloguedStellarAppearance } from "./cataloguedStellarAppearance";
import type {
  CataloguedStellarSystem,
  MaterializedCataloguedStellarSystem,
  CataloguedStellarStructure,
} from "./cataloguedStellarSystemTypes";
import type {
  MultipleStarRecord,
  MultipleStarSnapshot,
  MultipleStarSubsystem,
  StellarSourceResolution,
} from "./multipleStarCatalogTypes";
import {
  evaluateCataloguedTopologyOffsets,
  orientCataloguedOrbitPoint,
  type CataloguedTopologyOffset,
} from "./cataloguedTopologyMotion";
import { icrsSkyOffsetToWorld } from "./coordinates";
import { STELLAR_OBJECTS_BY_ID, type StellarObject } from "./stellarCatalog";

export const MULTIPLE_STAR_SNAPSHOT = JSON.parse(snapshotText) as MultipleStarSnapshot;
const records = new Map(MULTIPLE_STAR_SNAPSHOT.systems.map((r) => [r.id, r]));
const sourceUrl = (record: MultipleStarRecord) =>
  MULTIPLE_STAR_SNAPSHOT.sources[
    record.source === "msc" ? "mscComponents" : record.source === "orb6" ? "orb6" : "wds"
  ].url;
const identitiesBySystemId = new Map<
  string,
  (typeof MULTIPLE_STAR_SNAPSHOT.sourceIdentities)[number][]
>();
for (const identity of MULTIPLE_STAR_SNAPSHOT.sourceIdentities)
  identitiesBySystemId.set(identity.systemId, [
    ...(identitiesBySystemId.get(identity.systemId) ?? []),
    identity,
  ]);
export const MULTIPLE_STAR_SYSTEMS: readonly CataloguedStellarSystem[] =
  MULTIPLE_STAR_SNAPSHOT.systems.map((record) => ({
    id: record.id,
    name: record.name,
    aliases: [
      ...record.aliases,
      ...record.components.flatMap((component) => [
        `${record.name} ${component.label}`,
        `${record.name.replace(/\s+system$/i, "")} ${component.label}`,
      ]),
    ],
    sourceLabel:
      record.source === "msc"
        ? "Multiple Star Catalog"
        : record.source === "orb6"
          ? "ORB6 visual binary orbits + WDS"
          : "Washington Double Star Catalog + Gaia DR3",
    sourceUrl: sourceUrl(record),
    topologySource: record.source,
    cataloguedStarCount: record.declaredStarCount,
    cataloguedPlanetCount: 0,
    sourceObjectIds: [
      ...record.bindings.map((binding) => binding.objectId),
      ...(identitiesBySystemId.get(record.id) ?? []).map(
        (identity) => `gaia-catalog-${identity.sourceId}`,
      ),
    ],
    capabilities: record.capabilities,
    summary: `${record.declaredStarCount} catalogued stellar components in a physical ${record.source.toUpperCase()} system. No planets are imported for this record.`,
    representation:
      "Catalogue hierarchy; internal positions may use projected separations or modelled orbits. Missing orbital planes and phases are illustrative. Zero imported planets does not establish their absence.",
  }));
const descriptors = new Map(MULTIPLE_STAR_SYSTEMS.map((s) => [s.id, s]));
const systemByObject = new Map(
  MULTIPLE_STAR_SNAPSHOT.systems.flatMap((r) => r.bindings.map((b) => [b.objectId, r.id] as const)),
);
const identitiesBySourceId = new Map(
  MULTIPLE_STAR_SNAPSHOT.sourceIdentities.map((r) => [r.sourceId, r]),
);
const ambiguousBySourceId = new Map(
  MULTIPLE_STAR_SNAPSHOT.ambiguousSourceIdentities.map((r) => [r.sourceId, r.candidates]),
);

export function resolveMultipleStarSource(source: string): StellarSourceResolution {
  const id = /^(?:gaia-catalog-|Gaia\s+DR3\s+)?(\d{10,22})$/i.exec(source)?.[1];
  if (!id) return { status: "unmatched" };
  const candidates = ambiguousBySourceId.get(id);
  if (candidates) return { status: "ambiguous", candidates };
  const identity = identitiesBySourceId.get(id);
  return identity ? { status: "matched", identity } : { status: "unmatched" };
}
export function getMultipleStarSystemDescriptor(systemId: string) {
  return descriptors.get(systemId);
}
export function getMultipleStarSourceBindings(systemId: string) {
  return [
    ...(records.get(systemId)?.bindings ?? []),
    ...(identitiesBySystemId.get(systemId) ?? []).map((r) => ({
      objectId: `gaia-catalog-${r.sourceId}`,
      nodeId: r.nodeId,
      kind: r.kind,
    })),
  ];
}
const searchText = new Map(
  MULTIPLE_STAR_SYSTEMS.map((s) => [s.id, [s.name, ...s.aliases].join("\n").toLocaleLowerCase()]),
);
export function searchMultipleStarSystems(query: string, limit = 40) {
  const normalized = query.trim().toLocaleLowerCase();
  if (normalized.length < 2 || limit <= 0) return [];
  return MULTIPLE_STAR_SYSTEMS.filter((s) => searchText.get(s.id)?.includes(normalized))
    .sort(
      (a, b) =>
        Number(b.name.toLocaleLowerCase() === normalized) -
          Number(a.name.toLocaleLowerCase() === normalized) || a.name.localeCompare(b.name),
    )
    .slice(0, limit);
}
export function getMultipleStarSystemForObject(objectId: string) {
  const resolution = resolveMultipleStarSource(objectId);
  if (resolution.status === "ambiguous") return undefined;
  const id =
    systemByObject.get(objectId) ??
    (resolution.status === "matched" ? resolution.identity.systemId : undefined);
  return id ? descriptors.get(id) : undefined;
}

const value = (
  n: number,
  basis: "real" | "modelled" | "illustrative",
  sourceId: string,
): SystemTopologyValue<number> => ({ value: n, basis, sourceId });
export function materializeMultipleStarSystem(
  systemId: string,
): MaterializedCataloguedStellarSystem | undefined {
  const record = records.get(systemId);
  const descriptor = descriptors.get(systemId);
  if (!record || !descriptor || !record.anchor || !record.capabilities.spatialNavigation)
    return undefined;
  const anchorPosition = record.anchor;
  const aggregates = new Set(record.subsystems.map((r) => r.parent).filter((p) => p !== "*"));
  const leaves = [
    ...new Set(
      record.subsystems
        .flatMap((r) => [r.primary, r.secondary])
        .filter((label) => !aggregates.has(label)),
    ),
  ];
  const nodeId = (label: string) =>
    label === "*"
      ? "msc-root"
      : `${aggregates.has(label) ? "msc-subsystem" : "msc-component"}-${label}`;
  // MSC can locate the unresolved system as A while its hierarchy starts at
  // Aa + Ab. In that case the source position registers the root, rather
  // than a component that does not exist in the resolved topology.
  const hasResolvedAnchor =
    record.anchorLabel === "*" ||
    aggregates.has(record.anchorLabel) ||
    leaves.includes(record.anchorLabel);
  const source = sourceUrl(record);
  const stars = leaves.map((label): StellarObject => {
    const component = record.components.find((c) => c.label === label)!;
    const binding = record.bindings.find((b) => b.nodeId === nodeId(label) && b.kind === "body");
    const canonicalId = component.objectId ?? binding?.objectId;
    const existing =
      canonicalId &&
      (CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.get(canonicalId) ??
        STELLAR_OBJECTS_BY_ID.get(canonicalId));
    if (existing) return existing;
    const bodyKind = /^WD|^D[A-Z]/.test(component.spectralType ?? "")
      ? "white-dwarf"
      : /^[LTY]/.test(component.spectralType ?? "")
        ? "brown-dwarf"
        : "star";
    const appearance = getCataloguedStellarAppearance(
      { nodeId: nodeId(label), ...component },
      bodyKind,
    );
    return {
      ...(bodyKind === "brown-dwarf" || bodyKind === "white-dwarf" ? { bodyKind } : {}),
      id: component.objectId ?? `msc:${record.wds}:${label}`,
      sourceId: component.objectId?.startsWith("gaia-catalog-")
        ? component.objectId.slice(13)
        : `msc:${record.wds}:${label}`,
      name: `${record.name} ${label}`,
      designation: `${record.name} ${label} · WDS ${record.wds}`,
      aliases: component.aliases,
      raDegrees: anchorPosition.raDegrees,
      decDegrees: anchorPosition.decDegrees,
      distanceParsecs: anchorPosition.distanceParsecs,
      astrometryKind: "system-anchor",
      ...(component.apparentMagnitude === undefined
        ? {}
        : component.magnitudeBand === "Gaia G"
          ? { apparentMagnitudeG: component.apparentMagnitude }
          : {
              photometry: {
                band: component.magnitudeBand ?? "Johnson V",
                apparentMagnitude: component.apparentMagnitude,
                sourceUrl: source,
              },
            }),
      bpRp: appearance.bpRp,
      temperatureKelvin: appearance.temperatureKelvin,
      radiusSolar: bodyKind === "white-dwarf" ? 0.012 : appearance.radiusSolar,
      displayRepresentation:
        "Component colour and radius are display models from spectral class or mass, with illustrative fallbacks when unavailable. Static coordinates describe the system anchor; internal depth, missing orbital planes and phases may be reconstructed.",
      radiusBasis:
        "Illustrative display radius or main-sequence mass approximation; no measured component radius imported.",
      catalogLabel: descriptor.sourceLabel,
      catalogUrl: source,
      magnitudeLabel: appearance.magnitudeBand,
      colorIndexLabel: "Modelled BP−RP",
      photometryBasis:
        component.apparentMagnitude === undefined
          ? "Illustrative photometric fallback; component photometry unavailable."
          : `${component.magnitudeBand} component magnitude; colour derived from component evidence.`,
      astrometryBasis:
        "Catalogue system position with internal topology offset; component depth is a reconstruction.",
      summary: `A ${bodyKind} component of ${record.name}.`,
    };
  });
  const orbits: SystemOrbitRelation[] = record.subsystems.flatMap((subsystem) =>
    [subsystem.primary, subsystem.secondary].map((label, index) => {
      const geometry = compileGeometry(subsystem, index === 0, source);
      return {
        id: `${nodeId(label)}-around-${nodeId(subsystem.parent)}`,
        orbiterId: nodeId(label),
        centreId: nodeId(subsystem.parent),
        binding: "bound",
        basis: "modelled",
        sourceId: source,
        geometry,
      };
    }),
  );
  const topology: CelestialSystemTopology = {
    schemaVersion: 1,
    id: systemId,
    name: record.name,
    rootNodeId: "msc-root",
    completeness: "complete",
    spatialAnchor: {
      address: { systemId, nodeId: hasResolvedAnchor ? nodeId(record.anchorLabel) : "msc-root" },
      basis: hasResolvedAnchor ? "real" : "modelled",
      sourceId: source,
    },
    nodes: [
      {
        id: "msc-root",
        kind: "barycentre",
        name: `${record.name} system barycentre`,
        role: "system",
      },
      ...[...aggregates].map((label) => ({
        id: nodeId(label),
        kind: "barycentre" as const,
        name: `${record.name} ${label} barycentre`,
        role: "subsystem" as const,
      })),
      ...leaves.map((label, index) => ({
        id: nodeId(label),
        kind: "body" as const,
        name: stars[index].name,
        bodyKind: (/^WD|^D[A-Z]/.test(
          record.components.find((c) => c.label === label)?.spectralType ?? "",
        )
          ? "white-dwarf"
          : /^[LTY]/.test(record.components.find((c) => c.label === label)?.spectralType ?? "")
            ? "brown-dwarf"
            : "star") as "star" | "white-dwarf" | "brown-dwarf",
        objectId: stars[index].id,
      })),
    ],
    orbits,
  };
  assertValidCelestialSystemTopology(topology);
  const toWorld = (p: CataloguedTopologyOffset) =>
    icrsSkyOffsetToWorld(p.zAu, p.xAu, p.yAu, anchorPosition.raDegrees, anchorPosition.decDegrees);
  const orbitPaths = new Map<string, readonly CataloguedTopologyOffset[]>();
  for (const orbit of orbits) {
    const g = orbit.geometry;
    if (g.kind === "keplerian") {
      orbitPaths.set(
        orbit.id,
        Array.from({ length: 257 }, (_, i) => {
          const angle = (i / 256) * Math.PI * 2;
          const a = g.semimajorAxisAu!.value;
          const e = g.eccentricity?.value ?? 0;
          return toWorld(
            orientCataloguedOrbitPoint(
              g,
              a * (Math.cos(angle) - e),
              a * Math.sqrt(1 - e * e) * Math.sin(angle),
            ),
          );
        }),
      );
    } else if (g.kind === "projected-separation") {
      const angle = ((g.positionAngleDegrees?.value ?? 0) * Math.PI) / 180;
      orbitPaths.set(orbit.id, [
        { xAu: 0, yAu: 0, zAu: 0 },
        toWorld({
          xAu: g.separationAu.value * Math.cos(angle),
          yAu: 0,
          zAu: g.separationAu.value * Math.sin(angle),
        }),
      ]);
    }
  }
  // Register the catalogue position once. Subtracting the anchor's instantaneous
  // offset would pin that component and move the entire barycentre every tick.
  // J2000 is a fixed display registration epoch; source proper motion is not
  // propagated by this catalogue adapter.
  const referenceOffsets = evaluateCataloguedTopologyOffsets(topology, Date.UTC(2000, 0, 1, 12));
  const anchor = referenceOffsets.get(topology.spatialAnchor.address.nodeId) ?? {
    xAu: 0,
    yAu: 0,
    zAu: 0,
  };
  return {
    descriptor,
    topology,
    stars,
    planets: [],
    anchorPosition,
    sourceBindings: getMultipleStarSourceBindings(systemId),
    orbitPaths,
    evaluateOffsets(current, timeMs) {
      const local = evaluateCataloguedTopologyOffsets(current, timeMs);
      return new Map(
        [...local].map(([id, p]) => [
          id,
          toWorld({ xAu: p.xAu - anchor.xAu, yAu: p.yAu - anchor.yAu, zAu: p.zAu - anchor.zAu }),
        ]),
      );
    },
  };
}

export function getMultipleStarSystemStructure(
  systemId: string,
): CataloguedStellarStructure | undefined {
  const record = records.get(systemId);
  const descriptor = descriptors.get(systemId);
  if (!record || !descriptor) return undefined;
  const aggregates = new Set(
    record.subsystems.map((r) => r.parent).filter((p) => p !== "*" && p !== "t"),
  );
  const leaves = [
    ...new Set(
      record.subsystems.flatMap((r) => [r.primary, r.secondary]).filter((p) => !aggregates.has(p)),
    ),
  ];
  const nodeId = (label: string) =>
    label === "*"
      ? "msc-root"
      : `${aggregates.has(label) ? "msc-subsystem" : "msc-component"}-${label}`;
  const objectId = (label: string) =>
    record.components.find((c) => c.label === label)?.objectId ?? `msc:${record.wds}:${label}`;
  const componentName = (label: string) => {
    const existing =
      CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.get(objectId(label)) ??
      STELLAR_OBJECTS_BY_ID.get(objectId(label));
    return existing?.name ?? `${record.name} ${label}`;
  };
  let topology: CelestialSystemTopology | undefined;
  if (record.capabilities.topology !== "unresolved") {
    topology = {
      schemaVersion: 1,
      id: systemId,
      name: record.name,
      rootNodeId: "msc-root",
      completeness: record.capabilities.topology,
      spatialAnchor: {
        address: {
          systemId,
          nodeId: [...aggregates, ...leaves].includes(record.anchorLabel)
            ? nodeId(record.anchorLabel)
            : "msc-root",
        },
        basis: "modelled",
      },
      nodes: [
        {
          id: "msc-root",
          kind: "barycentre",
          name: `${record.name} system barycentre`,
          role: "system",
        },
        ...[...aggregates].map((label) => ({
          id: nodeId(label),
          kind: "barycentre" as const,
          name: `${record.name} ${label} barycentre`,
          role: "subsystem" as const,
        })),
        ...leaves.map((label) => ({
          id: nodeId(label),
          kind: "body" as const,
          name: componentName(label),
          bodyKind: "star" as const,
          objectId: objectId(label),
        })),
      ],
      orbits: record.subsystems.flatMap((row) =>
        [row.primary, row.secondary].map((label, index) => ({
          id: `${nodeId(label)}-around-${nodeId(row.parent)}`,
          orbiterId: nodeId(label),
          centreId: nodeId(row.parent),
          binding: "bound" as const,
          basis: "modelled" as const,
          geometry: compileGeometry(row, index === 0, sourceUrl(record)),
        })),
      ),
    };
    assertValidCelestialSystemTopology(topology);
  }
  return {
    descriptor,
    topology,
    components: record.components.map((c) => ({
      id: c.objectId ?? `msc:${record.wds}:${c.label}`,
      name: componentName(c.label),
      label: c.label,
      kind: aggregates.has(c.label)
        ? "subsystem"
        : leaves.includes(c.label)
          ? "body"
          : "unresolved",
    })),
    relations: record.subsystems.map((r) => ({
      parent: r.parent,
      primary: r.primary,
      secondary: r.secondary,
    })),
  };
}

function compileGeometry(
  row: MultipleStarSubsystem,
  primary: boolean,
  source: string,
): SystemOrbitGeometry {
  if (row.unsupportedOrbit) return { kind: "unknown" };
  let relativeAxis = row.relativeAxisAu;
  // Kepler's third law is an explicit model when a period and both masses exist.
  if (
    relativeAxis === undefined &&
    row.periodDays &&
    row.primaryMassSolar &&
    row.secondaryMassSolar
  )
    relativeAxis =
      ((row.periodDays / 365.25) ** 2 * (row.primaryMassSolar + row.secondaryMassSolar)) ** (1 / 3);
  if (relativeAxis === undefined || !Number.isFinite(relativeAxis)) return { kind: "unknown" };
  const mass = primary ? row.primaryMassSolar : row.secondaryMassSolar;
  const otherMass = primary ? row.secondaryMassSolar : row.primaryMassSolar;
  const fraction = mass && otherMass ? otherMass / (mass + otherMass) : 0.5;
  const axis = relativeAxis * fraction;
  if (!row.periodDays)
    return {
      kind: "projected-separation",
      separationAu: value(axis, "modelled", source),
      positionAngleDegrees: value(
        (row.positionAngleDegrees ?? 0) + (primary ? 180 : 0),
        row.positionAngleDegrees === undefined ? "illustrative" : "real",
        source,
      ),
    };
  const orientation = row.argumentPeriapsisDegrees ?? 0;
  return {
    kind: "keplerian",
    semimajorAxisAu: value(axis, "modelled", source),
    orbitalPeriodDays: value(row.periodDays, "modelled", source),
    eccentricity: value(
      row.eccentricity ?? 0,
      row.eccentricity === undefined ? "illustrative" : "real",
      source,
    ),
    inclinationDegrees: value(
      row.inclinationDegrees ?? 0,
      row.inclinationDegrees === undefined ? "illustrative" : "real",
      source,
    ),
    longitudeAscendingNodeDegrees: value(
      row.ascendingNodeDegrees ?? 0,
      row.ascendingNodeDegrees === undefined ? "illustrative" : "real",
      source,
    ),
    // Both bodies share E(t); rotate one by pi. Offsetting mean anomaly by pi is
    // incorrect for eccentric binaries and breaks the centre of mass.
    argumentPeriapsisDegrees: value(
      orientation + (primary ? 180 : 0),
      row.argumentPeriapsisDegrees === undefined ? "illustrative" : "real",
      source,
    ),
    meanAnomalyAtEpochDegrees: value(
      0,
      row.epochJulianDate === undefined ? "illustrative" : "real",
      source,
    ),
    epochJulianDate: value(
      row.epochJulianDate ?? 2451545,
      row.epochJulianDate === undefined ? "illustrative" : "real",
      source,
    ),
  };
}
