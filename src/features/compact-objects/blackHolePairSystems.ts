import { BLACK_HOLES_BY_ID } from "../cosmos/blackHoleCatalog";
import {
  assertValidCelestialSystemTopology,
  type CelestialSystemTopology,
} from "../celestial/celestialSystemTopology";
import { icrsDistanceToDisplayPosition, icrsSkyOffsetToWorld } from "../stellar/coordinates";
import { OBSERVED_PAIR_LANDMARKS_BY_ID } from "./observedPairLandmarks";
import { AU_DISPLAY_UNITS } from "../solar/solarUnits";
import type { CataloguedTopologyOffset } from "../stellar/cataloguedTopologyMotion";
import type {
  CataloguedStellarSystem,
  CataloguedStellarStructure,
  MaterializedCataloguedStellarSystem,
} from "../stellar/cataloguedStellarSystemTypes";
import {
  BLACK_HOLE_PAIR_RECORDS,
  BLACK_HOLE_PAIRS_BY_ID,
  BLACK_HOLE_PAIR_BY_OBJECT_ID,
  type BlackHolePairRecord,
} from "./blackHolePairCatalog";

/** A static equal-distance sky projection, never an orbit or a measured 3D depth. */
function projectionFor(pair: BlackHolePairRecord) {
  if (pair.observation && pair.distanceParsecs && pair.distanceParsecs > 0) {
    const { anchor, relativeOffset } = pair.observation;
    const pcToAu = 648000 / Math.PI;
    const offset = icrsSkyOffsetToWorld(
      relativeOffset.eastMas * relativeOffset.parsecsPerMas * pcToAu,
      relativeOffset.northMas * relativeOffset.parsecsPerMas * pcToAu,
      0,
      anchor.raDegrees,
      anchor.decDegrees,
    );
    return new Map([
      [pair.components[0].id, { xAu: 0, yAu: 0, zAu: 0 }],
      [pair.components[1].id, offset],
    ]);
  }
  const primary = pair.components[0];
  const distance = pair.distanceParsecs;
  if (
    !primary.position ||
    !distance ||
    pair.components.some((c) => !c.position || !BLACK_HOLES_BY_ID.has(c.id))
  )
    return undefined;
  const anchor = icrsDistanceToDisplayPosition(
    primary.position.raDegrees,
    primary.position.decDegrees,
    distance,
  );
  return new Map(
    pair.components.map((component) => {
      const offset = icrsDistanceToDisplayPosition(
        component.position!.raDegrees,
        component.position!.decDegrees,
        distance,
      )
        .sub(anchor)
        .divideScalar(AU_DISPLAY_UNITS);
      return [component.id, { xAu: offset.x, yAu: offset.y, zAu: offset.z }] as const;
    }),
  );
}

function descriptorFor(pair: BlackHolePairRecord): CataloguedStellarSystem {
  const spatial = Boolean(projectionFor(pair));
  return {
    id: pair.id,
    name: pair.name,
    aliases: [...pair.aliases, ...pair.components.flatMap((c) => [c.name, ...c.aliases])],
    sourceLabel: pair.source.label,
    sourceUrl: pair.source.url,
    sourceObjectIds: pair.components.map((c) => c.id),
    topologySource: "observed-black-hole-pairs",
    cataloguedStarCount: 0,
    cataloguedCompactObjectCount: pair.components.length,
    cataloguedPlanetCount: 0,
    summary: pair.note,
    representation:
      "Published electromagnetic component evidence. The observed sky projection is held static at a shared adopted host distance; unknown depth, two-body binding and orbital phase are not reconstructed. Host galaxy surfaces and nuclear star clusters are not rendered.",
    capabilities: {
      spatialNavigation: spatial,
      topology: "partial",
      reasons: spatial ? [] : ["incomplete-pair-measurements"],
    },
  };
}

export const BLACK_HOLE_PAIR_SYSTEMS = BLACK_HOLE_PAIR_RECORDS.map(descriptorFor);
const descriptors = new Map(BLACK_HOLE_PAIR_SYSTEMS.map((d) => [d.id, d]));

function topologyFor(pair: BlackHolePairRecord): CelestialSystemTopology {
  const primary = pair.components[0];
  const projection = projectionFor(pair);
  const topology: CelestialSystemTopology = {
    schemaVersion: 1,
    id: pair.id,
    name: pair.name,
    rootNodeId: primary.id,
    spatialAnchor: {
      address: { systemId: pair.id, nodeId: primary.id },
      basis: primary.position ? "real" : "illustrative",
      sourceId: pair.source.id,
    },
    completeness: "partial",
    nodes: pair.components.map((c) => ({
      id: c.id,
      kind: "body",
      name: c.name,
      bodyKind: c.confidence === "secure" ? "black-hole" : "unknown",
      objectId: c.id,
    })),
    orbits: pair.components.slice(1).map((c) => {
      const offset = projection?.get(c.id);
      return {
        id: `${c.id}:separation`,
        centreId: primary.id,
        orbiterId: c.id,
        binding: pair.binding,
        basis: "real",
        sourceId: pair.source.id,
        geometry: {
          kind: "projected-separation",
          separationAu: {
            value: offset
              ? Math.hypot(offset.xAu, offset.yAu, offset.zAu)
              : (pair.publishedSeparationParsecs * 648000) / Math.PI,
            basis: offset ? "modelled" : "real",
            sourceId: pair.source.id,
          },
        },
      };
    }),
  };
  assertValidCelestialSystemTopology(topology);
  return topology;
}

export function searchBlackHolePairSystems(query: string, limit = 40) {
  const q = query.trim().toLowerCase();
  return q.length < 2 || limit <= 0
    ? []
    : BLACK_HOLE_PAIR_SYSTEMS.filter((s) =>
        [s.id, s.name, ...s.aliases, ...(s.sourceObjectIds ?? [])].some((name) =>
          name.toLowerCase().includes(q),
        ),
      ).slice(0, limit);
}

export function getBlackHolePairForObject(id: string) {
  const pair = BLACK_HOLE_PAIR_BY_OBJECT_ID.get(id);
  return pair ? descriptors.get(pair.id) : undefined;
}

export function getBlackHolePairDescriptor(id: string): CataloguedStellarSystem | undefined {
  const descriptor = descriptors.get(id);
  if (descriptor) return descriptor;
  // Physical components keep their own landmark navigation; unsupported cores are inspection-only.
  if (BLACK_HOLES_BY_ID.has(id) || OBSERVED_PAIR_LANDMARKS_BY_ID.has(id)) return undefined;
  const pair = BLACK_HOLE_PAIR_BY_OBJECT_ID.get(id);
  const component = pair?.components.find((c) => c.id === id);
  return pair && component
    ? {
        ...descriptors.get(pair.id)!,
        id,
        name: component.name,
        aliases: component.aliases,
        sourceObjectIds: [],
        cataloguedCompactObjectCount: 1,
        capabilities: {
          spatialNavigation: false,
          topology: "partial",
          reasons: ["incomplete-pair-measurements"],
        },
      }
    : undefined;
}

export function getBlackHolePairStructure(id: string): CataloguedStellarStructure | undefined {
  const pair = BLACK_HOLE_PAIRS_BY_ID.get(id) ?? BLACK_HOLE_PAIR_BY_OBJECT_ID.get(id);
  if (!pair) return undefined;
  const component = pair.components.find((c) => c.id === id);
  const descriptor = descriptors.get(id) ?? getBlackHolePairDescriptor(id);
  if (!descriptor) return undefined;
  return {
    descriptor,
    topology: component ? undefined : topologyFor(pair),
    components: (component ? [component] : pair.components).map((c) => ({
      id: c.id,
      name: c.name,
      label: `${c.confidence} black-hole identification`,
      kind: "body",
    })),
    relations: component
      ? []
      : pair.components.slice(1).map((c) => ({
          parent: pair.components[0].id,
          primary: pair.components[0].id,
          secondary: c.id,
        })),
    facts: [
      { label: "Association", value: `${pair.association}; two-body binding: ${pair.binding}` },
      {
        label: "Published projected separation",
        value: `Approximately ${pair.publishedSeparationParsecs} pc; not a semimajor axis`,
      },
      { label: "Source extraction", value: `${pair.source.label}; ${pair.source.locator}` },
      ...pair.components.map((c) => ({
        label: c.name,
        value: c.mass?.note ?? "Individual mass not adopted; candidate identification",
      })),
    ],
  };
}

export function materializeBlackHolePairSystem(
  id: string,
): MaterializedCataloguedStellarSystem | undefined {
  const pair = BLACK_HOLE_PAIRS_BY_ID.get(id);
  if (!pair) return undefined;
  const offsets = projectionFor(pair);
  if (!offsets) return undefined;
  const anchor = pair.components[0].position ?? pair.observation!.anchor;
  return {
    descriptor: descriptors.get(id)!,
    topology: topologyFor(pair),
    stars: [],
    planets: [],
    landmarks: pair.components.map(
      (c) => (BLACK_HOLES_BY_ID.get(c.id) ?? OBSERVED_PAIR_LANDMARKS_BY_ID.get(c.id))!,
    ),
    anchorPosition: { ...anchor, distanceParsecs: pair.distanceParsecs! },
    preservePhysicalLayout: true,
    evaluateOffsets: (): ReadonlyMap<string, CataloguedTopologyOffset> => offsets,
  };
}
