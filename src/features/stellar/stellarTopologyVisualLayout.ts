import type {
  CelestialSystemTopology,
  SystemOrbitRelation,
  SystemTopologyNode,
} from "../celestial/celestialSystemTopology";
import type { CataloguedTopologyOffset } from "./cataloguedTopologyMotion";

const ROOT_PLANETARY_MINIMUM_OUTER_RADIUS_AU = 0.25;
const NESTED_SUBSYSTEM_PARENT_RADIUS_FRACTION = 0.4;

export interface StellarTopologyVisualLayout {
  offsets: ReadonlyMap<string, CataloguedTopologyOffset>;
  orbitScales: ReadonlyMap<string, number>;
}

/**
 * Produces a stable, camera-independent Visual-mode layout for a stellar topology.
 *
 * Root stellar architecture stays physical. Planet groups and nested stellar
 * subsystems share one scale per centre, so their relative orbital proportions
 * remain intact while otherwise microscopic structure becomes readable.
 */
export function getStellarTopologyVisualLayout(
  topology: CelestialSystemTopology,
  physicalOffsets: ReadonlyMap<string, CataloguedTopologyOffset>,
): StellarTopologyVisualLayout {
  const nodesById = new Map(topology.nodes.map((node) => [node.id, node]));
  const orbitByOrbiterId = new Map(topology.orbits.map((orbit) => [orbit.orbiterId, orbit]));
  const orbitScales = getOrbitScales(topology, nodesById, orbitByOrbiterId, physicalOffsets);
  const offsets = new Map<string, CataloguedTopologyOffset>();
  const pending = new Set<string>();

  const resolve = (nodeId: string): CataloguedTopologyOffset => {
    const existing = offsets.get(nodeId);
    if (existing) return existing;
    const physical = physicalOffsets.get(nodeId) ?? ZERO_OFFSET;
    const orbit = orbitByOrbiterId.get(nodeId);
    if (!orbit || pending.has(nodeId)) {
      offsets.set(nodeId, physical);
      return physical;
    }

    pending.add(nodeId);
    const physicalCentre = physicalOffsets.get(orbit.centreId) ?? ZERO_OFFSET;
    const visualCentre = resolve(orbit.centreId);
    const scale = orbitScales.get(orbit.id) ?? 1;
    const visual = {
      xAu: visualCentre.xAu + (physical.xAu - physicalCentre.xAu) * scale,
      yAu: visualCentre.yAu + (physical.yAu - physicalCentre.yAu) * scale,
      zAu: visualCentre.zAu + (physical.zAu - physicalCentre.zAu) * scale,
    };
    pending.delete(nodeId);
    offsets.set(nodeId, visual);
    return visual;
  };

  for (const node of topology.nodes) resolve(node.id);
  return { offsets, orbitScales };
}

function getOrbitScales(
  topology: CelestialSystemTopology,
  nodesById: ReadonlyMap<string, SystemTopologyNode>,
  orbitByOrbiterId: ReadonlyMap<string, SystemOrbitRelation>,
  physicalOffsets: ReadonlyMap<string, CataloguedTopologyOffset>,
) {
  const groups = new Map<string, SystemOrbitRelation[]>();
  for (const orbit of topology.orbits) {
    const family = getOrbitFamily(nodesById.get(orbit.orbiterId));
    const key = `${orbit.centreId}:${family}`;
    const group = groups.get(key) ?? [];
    group.push(orbit);
    groups.set(key, group);
  }

  const scales = new Map<string, number>();
  for (const group of groups.values()) {
    const first = group[0];
    if (!first) continue;
    const family = getOrbitFamily(nodesById.get(first.orbiterId));
    const physicalOuterRadius = Math.max(
      ...group.map((orbit) => getOrbitRadiusAu(orbit, physicalOffsets)),
    );
    const parentOrbit = orbitByOrbiterId.get(first.centreId);
    const parentRadius = parentOrbit ? getOrbitRadiusAu(parentOrbit, physicalOffsets) : undefined;
    const targetOuterRadius =
      parentRadius !== undefined && parentRadius > 0
        ? parentRadius * NESTED_SUBSYSTEM_PARENT_RADIUS_FRACTION
        : family === "planetary"
          ? ROOT_PLANETARY_MINIMUM_OUTER_RADIUS_AU
          : 0;
    const scale =
      physicalOuterRadius > 0 ? Math.max(1, targetOuterRadius / physicalOuterRadius) : 1;
    for (const orbit of group) scales.set(orbit.id, scale);
  }
  return scales;
}

function getOrbitFamily(node: SystemTopologyNode | undefined) {
  return node?.kind === "body" &&
    ["planet", "dwarf-planet", "moon", "minor-body"].includes(node.bodyKind)
    ? "planetary"
    : "stellar";
}

function getOrbitRadiusAu(
  orbit: SystemOrbitRelation,
  physicalOffsets: ReadonlyMap<string, CataloguedTopologyOffset>,
) {
  if (orbit.geometry.kind === "keplerian") {
    const semimajor = orbit.geometry.semimajorAxisAu?.value;
    if (semimajor !== undefined && semimajor > 0) return semimajor;
  }
  if (orbit.geometry.kind === "projected-separation") {
    return orbit.geometry.separationAu.value;
  }
  const orbiter = physicalOffsets.get(orbit.orbiterId);
  const centre = physicalOffsets.get(orbit.centreId);
  if (!orbiter || !centre) return 0;
  return Math.hypot(orbiter.xAu - centre.xAu, orbiter.yAu - centre.yAu, orbiter.zAu - centre.zAu);
}

const ZERO_OFFSET: CataloguedTopologyOffset = Object.freeze({ xAu: 0, yAu: 0, zAu: 0 });
