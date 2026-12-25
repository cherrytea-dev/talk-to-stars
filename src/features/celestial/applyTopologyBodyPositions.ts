import type { CelestialSystemTopology } from "./celestialSystemTopology";
/** Dispatch by physical identity, so stars and compact landmarks share one ephemeris. */
export function applyTopologyBodyPositions<T>(
  topology: CelestialSystemTopology,
  positions: ReadonlyMap<string, T>,
  apply: (objectId: string, position: T) => void,
) {
  for (const node of topology.nodes) {
    if (node.kind !== "body" || node.objectId === null) continue;
    const position = positions.get(node.id);
    if (position !== undefined) apply(node.objectId, position);
  }
}
