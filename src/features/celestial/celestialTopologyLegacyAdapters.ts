import type { TopologyNodeAddress } from "./celestialSystemTopology";
import type { CelestialTopologyRegistry } from "./celestialTopologyRegistry";
import {
  getBodyObjectIdsForSystem,
  projectCelestialTopology,
  type CelestialTopologyProjection,
} from "./celestialTopologyProjection";

export interface LegacyTopologyMember {
  id: string;
  systemId: string;
  parentId?: string;
}

/**
 * Compatibility output for flat consumers. Barycentres and collapsed child
 * roots use the owning system ID because they have no physical catalogue ID.
 */
export function toLegacyTopologyMembers(
  registry: CelestialTopologyRegistry,
  projection: CelestialTopologyProjection,
): readonly LegacyTopologyMember[] {
  return projection.nodes.flatMap((projected) => {
    if (projected.node.kind !== "body" || projected.node.objectId === null) return [];
    const parentId = projected.immediateCentreAddress
      ? legacyIdForAddress(registry, projected.immediateCentreAddress)
      : undefined;
    return [{ id: projected.node.objectId, systemId: projected.address.systemId, parentId }];
  });
}

export function createLegacySystemAdapter(
  registry: CelestialTopologyRegistry,
  systemId: string,
  expansionDepth: number,
) {
  const projection = projectCelestialTopology(registry, systemId, { expansionDepth });
  return {
    id: systemId,
    memberIds: getBodyObjectIdsForSystem(registry, systemId),
    members: toLegacyTopologyMembers(registry, projection),
  } as const;
}

function legacyIdForAddress(registry: CelestialTopologyRegistry, address: TopologyNodeAddress) {
  const node = registry.nodesBySystemId.get(address.systemId)?.get(address.nodeId);
  return node?.kind === "body" && node.objectId !== null ? node.objectId : address.systemId;
}
