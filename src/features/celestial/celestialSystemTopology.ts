export const CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION = 1;

export type SystemTopologyBasis = "real" | "modelled" | "illustrative";

export type SystemBodyKind =
  | "star"
  | "brown-dwarf"
  | "white-dwarf"
  | "neutron-star"
  | "black-hole"
  | "planet"
  | "dwarf-planet"
  | "moon"
  | "minor-body"
  | "artificial-object"
  | "unknown";

export interface SystemTopologyValue<T> {
  value: T;
  basis: SystemTopologyBasis;
  sourceId?: string;
}

/** A stable address. Node IDs are local to a system and never interpreted globally. */
export interface TopologyNodeAddress {
  systemId: string;
  nodeId: string;
}

export interface SystemBodyNode {
  id: string;
  kind: "body";
  name: string;
  bodyKind: SystemBodyKind;
  /** Stable identifier in the physical-object catalogue, when one exists. */
  objectId: string | null;
}

export interface SystemBarycentreNode {
  id: string;
  kind: "barycentre";
  name: string;
  role: "system" | "subsystem";
}

/**
 * A containment edge to another topology. It is not a physical body and its
 * position always resolves to the referenced system's current root.
 */
export interface SystemReferenceNode {
  id: string;
  kind: "system-reference";
  name: string;
  systemId: string;
}

export type SystemTopologyNode = SystemBodyNode | SystemBarycentreNode | SystemReferenceNode;

export interface KeplerianOrbitGeometry {
  kind: "keplerian";
  /** Omitted by legacy display reconstructions; observer-sky requires its dedicated provider. */
  skyAnchor?: { raDegrees: number; decDegrees: number };
  referenceFrame?: "ecliptic-j2000" | "observer-sky";
  semimajorAxisAu?: SystemTopologyValue<number>;
  orbitalPeriodDays?: SystemTopologyValue<number>;
  eccentricity?: SystemTopologyValue<number>;
  inclinationDegrees?: SystemTopologyValue<number>;
  longitudeAscendingNodeDegrees?: SystemTopologyValue<number>;
  argumentPeriapsisDegrees?: SystemTopologyValue<number>;
  meanAnomalyAtEpochDegrees?: SystemTopologyValue<number>;
  epochJulianDate?: SystemTopologyValue<number>;
}

export interface ProjectedSeparationGeometry {
  kind: "projected-separation";
  separationAu: SystemTopologyValue<number>;
  positionAngleDegrees?: SystemTopologyValue<number>;
  epochJulianDate?: SystemTopologyValue<number>;
}

export interface NBodyOrbitGeometry {
  kind: "n-body";
  modelId: string;
  epochJulianDate?: SystemTopologyValue<number>;
}

export interface UnknownOrbitGeometry {
  kind: "unknown";
}

export type SystemOrbitGeometry =
  KeplerianOrbitGeometry | ProjectedSeparationGeometry | NBodyOrbitGeometry | UnknownOrbitGeometry;

/** Dynamics are independent of containment; either endpoint may be any local node kind. */
export interface SystemOrbitRelation {
  id: string;
  orbiterId: string;
  centreId: string;
  binding: "bound" | "unbound" | "candidate" | "unknown";
  basis: SystemTopologyBasis;
  geometry: SystemOrbitGeometry;
  sourceId?: string;
}

export interface SystemSpatialAnchor {
  address: TopologyNodeAddress;
  basis: SystemTopologyBasis;
  sourceId?: string;
}

export interface CelestialSystemTopology {
  schemaVersion: typeof CELESTIAL_SYSTEM_TOPOLOGY_SCHEMA_VERSION;
  id: string;
  name: string;
  rootNodeId: string;
  /** The addressed node may live in this system or in a referenced descendant. */
  spatialAnchor: SystemSpatialAnchor;
  completeness: "complete" | "partial" | "unresolved";
  nodes: readonly SystemTopologyNode[];
  orbits: readonly SystemOrbitRelation[];
}

export type CelestialSystemTopologyIssueCode =
  | "duplicate-node-id"
  | "duplicate-orbit-id"
  | "missing-root"
  | "missing-local-spatial-anchor"
  | "missing-orbiter"
  | "missing-centre"
  | "self-orbit"
  | "multiple-orbit-centres"
  | "root-has-parent"
  | "orbit-cycle"
  | "disconnected-node"
  | "empty-barycentre";

export interface CelestialSystemTopologyIssue {
  code: CelestialSystemTopologyIssueCode;
  message: string;
  systemId: string;
  nodeId?: string;
  orbitId?: string;
}

export function validateCelestialSystemTopology(
  topology: CelestialSystemTopology,
): readonly CelestialSystemTopologyIssue[] {
  const issues: CelestialSystemTopologyIssue[] = [];
  const nodesById = new Map<string, SystemTopologyNode>();
  const duplicateNodeIds = new Set<string>();
  for (const node of topology.nodes) {
    if (nodesById.has(node.id)) duplicateNodeIds.add(node.id);
    else nodesById.set(node.id, node);
  }
  for (const nodeId of duplicateNodeIds) {
    issues.push(
      issue(topology.id, "duplicate-node-id", `Duplicate node id ${nodeId}.`, { nodeId }),
    );
  }

  const orbitIds = new Set<string>();
  const duplicateOrbitIds = new Set<string>();
  const parentByOrbiterId = new Map<string, string>();
  const directOrbitersByCentreId = new Map<string, string[]>();
  for (const orbit of topology.orbits) {
    if (orbitIds.has(orbit.id)) duplicateOrbitIds.add(orbit.id);
    else orbitIds.add(orbit.id);
    if (!nodesById.has(orbit.orbiterId)) {
      issues.push(
        issue(
          topology.id,
          "missing-orbiter",
          `Orbit ${orbit.id} has missing orbiter ${orbit.orbiterId}.`,
          {
            orbitId: orbit.id,
            nodeId: orbit.orbiterId,
          },
        ),
      );
    }
    if (!nodesById.has(orbit.centreId)) {
      issues.push(
        issue(
          topology.id,
          "missing-centre",
          `Orbit ${orbit.id} has missing centre ${orbit.centreId}.`,
          {
            orbitId: orbit.id,
            nodeId: orbit.centreId,
          },
        ),
      );
    }
    if (orbit.orbiterId === orbit.centreId) {
      issues.push(
        issue(topology.id, "self-orbit", `Node ${orbit.orbiterId} cannot orbit itself.`, {
          orbitId: orbit.id,
          nodeId: orbit.orbiterId,
        }),
      );
    }
    const existingParent = parentByOrbiterId.get(orbit.orbiterId);
    if (existingParent !== undefined) {
      issues.push(
        issue(
          topology.id,
          "multiple-orbit-centres",
          `Node ${orbit.orbiterId} has both ${existingParent} and ${orbit.centreId} as centres.`,
          { orbitId: orbit.id, nodeId: orbit.orbiterId },
        ),
      );
    } else {
      parentByOrbiterId.set(orbit.orbiterId, orbit.centreId);
    }
    const orbiters = directOrbitersByCentreId.get(orbit.centreId) ?? [];
    orbiters.push(orbit.orbiterId);
    directOrbitersByCentreId.set(orbit.centreId, orbiters);
  }
  for (const orbitId of duplicateOrbitIds) {
    issues.push(
      issue(topology.id, "duplicate-orbit-id", `Duplicate orbit id ${orbitId}.`, { orbitId }),
    );
  }

  if (!nodesById.has(topology.rootNodeId)) {
    issues.push(
      issue(topology.id, "missing-root", `Root node ${topology.rootNodeId} does not exist.`, {
        nodeId: topology.rootNodeId,
      }),
    );
  }
  if (
    topology.spatialAnchor.address.systemId === topology.id &&
    !nodesById.has(topology.spatialAnchor.address.nodeId)
  ) {
    issues.push(
      issue(
        topology.id,
        "missing-local-spatial-anchor",
        `Spatial anchor node ${topology.spatialAnchor.address.nodeId} does not exist.`,
        { nodeId: topology.spatialAnchor.address.nodeId },
      ),
    );
  }
  if (parentByOrbiterId.has(topology.rootNodeId)) {
    issues.push(
      issue(topology.id, "root-has-parent", `Root ${topology.rootNodeId} has a local centre.`, {
        nodeId: topology.rootNodeId,
      }),
    );
  }
  for (const nodeId of findOrbitCycleNodes(nodesById.keys(), parentByOrbiterId)) {
    issues.push(
      issue(topology.id, "orbit-cycle", `Node ${nodeId} participates in an orbit cycle.`, {
        nodeId,
      }),
    );
  }

  if (topology.completeness === "complete" && nodesById.has(topology.rootNodeId)) {
    for (const nodeId of nodesById.keys()) {
      if (
        nodeId !== topology.rootNodeId &&
        !reachesRoot(nodeId, topology.rootNodeId, parentByOrbiterId)
      ) {
        issues.push(
          issue(
            topology.id,
            "disconnected-node",
            `Complete topology node ${nodeId} does not reach root ${topology.rootNodeId}.`,
            { nodeId },
          ),
        );
      }
    }
    for (const node of nodesById.values()) {
      if (node.kind === "barycentre" && (directOrbitersByCentreId.get(node.id)?.length ?? 0) < 2) {
        issues.push(
          issue(
            topology.id,
            "empty-barycentre",
            `Complete barycentre ${node.id} must have at least two direct orbiters.`,
            { nodeId: node.id },
          ),
        );
      }
    }
  }
  return issues;
}

export function assertValidCelestialSystemTopology(topology: CelestialSystemTopology) {
  const issues = validateCelestialSystemTopology(topology);
  if (issues.length > 0) {
    throw new Error(
      `Invalid celestial system topology ${topology.id}:\n${issues
        .map(({ code, message }) => `- ${code}: ${message}`)
        .join("\n")}`,
    );
  }
}

function issue(
  systemId: string,
  code: CelestialSystemTopologyIssueCode,
  message: string,
  detail: Pick<CelestialSystemTopologyIssue, "nodeId" | "orbitId"> = {},
): CelestialSystemTopologyIssue {
  return { systemId, code, message, ...detail };
}

function findOrbitCycleNodes(
  nodeIds: Iterable<string>,
  parentByOrbiterId: ReadonlyMap<string, string>,
) {
  const cycleNodes = new Set<string>();
  for (const startId of nodeIds) {
    const path: string[] = [];
    const indexByNodeId = new Map<string, number>();
    let nodeId: string | undefined = startId;
    while (nodeId !== undefined) {
      const cycleStart = indexByNodeId.get(nodeId);
      if (cycleStart !== undefined) {
        for (const cycleNodeId of path.slice(cycleStart)) cycleNodes.add(cycleNodeId);
        break;
      }
      indexByNodeId.set(nodeId, path.length);
      path.push(nodeId);
      nodeId = parentByOrbiterId.get(nodeId);
    }
  }
  return cycleNodes;
}

function reachesRoot(
  startId: string,
  rootNodeId: string,
  parentByOrbiterId: ReadonlyMap<string, string>,
) {
  const visited = new Set<string>();
  let nodeId: string | undefined = startId;
  while (nodeId !== undefined && !visited.has(nodeId)) {
    if (nodeId === rootNodeId) return true;
    visited.add(nodeId);
    nodeId = parentByOrbiterId.get(nodeId);
  }
  return false;
}
