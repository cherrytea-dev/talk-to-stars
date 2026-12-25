import {
  searchBlackHolePairSystems,
  getBlackHolePairForObject,
  getBlackHolePairDescriptor,
  getBlackHolePairStructure,
  materializeBlackHolePairSystem,
} from "../compact-objects/blackHolePairSystems";
import {
  searchCompactBinarySystems,
  getCompactBinaryForObject,
  getCompactBinaryDescriptor,
  getCompactBinaryStructure,
  materializeCompactBinarySystem,
} from "../compact-objects/compactBinarySystems";
import {
  searchGalacticCentreSystems,
  materializeGalacticCentreSystem,
  getGalacticCentreSystemForObject,
  getGalacticCentreCatalogueOnlyStructure,
} from "../galactic-centre/galacticCentreSystems";
import {
  searchNeutronStarSystems,
  NEUTRON_STAR_SYSTEMS_BY_ID,
  getNeutronStarStructure,
  materializeNeutronStarSystem,
  enrichNeutronStarSystem,
} from "../neutron-stars/neutronStarCatalog";
import {
  CATALOGUED_EXOPLANET_SYSTEMS_BY_ID,
  materializeCataloguedExoplanetSystem,
  materializeCataloguedExoplanetSystemWithPhotometry,
  searchCataloguedExoplanetSystems,
} from "./cataloguedExoplanetSystem";
import {
  getMultipleStarSystemForObject,
  materializeMultipleStarSystem,
  searchMultipleStarSystems,
  getMultipleStarSystemDescriptor,
  getMultipleStarSystemStructure,
  getMultipleStarSourceBindings,
  resolveMultipleStarSource,
} from "./multipleStarCatalog";
import { parseStellarTopologyTargetId } from "./stellarSystemTargets";
import {
  searchNearbyDwarfSystems,
  getNearbyDwarfDescriptor,
  getNearbyDwarfSystemForObject,
  enrichNearbyDwarfDescriptor,
  getNearbyDwarfStructure,
  getNearbyDwarfFacts,
  materializeNearbyDwarfSystem,
  resolveNearbyDwarfSource,
} from "./nearbyDwarfCatalog";
import type {
  CataloguedStellarSystem,
  MaterializedCataloguedStellarSystem,
  CataloguedStellarStructure,
} from "./cataloguedStellarSystemTypes";

export type {
  CataloguedStellarSystem,
  MaterializedCataloguedStellarSystem,
} from "./cataloguedStellarSystemTypes";

/** The planet catalogue enriches a stellar system; it does not gate its existence. */
export function searchCataloguedStellarSystems(
  query: string,
  limit = 40,
): readonly CataloguedStellarSystem[] {
  if (limit <= 0) return [];
  const resolution = resolveCataloguedStellarSource(query.trim());
  const sourceSystems = (
    resolution.status === "matched"
      ? [resolution.identity]
      : resolution.status === "ambiguous"
        ? resolution.candidates
        : []
  ).flatMap((identity) => {
    const system = getCataloguedStellarSystemDescriptor(identity.systemId);
    return system
      ? [
          {
            ...system,
            identityMatch: resolution.status === "ambiguous" ? ("ambiguous" as const) : undefined,
            aliases: [...system.aliases, query.trim()],
          },
        ]
      : [];
  });
  const systems = [
    ...sourceSystems,
    ...searchCataloguedExoplanetSystems(query, limit),
    ...searchMultipleStarSystems(query, limit),
    ...searchGalacticCentreSystems(query, limit),
    ...searchNeutronStarSystems(query, limit),
    ...searchCompactBinarySystems(query, limit),
    ...searchBlackHolePairSystems(query, limit),
    ...searchNearbyDwarfSystems(query, limit),
  ].map((s): CataloguedStellarSystem => {
    const entry: CataloguedStellarSystem = s;
    const canonical: CataloguedStellarSystem = getCataloguedStellarSystemDescriptor(s.id) ?? s;
    return {
      ...canonical,
      aliases: [...new Set([...canonical.aliases, ...s.aliases])],
      sourceObjectIds: [
        ...new Set([...(canonical.sourceObjectIds ?? []), ...(entry.sourceObjectIds ?? [])]),
      ],
      identityMatch: entry.identityMatch,
    };
  });
  const normalized = query.trim().toLocaleLowerCase();
  return [...new Map(systems.map((s) => [s.id, s])).values()]
    .sort(
      (a, b) =>
        Number(b.name.toLocaleLowerCase() === normalized) -
          Number(a.name.toLocaleLowerCase() === normalized) || a.name.localeCompare(b.name),
    )
    .slice(0, limit);
}

export function getCataloguedStellarSystemForObject(objectId: string) {
  const pair = getBlackHolePairForObject(objectId);
  if (pair) return pair;
  const compact = getCompactBinaryForObject(objectId);
  if (compact) return compact;
  const neutron =
    NEUTRON_STAR_SYSTEMS_BY_ID.get(objectId) ??
    [...NEUTRON_STAR_SYSTEMS_BY_ID.values()].find((s) => s.sourceObjectIds?.includes(objectId));
  if (neutron) return getCataloguedStellarSystemDescriptor(neutron.id);
  const address = parseStellarTopologyTargetId(objectId);
  if (address) return getCataloguedStellarSystemDescriptor(address.systemId);
  const gc = getGalacticCentreSystemForObject(objectId);
  if (gc) return gc;
  const dwarf = getNearbyDwarfSystemForObject(objectId);
  if (dwarf) return getCataloguedStellarSystemDescriptor(dwarf.id);
  const descriptor = getMultipleStarSystemForObject(objectId);
  return descriptor ? getCataloguedStellarSystemDescriptor(descriptor.id) : undefined;
}

export function resolveCataloguedStellarSource(source: string) {
  const multiple = resolveMultipleStarSource(source);
  return multiple.status !== "unmatched" ? multiple : resolveNearbyDwarfSource(source);
}

export function getCataloguedStellarSystemDescriptor(
  systemId: string,
): CataloguedStellarSystem | undefined {
  const pair = getBlackHolePairDescriptor(systemId);
  if (pair) return pair;
  const compact = getCompactBinaryDescriptor(systemId);
  if (compact) return compact;
  const catalogueMember = getGalacticCentreCatalogueOnlyStructure(systemId);
  if (catalogueMember) return catalogueMember.descriptor;
  const planets = CATALOGUED_EXOPLANET_SYSTEMS_BY_ID.get(systemId);
  const multiple = getMultipleStarSystemDescriptor(systemId);
  const descriptor = planets
    ? {
        ...planets,
        aliases: [...new Set([...planets.aliases, ...(multiple?.aliases ?? [])])],
        sourceObjectIds: multiple?.sourceObjectIds,
      }
    : (multiple ??
      getGalacticCentreSystemForObject(systemId) ??
      NEUTRON_STAR_SYSTEMS_BY_ID.get(systemId) ??
      getNearbyDwarfDescriptor(systemId));
  return descriptor ? enrichNearbyDwarfDescriptor(descriptor) : undefined;
}

export function getCataloguedStellarSystemStructure(
  systemId: string,
): CataloguedStellarStructure | undefined {
  const pair = getBlackHolePairStructure(systemId);
  if (pair) return pair;
  const compact = getCompactBinaryStructure(systemId);
  if (compact) return compact;
  const catalogueMember = getGalacticCentreCatalogueOnlyStructure(systemId);
  if (catalogueMember) return catalogueMember;
  const dwarf = getNearbyDwarfStructure(systemId);
  if (dwarf) return dwarf;
  if (NEUTRON_STAR_SYSTEMS_BY_ID.has(systemId) && !CATALOGUED_EXOPLANET_SYSTEMS_BY_ID.has(systemId))
    return getNeutronStarStructure(systemId);
  if (!CATALOGUED_EXOPLANET_SYSTEMS_BY_ID.has(systemId)) {
    const structure = getMultipleStarSystemStructure(systemId);
    if (structure)
      return {
        ...structure,
        descriptor: enrichNearbyDwarfDescriptor(structure.descriptor),
        facts: [...(structure.facts ?? []), ...getNearbyDwarfFacts(systemId)],
      };
  }
  const system = materializeCataloguedStellarSystem(systemId);
  return system
    ? {
        descriptor: system.descriptor,
        topology: system.topology,
        components: system.stars.map((star) => ({
          id: star.id,
          name: star.name,
          label: star.name,
          kind: "body",
        })),
        relations: [],
      }
    : undefined;
}

function attachSourceBindings(system: MaterializedCataloguedStellarSystem | undefined) {
  if (!system) return undefined;
  if (system.descriptor.topologySource !== "compact-binary")
    system = enrichNeutronStarSystem(system);
  const nodeIds = new Set(system.topology.nodes.map((node) => node.id));
  const bindings = [
    ...(system.sourceBindings ?? []),
    ...getMultipleStarSourceBindings(system.descriptor.id),
  ].filter((binding) => nodeIds.has(binding.nodeId));
  return {
    ...system,
    descriptor: enrichNearbyDwarfDescriptor(system.descriptor),
    sourceBindings: [...new Map(bindings.map((b) => [b.objectId, b])).values()],
  };
}

export function materializeCataloguedStellarSystem(
  systemId: string,
): MaterializedCataloguedStellarSystem | undefined {
  return attachSourceBindings(
    materializeBlackHolePairSystem(systemId) ??
      materializeCompactBinarySystem(systemId) ??
      materializeCataloguedExoplanetSystem(systemId) ??
      materializeMultipleStarSystem(systemId) ??
      materializeGalacticCentreSystem(systemId) ??
      materializeNeutronStarSystem(systemId) ??
      materializeNearbyDwarfSystem(systemId),
  );
}

export async function materializeCataloguedStellarSystemWithPhotometry(systemId: string) {
  // Previously approved component appearances remain unchanged. New MSC-only
  // systems retain their offline evidence; optional Gaia enrichment is separate.
  return attachSourceBindings(
    CATALOGUED_EXOPLANET_SYSTEMS_BY_ID.has(systemId)
      ? await materializeCataloguedExoplanetSystemWithPhotometry(systemId)
      : (materializeBlackHolePairSystem(systemId) ??
          materializeCompactBinarySystem(systemId) ??
          materializeMultipleStarSystem(systemId) ??
          materializeGalacticCentreSystem(systemId) ??
          materializeNeutronStarSystem(systemId) ??
          materializeNearbyDwarfSystem(systemId)),
  );
}
