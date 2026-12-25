import type { SystemBodyKind, TopologyNodeAddress } from "./celestialSystemTopology";
import {
  getImmediateOrbit,
  getTopologyNode,
  resolvePhysicalNodeAddress,
  type CelestialTopologyRegistry,
} from "./celestialTopologyRegistry";

export function getObjectTopologyAddress(
  registry: CelestialTopologyRegistry,
  objectId: string,
): TopologyNodeAddress | undefined {
  return registry.addressesByObjectId.get(objectId);
}

/** Resolves the active immediate dynamical centre, including a child root's parent placement. */
export function getImmediateCentreAddress(
  registry: CelestialTopologyRegistry,
  address: TopologyNodeAddress,
): TopologyNodeAddress | null | undefined {
  const system = registry.systemsById.get(address.systemId);
  if (system === undefined || getTopologyNode(registry, address) === undefined) return undefined;
  const localOrbit = getImmediateOrbit(registry, address);
  if (localOrbit !== undefined) {
    return resolvePhysicalNodeAddress(registry, {
      systemId: address.systemId,
      nodeId: localOrbit.centreId,
    });
  }
  if (address.nodeId !== system.rootNodeId) return null;
  const parentReferences = registry.parentReferencesByChildSystemId.get(system.id) ?? [];
  if (parentReferences.length === 0) return null;
  const reference = parentReferences[0];
  const parentOrbit = getImmediateOrbit(registry, reference);
  return parentOrbit === undefined
    ? null
    : resolvePhysicalNodeAddress(registry, {
        systemId: reference.systemId,
        nodeId: parentOrbit.centreId,
      });
}

export function getImmediateCentreIdForObject(
  registry: CelestialTopologyRegistry,
  objectId: string,
) {
  const address = getObjectTopologyAddress(registry, objectId);
  if (address === undefined) return undefined;
  const centre = getImmediateCentreAddress(registry, address);
  if (centre === undefined || centre === null) return undefined;
  const node = getTopologyNode(registry, centre);
  return node?.kind === "body" && node.objectId !== null ? node.objectId : node?.id;
}

export function getTopologyAncestryForObject(
  registry: CelestialTopologyRegistry,
  objectId: string,
): readonly TopologyNodeAddress[] {
  const address = getObjectTopologyAddress(registry, objectId);
  if (address === undefined) return [];
  const result: TopologyNodeAddress[] = [];
  const visited = new Set<string>();
  let current = getImmediateCentreAddress(registry, address);
  while (current !== undefined && current !== null) {
    const key = `${current.systemId}:${current.nodeId}`;
    if (visited.has(key)) break;
    visited.add(key);
    result.push(current);
    current = getImmediateCentreAddress(registry, current);
  }
  return result;
}

/** Stable navigation grouping uses containment, not a barycentre's dynamical identity. */
export function getContainingAnchorObjectId(registry: CelestialTopologyRegistry, objectId: string) {
  const systemId = registry.systemIdsByObjectId.get(objectId);
  const system = systemId === undefined ? undefined : registry.systemsById.get(systemId);
  if (system === undefined) return undefined;
  const anchor = getTopologyNode(registry, system.spatialAnchor.address);
  return anchor?.kind === "body" ? (anchor.objectId ?? undefined) : undefined;
}

export function getBodyObjectIdsByKind(
  registry: CelestialTopologyRegistry,
  systemId: string,
  kinds: ReadonlySet<SystemBodyKind>,
  recursive = true,
) {
  const result: string[] = [];
  const visited = new Set<string>();
  const visit = (id: string) => {
    if (visited.has(id)) return;
    visited.add(id);
    const system = registry.systemsById.get(id);
    if (system === undefined) return;
    for (const node of system.nodes) {
      if (node.kind === "body" && node.objectId !== null && kinds.has(node.bodyKind)) {
        result.push(node.objectId);
      } else if (recursive && node.kind === "system-reference") visit(node.systemId);
    }
  };
  visit(systemId);
  return result;
}
