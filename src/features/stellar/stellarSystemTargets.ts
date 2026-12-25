import type { CelestialSystemTopology } from "../celestial/celestialSystemTopology";
import type {
  CataloguedStellarSubsystem,
  CataloguedStellarSystem,
  MaterializedCataloguedStellarSystem,
} from "./cataloguedStellarSystemTypes";

export function stellarTopologyTargetId(systemId: string, nodeId: string) {
  return `${systemId}#${encodeURIComponent(nodeId)}`;
}

export function parseStellarTopologyTargetId(id: string) {
  const separator = id.indexOf("#");
  if (separator <= 0 || separator === id.length - 1) return undefined;
  try {
    return {
      systemId: id.slice(0, separator),
      nodeId: decodeURIComponent(id.slice(separator + 1)),
    };
  } catch {
    return undefined;
  }
}

export function canNavigateStellarEntity(entity: object) {
  return (
    (entity as { capabilities?: { spatialNavigation: boolean } }).capabilities
      ?.spatialNavigation !== false
  );
}

export function getStellarSubsystemTarget(
  descriptor: CataloguedStellarSystem,
  topology: CelestialSystemTopology,
  nodeId: string,
): CataloguedStellarSubsystem | undefined {
  const node = topology.nodes.find((n) => n.id === nodeId);
  if (node?.kind !== "barycentre") return undefined;
  const descendants = stellarTopologyDescendantIds(topology, nodeId);
  const bodies = topology.nodes.filter((n) => n.kind === "body" && descendants.has(n.id));
  return {
    ...descriptor,
    id: stellarTopologyTargetId(descriptor.id, nodeId),
    name: node.name.replace(/ barycentre$/i, ""),
    aliases: [node.name],
    sourceObjectIds: [],
    targetKind: "stellar-subsystem",
    systemId: descriptor.id,
    nodeId,
    cataloguedStarCount: bodies.filter(
      (n) =>
        n.kind === "body" &&
        ["star", "brown-dwarf", "white-dwarf", "neutron-star"].includes(n.bodyKind),
    ).length,
    cataloguedPlanetCount: bodies.filter((n) => n.kind === "body" && n.bodyKind === "planet")
      .length,
    summary: `The ${node.role === "system" ? "system" : "subsystem"} barycentre of ${descriptor.name}; a navigation reference, not a luminous object.`,
  };
}

export function stellarTopologyDescendantIds(topology: CelestialSystemTopology, nodeId: string) {
  const children = new Map<string, string[]>();
  for (const orbit of topology.orbits)
    children.set(orbit.centreId, [...(children.get(orbit.centreId) ?? []), orbit.orbiterId]);
  const descendants = new Set<string>();
  const pending = [nodeId];
  while (pending.length) {
    const id = pending.pop()!;
    if (descendants.has(id)) continue;
    descendants.add(id);
    pending.push(...(children.get(id) ?? []));
  }
  return descendants;
}

export function getStellarSourceNavigationTarget(
  system: MaterializedCataloguedStellarSystem,
  objectId: string,
) {
  const binding = system.sourceBindings?.find((candidate) => candidate.objectId === objectId);
  const node = system.topology.nodes.find((candidate) => candidate.id === binding?.nodeId);
  if (node?.kind === "body") return system.stars.find((star) => star.id === node.objectId);
  return node?.kind === "barycentre"
    ? getStellarSubsystemTarget(system.descriptor, system.topology, node.id)
    : undefined;
}

/** Cross-catalogue contradictions must not move an existing host away from its planets. */
export function getConflictingStellarSystemId(
  incoming: MaterializedCataloguedStellarSystem,
  existing: Iterable<MaterializedCataloguedStellarSystem>,
) {
  const identities = (system: MaterializedCataloguedStellarSystem) =>
    new Set([
      ...(system.landmarks ?? []).map((body) => body.id),
      ...system.stars.flatMap((star) => [
        star.id,
        ...(/^\d{10,22}$/.test(star.sourceId) ? [`gaia-catalog-${star.sourceId}`] : []),
      ]),
      ...(system.sourceBindings ?? []).map((binding) => binding.objectId),
    ]);
  const requested = identities(incoming);
  for (const system of existing) {
    if (system.descriptor.id === incoming.descriptor.id) continue;
    if ([...identities(system)].some((id) => requested.has(id))) return system.descriptor.id;
  }
  return undefined;
}

/** Radius relative to the selected node, including every nested ancestor offset. */
export function getStellarSubsystemRadiusAu(
  system: MaterializedCataloguedStellarSystem,
  nodeId: string,
) {
  const descendants = stellarTopologyDescendantIds(system.topology, nodeId);
  const distanceByNode = new Map<string, number>([[nodeId, 0]]);
  const pending = [nodeId];
  while (pending.length) {
    const centreId = pending.pop()!;
    for (const orbit of system.topology.orbits.filter(
      (o) => o.centreId === centreId && descendants.has(o.orbiterId),
    )) {
      if (distanceByNode.has(orbit.orbiterId)) continue;
      const g = orbit.geometry;
      const extent =
        g.kind === "keplerian"
          ? (g.semimajorAxisAu?.value ?? 0) * (1 + (g.eccentricity?.value ?? 0))
          : g.kind === "projected-separation"
            ? g.separationAu.value
            : 0;
      distanceByNode.set(orbit.orbiterId, distanceByNode.get(centreId)! + extent);
      pending.push(orbit.orbiterId);
    }
  }
  return Math.max(0, ...distanceByNode.values());
}

export const STELLAR_CATALOGUE_LIMITATIONS: Readonly<Record<string, string>> = {
  "incomplete-pair-measurements":
    "The source does not supply secure individual black-hole masses and adopted component positions/distances. The pair remains inspectable without fabricated physical targets.",
  "uncertain-compact-classification":
    "The compact object classification is ambiguous or model-dependent; no confirmed remnant is inferred.",
  "insufficient-spatial-geometry":
    "Orbital size, separation or the masses needed to derive it are unavailable.",
  "missing-positive-distance": "A reliable positive distance is unavailable.",
  "incomplete-or-ambiguous-hierarchy":
    "The published hierarchy is incomplete or cannot be resolved uniquely.",
  "non-unique-hierarchical-root":
    "The source does not establish one unambiguous hierarchical root.",
  "no-valid-elliptic-orbit":
    "The supplied orbit cannot be used as a supported bound elliptic solution.",
  "conflicting-existing-object-membership":
    "An existing source has conflicting catalogue component assignments.",
};
