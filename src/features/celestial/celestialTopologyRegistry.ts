import {
  validateCelestialSystemTopology,
  type CelestialSystemTopology,
  type CelestialSystemTopologyIssue,
  type SystemOrbitRelation,
  type SystemReferenceNode,
  type SystemTopologyNode,
  type TopologyNodeAddress,
} from "./celestialSystemTopology";

export interface CelestialTopologyRegistry {
  readonly systems: readonly CelestialSystemTopology[];
  readonly systemsById: ReadonlyMap<string, CelestialSystemTopology>;
  readonly nodesBySystemId: ReadonlyMap<string, ReadonlyMap<string, SystemTopologyNode>>;
  readonly centresBySystemId: ReadonlyMap<string, ReadonlyMap<string, SystemOrbitRelation>>;
  readonly systemIdsByObjectId: ReadonlyMap<string, string>;
  readonly addressesByObjectId: ReadonlyMap<string, TopologyNodeAddress>;
  readonly parentReferencesByChildSystemId: ReadonlyMap<string, readonly TopologyNodeAddress[]>;
}

export type CelestialTopologyRegistryIssueCode =
  | CelestialSystemTopologyIssue["code"]
  | "duplicate-system-id"
  | "missing-child-system"
  | "containment-cycle"
  | "missing-spatial-anchor-system"
  | "missing-spatial-anchor-node"
  | "spatial-anchor-outside-descendants"
  | "duplicate-object-membership"
  | "unresolvable-root";

export interface CelestialTopologyRegistryIssue {
  code: CelestialTopologyRegistryIssueCode;
  message: string;
  systemId: string;
  nodeId?: string;
  objectId?: string;
}

export function createCelestialTopologyRegistry(
  systems: readonly CelestialSystemTopology[],
): CelestialTopologyRegistry {
  const systemsById = new Map<string, CelestialSystemTopology>();
  const nodesBySystemId = new Map<string, ReadonlyMap<string, SystemTopologyNode>>();
  const centresBySystemId = new Map<string, ReadonlyMap<string, SystemOrbitRelation>>();
  const systemIdsByObjectId = new Map<string, string>();
  const addressesByObjectId = new Map<string, TopologyNodeAddress>();
  const parentReferencesByChildSystemId = new Map<string, TopologyNodeAddress[]>();
  for (const system of systems) {
    if (!systemsById.has(system.id)) systemsById.set(system.id, system);
    nodesBySystemId.set(system.id, new Map(system.nodes.map((node) => [node.id, node])));
    centresBySystemId.set(
      system.id,
      new Map(system.orbits.map((orbit) => [orbit.orbiterId, orbit])),
    );
    for (const node of system.nodes) {
      if (
        node.kind === "body" &&
        node.objectId !== null &&
        !systemIdsByObjectId.has(node.objectId)
      ) {
        systemIdsByObjectId.set(node.objectId, system.id);
        addressesByObjectId.set(node.objectId, { systemId: system.id, nodeId: node.id });
      } else if (node.kind === "system-reference") {
        parentReferencesByChildSystemId.set(node.systemId, [
          ...(parentReferencesByChildSystemId.get(node.systemId) ?? []),
          { systemId: system.id, nodeId: node.id },
        ]);
      }
    }
  }
  return {
    systems,
    systemsById,
    nodesBySystemId,
    centresBySystemId,
    systemIdsByObjectId,
    addressesByObjectId,
    parentReferencesByChildSystemId,
  };
}

export function getTopology(
  registry: CelestialTopologyRegistry,
  systemId: string,
): CelestialSystemTopology | undefined {
  return registry.systemsById.get(systemId);
}

export function getTopologyNode(
  registry: CelestialTopologyRegistry,
  address: TopologyNodeAddress,
): SystemTopologyNode | undefined {
  return registry.nodesBySystemId.get(address.systemId)?.get(address.nodeId);
}

export function getImmediateOrbit(
  registry: CelestialTopologyRegistry,
  address: TopologyNodeAddress,
): SystemOrbitRelation | undefined {
  return registry.centresBySystemId.get(address.systemId)?.get(address.nodeId);
}

export function getSystemForObjectId(
  registry: CelestialTopologyRegistry,
  objectId: string,
): CelestialSystemTopology | undefined {
  const systemId = registry.systemIdsByObjectId.get(objectId);
  return systemId === undefined ? undefined : registry.systemsById.get(systemId);
}

/** Resolves references recursively; collapsed references and expanded child roots share this address. */
export function resolvePhysicalNodeAddress(
  registry: CelestialTopologyRegistry,
  address: TopologyNodeAddress,
): TopologyNodeAddress | undefined {
  const visited = new Set<string>();
  let current = address;
  while (true) {
    const key = addressKey(current);
    if (visited.has(key)) return undefined;
    visited.add(key);
    const node = getTopologyNode(registry, current);
    if (node === undefined) return undefined;
    if (node.kind !== "system-reference") return current;
    const child = registry.systemsById.get(node.systemId);
    if (child === undefined) return undefined;
    current = { systemId: child.id, nodeId: child.rootNodeId };
  }
}

export function resolveSystemRootAddress(
  registry: CelestialTopologyRegistry,
  systemId: string,
): TopologyNodeAddress | undefined {
  const system = registry.systemsById.get(systemId);
  return system === undefined
    ? undefined
    : resolvePhysicalNodeAddress(registry, { systemId, nodeId: system.rootNodeId });
}

export function resolveSpatialAnchorAddress(
  registry: CelestialTopologyRegistry,
  systemId: string,
): TopologyNodeAddress | undefined {
  const system = registry.systemsById.get(systemId);
  return system === undefined
    ? undefined
    : resolvePhysicalNodeAddress(registry, system.spatialAnchor.address);
}

export function validateCelestialTopologyRegistry(
  registry: CelestialTopologyRegistry,
): readonly CelestialTopologyRegistryIssue[] {
  const issues: CelestialTopologyRegistryIssue[] = [];
  const systemCounts = new Map<string, number>();
  for (const system of registry.systems) {
    systemCounts.set(system.id, (systemCounts.get(system.id) ?? 0) + 1);
    issues.push(...validateCelestialSystemTopology(system));
  }
  for (const [systemId, count] of systemCounts) {
    if (count > 1) {
      issues.push({
        code: "duplicate-system-id",
        systemId,
        message: `Duplicate system id ${systemId}.`,
      });
    }
  }

  for (const system of registry.systems) {
    for (const node of system.nodes) {
      if (node.kind === "system-reference" && !registry.systemsById.has(node.systemId)) {
        issues.push({
          code: "missing-child-system",
          systemId: system.id,
          nodeId: node.id,
          message: `System reference ${node.id} points to missing system ${node.systemId}.`,
        });
      }
    }
  }
  for (const systemId of findContainmentCycleSystems(registry)) {
    issues.push({
      code: "containment-cycle",
      systemId,
      message: `System ${systemId} participates in a containment cycle.`,
    });
  }

  const firstMembership = new Map<string, TopologyNodeAddress>();
  for (const system of registry.systems) {
    for (const node of system.nodes) {
      if (node.kind !== "body" || node.objectId === null) continue;
      const existing = firstMembership.get(node.objectId);
      if (existing !== undefined) {
        issues.push({
          code: "duplicate-object-membership",
          systemId: system.id,
          nodeId: node.id,
          objectId: node.objectId,
          message: `Object ${node.objectId} is a direct body in both ${existing.systemId} and ${system.id}.`,
        });
      } else firstMembership.set(node.objectId, { systemId: system.id, nodeId: node.id });
    }
  }

  for (const system of registry.systems) {
    if (resolveSystemRootAddress(registry, system.id) === undefined) {
      issues.push({
        code: "unresolvable-root",
        systemId: system.id,
        nodeId: system.rootNodeId,
        message: `Root ${system.rootNodeId} cannot be resolved.`,
      });
    }
    const anchor = system.spatialAnchor.address;
    if (!registry.systemsById.has(anchor.systemId)) {
      issues.push({
        code: "missing-spatial-anchor-system",
        systemId: system.id,
        message: `Spatial anchor system ${anchor.systemId} does not exist.`,
      });
      continue;
    }
    if (getTopologyNode(registry, anchor) === undefined) {
      issues.push({
        code: "missing-spatial-anchor-node",
        systemId: system.id,
        nodeId: anchor.nodeId,
        message: `Spatial anchor ${addressKey(anchor)} does not exist.`,
      });
      continue;
    }
    if (!isSystemOrDescendant(registry, system.id, anchor.systemId)) {
      issues.push({
        code: "spatial-anchor-outside-descendants",
        systemId: system.id,
        nodeId: anchor.nodeId,
        message: `Spatial anchor system ${anchor.systemId} is not contained by ${system.id}.`,
      });
    }
  }
  return issues;
}

export function assertValidCelestialTopologyRegistry(registry: CelestialTopologyRegistry) {
  const issues = validateCelestialTopologyRegistry(registry);
  if (issues.length > 0) {
    throw new Error(
      `Invalid celestial topology registry:\n${issues
        .map(({ code, message }) => `- ${code}: ${message}`)
        .join("\n")}`,
    );
  }
}

export function getDirectChildReferences(
  registry: CelestialTopologyRegistry,
  systemId: string,
): readonly SystemReferenceNode[] {
  return (registry.systemsById.get(systemId)?.nodes ?? []).filter(
    (node): node is SystemReferenceNode => node.kind === "system-reference",
  );
}

export function isSystemOrDescendant(
  registry: CelestialTopologyRegistry,
  ancestorSystemId: string,
  candidateSystemId: string,
) {
  const pending = [ancestorSystemId];
  const visited = new Set<string>();
  while (pending.length > 0) {
    const current = pending.pop()!;
    if (current === candidateSystemId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    for (const reference of getDirectChildReferences(registry, current))
      pending.push(reference.systemId);
  }
  return false;
}

function findContainmentCycleSystems(registry: CelestialTopologyRegistry) {
  const cycleSystems = new Set<string>();
  for (const startId of registry.systemsById.keys()) {
    const path: string[] = [];
    const pathIndex = new Map<string, number>();
    const visit = (systemId: string) => {
      const cycleStart = pathIndex.get(systemId);
      if (cycleStart !== undefined) {
        for (const id of path.slice(cycleStart)) cycleSystems.add(id);
        return;
      }
      pathIndex.set(systemId, path.length);
      path.push(systemId);
      for (const reference of getDirectChildReferences(registry, systemId))
        visit(reference.systemId);
      path.pop();
      pathIndex.delete(systemId);
    };
    visit(startId);
  }
  return cycleSystems;
}

function addressKey(address: TopologyNodeAddress) {
  return `${address.systemId}:${address.nodeId}`;
}
