import {
  NEARBY_DWARF_OBJECTS,
  NEARBY_DWARF_RECORDS,
  NEARBY_DWARF_SOURCE,
  nearbyDwarfClass,
} from "./nearbyDwarfObjects";
import type {
  CataloguedStellarStructure,
  CataloguedStellarSystem,
  MaterializedCataloguedStellarSystem,
} from "./cataloguedStellarSystemTypes";
import type { StellarSourceResolution } from "./multipleStarCatalogTypes";
import { STELLAR_OBJECTS_BY_ID } from "./stellarCatalog";

const recordsBySystem = new Map(NEARBY_DWARF_RECORDS.map((r) => [r.systemId, r]));
const objects = new Map(NEARBY_DWARF_OBJECTS.map((s) => [s.id, s]));
const classAliases = (brown: boolean) =>
  brown
    ? ["brown dwarf", "brown dwarfs", "бурый карлик", "бурые карлики", "коричневый карлик"]
    : ["white dwarf", "white dwarfs", "белый карлик", "белые карлики"];

export const NEARBY_DWARF_SYSTEMS: readonly CataloguedStellarSystem[] = NEARBY_DWARF_RECORDS.map(
  (r) => ({
    id: r.systemId,
    name: r.name,
    aliases: [...r.aliases, ...classAliases(r.bodyKind === "brown-dwarf"), r.spectralType ?? ""],
    sourceLabel: NEARBY_DWARF_SOURCE.label,
    sourceUrl: NEARBY_DWARF_SOURCE.url,
    summary: `${nearbyDwarfClass(r)} · ${r.spectralType ?? "spectral type unavailable"}. ${r.classificationBasis}`,
    cataloguedStarCount: r.componentCount,
    cataloguedPlanetCount: 0,
    topologySource: "nearby-dwarf",
    sourceObjectIds: [
      ...new Set([r.id, ...(r.gaiaSourceId ? [`gaia-catalog-${r.gaiaSourceId}`] : [])]),
    ],
    representation: `${r.componentCount > 1 ? "Unresolved source; no individual component positions or orbits." : "One catalogue body; partial system membership."} No planet census or measured surface/radius implied.`,
    capabilities: {
      spatialNavigation: true,
      topology: r.componentCount > 1 ? "unresolved" : "partial",
      reasons: [],
    },
  }),
);
const descriptors = new Map(NEARBY_DWARF_SYSTEMS.map((s) => [s.id, s]));
const systemByObject = new Map(
  NEARBY_DWARF_SYSTEMS.flatMap((s) => (s.sourceObjectIds ?? []).map((id) => [id, s.id])),
);

export function getNearbyDwarfDescriptor(systemId: string) {
  return descriptors.get(systemId);
}
export function getNearbyDwarfSystemForObject(objectId: string) {
  const id = systemByObject.get(objectId);
  return id ? descriptors.get(id) : undefined;
}
export function enrichNearbyDwarfDescriptor(system: CataloguedStellarSystem) {
  const dwarf = descriptors.get(system.id);
  if (!dwarf || dwarf === system) return system;
  return {
    ...system,
    aliases: [...new Set([...system.aliases, dwarf.name, ...dwarf.aliases])],
    sourceObjectIds: [
      ...new Set([...(system.sourceObjectIds ?? []), ...(dwarf.sourceObjectIds ?? [])]),
    ],
  };
}
export function searchNearbyDwarfSystems(query: string, limit = 40) {
  const q = query.trim().toLocaleLowerCase();
  if (q.length < 2 || limit <= 0) return [];
  return NEARBY_DWARF_SYSTEMS.filter((s) =>
    [s.name, ...s.aliases].some((v) => v.toLocaleLowerCase().includes(q)),
  ).slice(0, limit);
}
export function resolveNearbyDwarfSource(source: string): StellarSourceResolution {
  const id = /^(?:gaia-catalog-|Gaia\s+(?:EDR3|DR3)\s+)?(\d{10,22})$/i.exec(source)?.[1];
  const r = id
    ? NEARBY_DWARF_RECORDS.find((r) => !r.existingSystem && r.gaiaSourceId === id)
    : undefined;
  return r
    ? {
        status: "matched",
        identity: {
          sourceId: id!,
          systemId: r.systemId,
          nodeId: "dwarf",
          kind: "body",
          evidence: "20pc-gaia-edr3",
        },
      }
    : { status: "unmatched" };
}
export function getNearbyDwarfFacts(systemId: string) {
  const r = recordsBySystem.get(systemId);
  if (!r) return [];
  return [
    {
      label: "Dwarf classification",
      value: `${nearbyDwarfClass(r)} · ${r.spectralType ?? "Unknown measured spectral type"}. ${r.classificationBasis}`,
    },
    {
      label: "Census source",
      value: `${NEARBY_DWARF_SOURCE.citation}; CSV row ${r.sourceRow}; system code ${r.sourceSystemCode}. ${NEARBY_DWARF_SOURCE.url}`,
    },
    {
      label: "Astrometry",
      value: `${r.parallaxMas} ± ${r.parallaxErrorMas} mas; epoch ${r.positionEpochYear ?? "unspecified"}; ${r.astrometryReference}. No space-motion propagation.`,
    },
    {
      label: "Adopted temperature",
      value:
        r.adoptedTemperatureKelvin === null
          ? "Unavailable in the census"
          : `${r.adoptedTemperatureKelvin} K${r.temperatureUncertaintyKelvin === null ? "" : ` ± ${r.temperatureUncertaintyKelvin} K`} · census estimate`,
    },
    {
      label: "Infrared photometry",
      value:
        r.infraredPhotometry.map((p) => `${p.band}: ${p.apparentMagnitude} mag`).join("; ") ||
        "Unavailable",
    },
    { label: "Representation", value: descriptors.get(systemId)!.representation! },
    ...(r.notes ? [{ label: "Source notes", value: r.notes }] : []),
  ];
}
export function getNearbyDwarfStructure(systemId: string): CataloguedStellarStructure | undefined {
  const r = recordsBySystem.get(systemId);
  const descriptor = descriptors.get(systemId);
  if (!r || !descriptor || r.existingSystem) return undefined;
  const system = materializeNearbyDwarfSystem(systemId)!;
  return {
    descriptor,
    topology: system.topology,
    components: [
      {
        id: r.id,
        name: r.name,
        label: nearbyDwarfClass(r),
        kind: r.componentCount > 1 ? "unresolved" : "body",
      },
    ],
    relations: [],
    facts: getNearbyDwarfFacts(systemId),
  };
}
export function materializeNearbyDwarfSystem(
  systemId: string,
): MaterializedCataloguedStellarSystem | undefined {
  const r = recordsBySystem.get(systemId);
  const descriptor = descriptors.get(systemId);
  const star = r
    ? (objects.get(r.id) ?? (r.existingObject ? STELLAR_OBJECTS_BY_ID.get(r.id) : undefined))
    : undefined;
  if (!r || !descriptor || !star || r.existingSystem) return undefined;
  return {
    descriptor,
    stars: [star],
    planets: [],
    anchorPosition: {
      raDegrees: r.raDegrees,
      decDegrees: r.decDegrees,
      distanceParsecs: 1000 / r.parallaxMas,
    },
    sourceBindings: r.gaiaSourceId
      ? [{ objectId: `gaia-catalog-${r.gaiaSourceId}`, nodeId: "dwarf", kind: "body" }]
      : [],
    topology: {
      schemaVersion: 1,
      id: systemId,
      name: r.name,
      rootNodeId: "dwarf",
      completeness: r.componentCount > 1 ? "unresolved" : "partial",
      spatialAnchor: {
        address: { systemId, nodeId: "dwarf" },
        basis: "real",
        sourceId: "kirkpatrick2024",
      },
      nodes: [
        {
          id: "dwarf",
          kind: "body",
          bodyKind: r.bodyKind as "brown-dwarf" | "white-dwarf",
          objectId: star.id,
          name: star.name,
        },
      ],
      orbits: [],
    },
  };
}
