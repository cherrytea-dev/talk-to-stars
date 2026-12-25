import type {
  CelestialSystemTopology,
  SystemOrbitRelation,
  SystemTopologyNode,
  TopologyNodeAddress,
} from "./celestialSystemTopology";
import {
  getImmediateOrbit,
  getTopologyNode,
  resolvePhysicalNodeAddress,
  type CelestialTopologyRegistry,
} from "./celestialTopologyRegistry";

export interface CelestialTopologyProjectionOptions {
  /** Zero keeps every child collapsed; each additional level expands one containment edge. */
  expansionDepth: number;
}

export interface ProjectedTopologyNode {
  address: TopologyNodeAddress;
  node: SystemTopologyNode;
  depth: number;
  systemPath: readonly string[];
  /** Present only for a collapsed system-reference node. */
  resolvedRootAddress?: TopologyNodeAddress;
  /** The immediate dynamical centre visible in this projection. */
  immediateCentreAddress: TopologyNodeAddress | null;
}

export interface ProjectedOrbitRelation {
  orbiterAddress: TopologyNodeAddress;
  centreAddress: TopologyNodeAddress;
  relation: SystemOrbitRelation;
  /** Differs from orbiterAddress when an expanded child root replaces its parent reference. */
  sourceOrbiterAddress: TopologyNodeAddress;
}

export interface CelestialTopologyProjection {
  rootSystemId: string;
  expansionDepth: number;
  nodes: readonly ProjectedTopologyNode[];
  orbits: readonly ProjectedOrbitRelation[];
  bodyObjectIds: readonly string[];
  collapsedSystemIds: readonly string[];
}

interface ExternalPlacement {
  relation: SystemOrbitRelation;
  sourceOrbiterAddress: TopologyNodeAddress;
  centreAddress: TopologyNodeAddress;
}

export function projectCelestialTopology(
  registry: CelestialTopologyRegistry,
  rootSystemId: string,
  options: CelestialTopologyProjectionOptions,
): CelestialTopologyProjection {
  if (!Number.isInteger(options.expansionDepth) || options.expansionDepth < 0) {
    throw new Error("Celestial topology expansionDepth must be a non-negative integer.");
  }
  const root = registry.systemsById.get(rootSystemId);
  if (root === undefined) throw new Error(`Unknown celestial system ${rootSystemId}.`);

  const nodes: ProjectedTopologyNode[] = [];
  const orbits: ProjectedOrbitRelation[] = [];
  const bodyObjectIds: string[] = [];
  const collapsedSystemIds: string[] = [];

  const visit = (
    system: CelestialSystemTopology,
    depth: number,
    systemPath: readonly string[],
    externalPlacement?: ExternalPlacement,
  ) => {
    for (const node of system.nodes) {
      const address = { systemId: system.id, nodeId: node.id };
      if (node.kind === "system-reference" && depth < options.expansionDepth) {
        const child = registry.systemsById.get(node.systemId);
        if (child === undefined) throw new Error(`Missing child system ${node.systemId}.`);
        const relation = getImmediateOrbit(registry, address);
        visit(
          child,
          depth + 1,
          [...systemPath, child.id],
          relation === undefined
            ? undefined
            : {
                relation,
                sourceOrbiterAddress: address,
                centreAddress: { systemId: system.id, nodeId: relation.centreId },
              },
        );
        continue;
      }

      const localOrbit = getImmediateOrbit(registry, address);
      const rootPlacement = node.id === system.rootNodeId ? externalPlacement : undefined;
      const immediateCentreAddress = rootPlacement
        ? rootPlacement.centreAddress
        : localOrbit
          ? { systemId: system.id, nodeId: localOrbit.centreId }
          : null;
      const projected: ProjectedTopologyNode = {
        address,
        node,
        depth,
        systemPath,
        immediateCentreAddress,
      };
      if (node.kind === "system-reference") {
        projected.resolvedRootAddress = resolvePhysicalNodeAddress(registry, address);
        collapsedSystemIds.push(node.systemId);
      } else if (node.kind === "body" && node.objectId !== null) {
        bodyObjectIds.push(node.objectId);
      }
      nodes.push(projected);

      const placement =
        rootPlacement ??
        (localOrbit
          ? {
              relation: localOrbit,
              sourceOrbiterAddress: address,
              centreAddress: { systemId: system.id, nodeId: localOrbit.centreId },
            }
          : undefined);
      if (placement !== undefined) {
        orbits.push({
          orbiterAddress: address,
          centreAddress: placement.centreAddress,
          relation: placement.relation,
          sourceOrbiterAddress: placement.sourceOrbiterAddress,
        });
      }
    }
  };

  visit(root, 0, [root.id]);
  return {
    rootSystemId,
    expansionDepth: options.expansionDepth,
    nodes,
    orbits,
    bodyObjectIds,
    collapsedSystemIds,
  };
}

export function getProjectedNode(
  projection: CelestialTopologyProjection,
  address: TopologyNodeAddress,
) {
  return projection.nodes.find((node) => addressesEqual(node.address, address));
}

export function getProjectedDirectParent(
  projection: CelestialTopologyProjection,
  address: TopologyNodeAddress,
) {
  return getProjectedNode(projection, address)?.immediateCentreAddress;
}

export function getProjectedAncestry(
  projection: CelestialTopologyProjection,
  address: TopologyNodeAddress,
): readonly TopologyNodeAddress[] {
  const ancestry: TopologyNodeAddress[] = [];
  const visited = new Set<string>();
  let current = getProjectedDirectParent(projection, address);
  while (current !== undefined && current !== null) {
    const key = `${current.systemId}:${current.nodeId}`;
    if (visited.has(key)) break;
    visited.add(key);
    ancestry.push(current);
    current = getProjectedDirectParent(projection, current);
  }
  return ancestry;
}

export function getBodyObjectIdsForSystem(
  registry: CelestialTopologyRegistry,
  systemId: string,
  recursive = true,
): readonly string[] {
  const result: string[] = [];
  const visited = new Set<string>();
  const visit = (currentSystemId: string) => {
    if (visited.has(currentSystemId)) return;
    visited.add(currentSystemId);
    const system = registry.systemsById.get(currentSystemId);
    if (system === undefined) return;
    for (const node of system.nodes) {
      if (node.kind === "body" && node.objectId !== null) result.push(node.objectId);
      else if (recursive && node.kind === "system-reference") visit(node.systemId);
    }
  };
  visit(systemId);
  return result;
}

export function getContainingSystemPath(
  registry: CelestialTopologyRegistry,
  rootSystemId: string,
  objectId: string,
): readonly string[] | undefined {
  const visit = (systemId: string, path: readonly string[]): readonly string[] | undefined => {
    const system = registry.systemsById.get(systemId);
    if (system === undefined) return undefined;
    if (system.nodes.some((node) => node.kind === "body" && node.objectId === objectId))
      return path;
    for (const node of system.nodes) {
      if (node.kind !== "system-reference" || path.includes(node.systemId)) continue;
      const result = visit(node.systemId, [...path, node.systemId]);
      if (result !== undefined) return result;
    }
    return undefined;
  };
  return visit(rootSystemId, [rootSystemId]);
}

export function resolveProjectedBodyNode(
  registry: CelestialTopologyRegistry,
  projection: CelestialTopologyProjection,
  objectId: string,
) {
  return projection.nodes.find((projected) => {
    if (projected.node.kind === "body") return projected.node.objectId === objectId;
    if (projected.node.kind !== "system-reference" || projected.resolvedRootAddress === undefined) {
      return false;
    }
    const root = getTopologyNode(registry, projected.resolvedRootAddress);
    return root?.kind === "body" && root.objectId === objectId;
  });
}

function addressesEqual(left: TopologyNodeAddress, right: TopologyNodeAddress) {
  return left.systemId === right.systemId && left.nodeId === right.nodeId;
}
