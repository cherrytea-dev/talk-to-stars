import { EXOMOON_CANDIDATES_BY_ID, EXOMOON_SYSTEMS_BY_ID } from "../stellar/exomoonCatalog";
import { SOLAR_SYSTEM_TOPOLOGY_ID } from "../solar/solarSystemTopology";
import {
  ALL_KNOWN_EXOPLANETS_BY_ID,
  KNOWN_STELLAR_SYSTEMS_BY_ID,
  type ExoplanetObject,
  type KnownStellarSystem,
} from "../stellar/stellarSystemCatalog";
import {
  STELLAR_SYSTEM_MOTION_MODELS_BY_ID,
  type StellarSystemComponentMotion,
} from "../stellar/stellarSystemMotionCatalog";
import { STELLAR_OBJECTS_BY_ID, type StellarObject } from "../stellar/stellarCatalog";
import { getBodyObjectIdsByKind } from "./celestialTopologySelectors";
import { CURRENT_CELESTIAL_TOPOLOGY_REGISTRY } from "./currentCelestialTopologyRegistry";
import {
  getImmediateOrbit,
  getTopologyNode,
  resolveSpatialAnchorAddress,
} from "./celestialTopologyRegistry";

export function getCurrentStellarSystemForObject(id: string): KnownStellarSystem | undefined {
  const direct = KNOWN_STELLAR_SYSTEMS_BY_ID.get(id);
  if (direct !== undefined) return direct;
  const address = CURRENT_CELESTIAL_TOPOLOGY_REGISTRY.addressesByObjectId.get(id);
  if (address === undefined) return undefined;
  const visited = new Set<string>();
  let pending = [address.systemId];
  while (pending.length > 0) {
    const systemId = pending.shift()!;
    if (visited.has(systemId)) continue;
    visited.add(systemId);
    const system = KNOWN_STELLAR_SYSTEMS_BY_ID.get(systemId);
    if (system !== undefined) return system;
    pending = [
      ...pending,
      ...(
        CURRENT_CELESTIAL_TOPOLOGY_REGISTRY.parentReferencesByChildSystemId.get(systemId) ?? []
      ).map(({ systemId: parentSystemId }) => parentSystemId),
    ];
  }
  return undefined;
}

export function getCurrentSystemStars(systemId: string): readonly StellarObject[] {
  return getBodyObjectIdsByKind(
    CURRENT_CELESTIAL_TOPOLOGY_REGISTRY,
    systemId,
    new Set(["star", "brown-dwarf", "white-dwarf", "neutron-star"]),
  ).flatMap((id) => {
    const star = STELLAR_OBJECTS_BY_ID.get(id);
    return star ? [star] : [];
  });
}

export function getCurrentSystemPlanets(systemId: string): readonly ExoplanetObject[] {
  return getBodyObjectIdsByKind(
    CURRENT_CELESTIAL_TOPOLOGY_REGISTRY,
    systemId,
    new Set(["planet"]),
  ).flatMap((id) => {
    const planet = ALL_KNOWN_EXOPLANETS_BY_ID.get(id);
    return planet ? [planet] : [];
  });
}

export function getCurrentSystemExomoons(systemId: string) {
  return getBodyObjectIdsByKind(
    CURRENT_CELESTIAL_TOPOLOGY_REGISTRY,
    systemId,
    new Set(["moon"]),
  ).flatMap((id) => {
    const moon = EXOMOON_CANDIDATES_BY_ID.get(id);
    return moon ? [moon] : [];
  });
}

/** Only independent planetary roots skip L2. Nested systems retain their parent frame. */
export function isPlanetarySystemRoot(systemId: string) {
  if (CURRENT_CELESTIAL_TOPOLOGY_REGISTRY.parentReferencesByChildSystemId.get(systemId)?.length)
    return false;
  const system = CURRENT_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.get(systemId);
  const root = system?.nodes.find((node) => node.id === system.rootNodeId);
  return root?.kind === "body" && root.bodyKind === "planet";
}

export function getAllCurrentExoplanets() {
  return [...KNOWN_STELLAR_SYSTEMS_BY_ID.keys()].flatMap((systemId) =>
    getCurrentSystemPlanets(systemId),
  );
}

/** Legacy motion parameters ordered by topology membership, not by the legacy relationship list. */
export function getCurrentSystemComponentModels(
  systemId: string,
): readonly StellarSystemComponentMotion[] {
  const model = STELLAR_SYSTEM_MOTION_MODELS_BY_ID.get(systemId);
  if (model === undefined) return [];
  const modelsById = new Map(model.components.map((component) => [component.id, component]));
  return getCurrentSystemStars(systemId).flatMap((star) => {
    const model = modelsById.get(star.id);
    return model ? [model] : [];
  });
}

/** Look up the component in its owning topology, including referenced binaries. */
export function getCurrentComponentOrbit(objectId: string) {
  const registry = CURRENT_CELESTIAL_TOPOLOGY_REGISTRY;
  const address = registry.addressesByObjectId.get(objectId);
  return address && getImmediateOrbit(registry, address);
}

export function getCurrentSystemMotionModel(systemId: string) {
  return STELLAR_SYSTEM_MOTION_MODELS_BY_ID.get(systemId);
}

export function getCurrentSystemAnchorObjectId(systemId: string) {
  const address = resolveSpatialAnchorAddress(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY, systemId);
  if (address === undefined) return undefined;
  const node = getTopologyNode(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY, address);
  return node?.kind === "body" ? (node.objectId ?? undefined) : undefined;
}

export function getCurrentSystemLightVisibility(hostId: string): {
  sun: boolean;
  componentIds: readonly string[];
} {
  if (hostId === "sun" || hostId === SOLAR_SYSTEM_TOPOLOGY_ID) {
    return { sun: true, componentIds: [] };
  }
  const system = getCurrentStellarSystemForObject(hostId);
  if (system && EXOMOON_SYSTEMS_BY_ID.has(system.id))
    return { sun: false, componentIds: [system.id] };
  return {
    sun: false,
    componentIds: system ? getCurrentSystemStars(system.id).map(({ id }) => id) : [],
  };
}
