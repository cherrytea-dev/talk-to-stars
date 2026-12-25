import { EXOMOON_SYSTEMS, exomoonTargetKind } from "../features/stellar/exomoonCatalog";
import { QUASAR_HOST } from "../features/extragalactic/quasarHost";
import type { CatalogObject } from "./types";
import {
  NEUTRON_STAR_SYSTEMS,
  NEUTRON_STAR_SYSTEMS_BY_ID,
} from "../features/neutron-stars/neutronStarCatalog";
import { getCataloguedStellarSystemDescriptor } from "../features/stellar/cataloguedStellarSystem";
import { NEARBY_DWARF_SYSTEMS } from "../features/stellar/nearbyDwarfCatalog";
import { NEARBY_DWARF_RECORDS } from "../features/stellar/nearbyDwarfObjects";
import {
  CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID,
  CONSTELLATION_NAVIGATION_TARGETS,
  CONSTELLATION_SKY_FIGURES,
  type ConstellationNavigationTarget,
} from "../features/cosmos/constellationSkyFigures";
import { GALACTIC_LANDMARKS, type GalacticLandmark } from "../features/cosmos/galacticLandmarks";
import {
  BLACK_HOLES_BY_ID,
  getBlackHolesForGalaxy,
  getBlackHoleForSystem,
} from "../features/cosmos/blackHoleCatalog";
import { LOCAL_GROUP_OBJECTS_BY_ID, type GalaxyObject } from "../features/cosmos/localGroupCatalog";
import { LOCAL_VOLUME_GALAXIES } from "../features/extragalactic/localVolumeRuntimeCatalog";
import {
  CLUSTER_SCALE_GALAXIES,
  CLUSTER_SCALE_STRUCTURES,
  type ClusterScaleStructure,
} from "../features/extragalactic/clusterScaleCatalog";
import {
  GREAT_ATTRACTOR,
  LANIAKEA,
  type SuperclusterBasinNavigatorEntity,
} from "../features/cosmology/superclusterBasinCatalog";
import {
  LOCAL_GROUP_RUNTIME_CATALOGUE,
  type LocalGroupRuntimeCatalogueEntry,
} from "../features/extragalactic/localGroupRuntimeCatalogue";
import { MEOWSA_SYSTEM } from "../features/fictional/meowsaSystem";
import { getGalacticCentreSystemForObject } from "../features/galactic-centre/galacticCentreSystems";
import {
  getCurrentStellarSystemForObject,
  getCurrentSystemPlanets,
  getCurrentSystemStars,
  getCurrentSystemExomoons,
  isPlanetarySystemRoot,
} from "../features/celestial/currentCelestialSystemSelectors";
import { SOLAR_OBJECTS } from "../features/solar/solarCatalog";
import { DWARF_PLANET_CANDIDATE_IDS } from "../features/solar/minorOrbitCatalog";
import { isMajorSatellite } from "../features/solar/satelliteCatalog";
import { getSolarNavigationHostId } from "../features/solar/solarSystemTopology";
import {
  STELLAR_OBJECTS,
  STELLAR_OBJECTS_BY_ID,
  type StellarObject,
} from "../features/stellar/stellarCatalog";
import {
  KNOWN_STELLAR_SYSTEMS_BY_ID,
  KNOWN_STELLAR_SYSTEMS,
  type ExoplanetObject,
  type KnownStellarSystem,
} from "../features/stellar/stellarSystemCatalog";
import { getStellarSubsystemTarget } from "../features/stellar/stellarSystemTargets";
import type {
  CataloguedStellarSystem,
  MaterializedCataloguedStellarSystem,
} from "../features/stellar/cataloguedStellarSystemTypes";

export type CatalogScope =
  | "solar"
  | "stellar"
  | "constellations"
  | "milky-way"
  | "galaxy"
  | "local-volume"
  | "cluster-scale"
  | "supercluster-basin";
export type CatalogMode = "key" | "all";
export type NavigatorEntity =
  | CatalogObject
  | StellarObject
  | ExoplanetObject
  | KnownStellarSystem
  | CataloguedStellarSystem
  | GalacticLandmark
  | GalaxyObject
  | ClusterScaleStructure
  | SuperclusterBasinNavigatorEntity
  | LocalGroupRuntimeCatalogueEntry
  | ConstellationNavigationTarget;

export interface NavigatorGroupNode {
  id: string;
  kind: "group";
  label: string;
  children: readonly NavigatorNode[];
}

export interface NavigatorObjectNode {
  id: string;
  kind: "object";
  label: string;
  entity: NavigatorEntity;
  /** Search-only aliases may omit members already exposed as child rows. */
  searchAliases?: readonly string[];
  children: readonly NavigatorNode[];
}

export type NavigatorNode = NavigatorGroupNode | NavigatorObjectNode;

export interface NavigatorTreeRow {
  node: NavigatorNode;
  depth: number;
  parentId: string | null;
  breadcrumb: readonly string[];
}

export interface NavigatorSearchResult {
  node: NavigatorObjectNode;
  breadcrumb: readonly string[];
  ancestorIds: readonly string[];
}

export interface FlattenNavigatorTreeOptions {
  compactSingletonGroups?: boolean;
}

const SOLAR_KEY_IDS = new Set([
  "sun",
  "mercury",
  "venus",
  "earth",
  "moon",
  "mars",
  "jupiter",
  "io",
  "europa",
  "ganymede",
  "callisto",
  "saturn",
  "titan",
  "uranus",
  "neptune",
  "triton",
  "ceres",
  "67p",
  "halley",
  "encke",
  "hale-bopp",
  "neowise",
  "3i-atlas",
  "pluto",
  "charon",
  "voyager-1",
  "voyager-2",
  "pioneer-10",
  "pioneer-11",
  "new-horizons",
  "bepicolombo",
  "oort-inner-edge",
]);

export function buildNavigatorTree(
  scope: CatalogScope,
  mode: CatalogMode,
  remoteStars: readonly StellarObject[] = [],
  stellarSystemId = "sun",
  meowsaDiscoveryAvailable = false,
  cataloguedSystems: readonly CataloguedStellarSystem[] = [],
  materializedSystems: readonly MaterializedCataloguedStellarSystem[] = [],
  galaxyId = "milky-way",
): readonly NavigatorNode[] {
  const structure = GALACTIC_LANDMARKS.find(
    (entry) => entry.id === stellarSystemId && entry.landmarkType === "supernova-remnant",
  );
  if (structure && (scope === "solar" || scope === "stellar")) {
    return [
      groupNode(scope, "root", `${structure.name} · Remnant structure`, [
        objectNode(scope, structure),
      ]),
    ];
  }
  if (scope === "solar") {
    const loaded = materializedSystems.find(({ descriptor }) => descriptor.id === stellarSystemId);
    if (loaded) return buildMaterializedStellarSystemTree(loaded);
    const blackHole = getBlackHoleForSystem(stellarSystemId);
    if (blackHole && blackHole.id !== "sagittarius-a-star")
      return [groupNode("solar", "root", blackHole.name, [objectNode("solar", blackHole)])];
    const stellarSystem = KNOWN_STELLAR_SYSTEMS_BY_ID.get(stellarSystemId);
    const materialized = materializedSystems.find(
      ({ descriptor }) => descriptor.id === stellarSystemId,
    );
    if (stellarSystem) return buildKnownStellarSystemTree(stellarSystem, materialized);
    return materialized ? buildMaterializedStellarSystemTree(materialized) : buildSolarTree(mode);
  }
  if (scope === "stellar") {
    return buildStellarTree(mode, remoteStars, cataloguedSystems, materializedSystems);
  }
  if (scope === "constellations") return buildConstellationTree();
  if (scope === "milky-way") {
    return buildGalaxyTree(mode, remoteStars, meowsaDiscoveryAvailable, galaxyId);
  }
  if (scope === "galaxy") return buildLocalGroupTree();
  if (scope === "local-volume") return buildLocalVolumeTree();
  if (scope === "cluster-scale") return buildClusterScaleTree();
  return buildSuperclusterBasinTree();
}

function buildSuperclusterBasinTree(): readonly NavigatorNode[] {
  return [
    groupNode("supercluster-basin", "root", "Laniakea · CF4 basin", [
      objectNode("supercluster-basin", LANIAKEA, [
        objectNode("supercluster-basin", GREAT_ATTRACTOR),
      ]),
    ]),
  ];
}

function buildClusterScaleTree(): readonly NavigatorNode[] {
  return [
    groupNode(
      "cluster-scale",
      "root",
      "Nearby galaxy-cluster scale",
      CLUSTER_SCALE_STRUCTURES.map((cluster) => {
        const members = CLUSTER_SCALE_GALAXIES.filter((galaxy) => galaxy.clusterId === cluster.id);
        return objectNode(
          "cluster-scale",
          cluster,
          members.map((member) =>
            objectNode("cluster-scale", member, blackHoleChildren("cluster-scale", member.id)),
          ),
        );
      }),
    ),
  ];
}

function buildConstellationTree(): readonly NavigatorNode[] {
  const figuresById = new Map(CONSTELLATION_SKY_FIGURES.map((figure) => [figure.id, figure]));
  return [
    groupNode(
      "constellations",
      "root",
      "Constellations · Earth sky",
      CONSTELLATION_NAVIGATION_TARGETS.map((target) => {
        const figure = figuresById.get(target.figureId);
        const endpointIds = new Set(figure?.segments.flat() ?? []);
        const stars = [...endpointIds].flatMap((id) => {
          const entity = CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.get(id);
          return entity ? [objectNode("constellations", entity)] : [];
        });
        return objectNode("constellations", target, stars);
      }),
    ),
  ];
}

export function enrichedKnownSystemPlanets(
  systemId: string,
  materialized?: MaterializedCataloguedStellarSystem,
) {
  return [
    ...new Map(
      [...getCurrentSystemPlanets(systemId), ...(materialized?.planets ?? [])].map((planet) => [
        planet.id,
        planet,
      ]),
    ).values(),
  ];
}

function buildKnownStellarSystemTree(
  system: KnownStellarSystem,
  materialized?: MaterializedCataloguedStellarSystem,
): readonly NavigatorNode[] {
  if (isPlanetarySystemRoot(system.id)) {
    const moons = getCurrentSystemExomoons(system.id);
    return [stellarSystemRootNode(system, moons.map((moon) => objectNode("solar", moon)))];
  }
  const stars = getCurrentSystemStars(system.id).map((star) => objectNode("solar", star));
  return [
    stellarSystemRootNode(system, [
      groupNode("solar", `${system.id}:stars`, "Stars", stars),
      groupNode(
        "solar",
        `${system.id}:exoplanets`,
        "Exoplanets",
        enrichedKnownSystemPlanets(system.id, materialized).map((planet) =>
          objectNode("solar", planet),
        ),
      ),
    ]),
  ];
}

function buildMaterializedStellarSystemTree(
  materialized: MaterializedCataloguedStellarSystem,
): readonly NavigatorNode[] {
  const { descriptor, stars, planets, topology } = materialized;
  const starsById = new Map<string, NavigatorEntity>([
    ...stars.map((star) => [star.id, star] as const),
    ...(materialized.landmarks ?? []).map((body) => [body.id, body] as const),
  ]);
  const catalogueOnlyById = new Map(
    materialized.catalogueOnlyMembers?.map((member) => [member.descriptor.id, member.descriptor]),
  );
  const childrenById = new Map<string, string[]>();
  for (const orbit of topology.orbits) {
    const children = childrenById.get(orbit.centreId) ?? [];
    children.push(orbit.orbiterId);
    childrenById.set(orbit.centreId, children);
  }
  const visit = (nodeId: string): NavigatorNode[] => {
    const node = topology.nodes.find((n) => n.id === nodeId);
    if (!node) return [];
    const children = (childrenById.get(nodeId) ?? []).flatMap(visit);
    if (node.kind === "body") {
      const star = node.objectId
        ? (starsById.get(node.objectId) ?? catalogueOnlyById.get(node.objectId))
        : undefined;
      if (star) return [objectNode("solar", star, children)];
      return children;
    }
    const target = getStellarSubsystemTarget(descriptor, topology, nodeId);
    return target ? [objectNode("solar", target, children)] : children;
  };
  const stellarChildren = (childrenById.get(topology.rootNodeId) ?? []).flatMap(visit);
  const root = topology.nodes.find((n) => n.id === topology.rootNodeId);
  const rootStar =
    root?.kind === "body" && root.objectId ? starsById.get(root.objectId) : undefined;
  // A materialized member has its own searchable row. Member-name aliases
  // remain on the catalogue descriptor for discovery, not on its parent row.
  const memberNames = new Set([
    ...(materialized.catalogueOnlyMembers ?? []).flatMap((member) =>
      [member.descriptor.name, ...member.descriptor.aliases].map((name) =>
        name.toLocaleLowerCase(),
      ),
    ),
    ...topology.nodes
      .filter((node) => node.kind === "body")
      .map((node) => node.name.toLocaleLowerCase()),
    ...stars.flatMap((star) =>
      [star.name, ...star.aliases].map((name) => name.toLocaleLowerCase()),
    ),
  ]);
  const searchAliases = descriptor.aliases.filter(
    (alias) => !memberNames.has(alias.toLocaleLowerCase()),
  );
  return [
    stellarSystemRootNode(
      descriptor,
      [
        groupNode(
          "solar",
          `${descriptor.id}:stars`,
          materialized.landmarks?.length ? "Components" : "Stars",
          rootStar ? [objectNode("solar", rootStar, stellarChildren)] : stellarChildren,
        ),
        ...(planets.length
          ? [
              groupNode(
                "solar",
                `${descriptor.id}:exoplanets`,
                "Exoplanets",
                planets.map((planet) => objectNode("solar", planet)),
              ),
            ]
          : []),
      ],
      searchAliases,
    ),
  ];
}

export function flattenNavigatorTree(
  nodes: readonly NavigatorNode[],
  expandedIds: ReadonlySet<string>,
  options: FlattenNavigatorTreeOptions = {},
): readonly NavigatorTreeRow[] {
  const rows: NavigatorTreeRow[] = [];

  const visit = (
    items: readonly NavigatorNode[],
    depth: number,
    parentId: string | null,
    breadcrumb: readonly string[],
    compactGroups: boolean,
  ) => {
    for (const node of items) {
      if (
        compactGroups &&
        options.compactSingletonGroups &&
        node.kind === "group" &&
        (items.length === 1 || node.children.length === 1)
      ) {
        visit(node.children, depth, parentId, breadcrumb, true);
        continue;
      }
      const path = [...breadcrumb, node.label];
      rows.push({ node, depth, parentId, breadcrumb: path });
      if (node.children.length > 0 && expandedIds.has(node.id)) {
        visit(node.children, depth + 1, node.id, path, true);
      }
    }
  };

  visit(nodes, 1, null, [], false);
  return rows;
}

export function normalizeNavigatorSearch(text: string) {
  return text.trim().replace(/\s+/gu, " ").toLocaleLowerCase();
}

export function searchNavigatorTree(
  nodes: readonly NavigatorNode[],
  query: string,
  includeAll = false,
): readonly NavigatorSearchResult[] {
  const normalized = normalizeNavigatorSearch(query);
  if (!normalized && !includeAll) return [];

  const results: NavigatorSearchResult[] = [];
  const visit = (
    items: readonly NavigatorNode[],
    breadcrumb: readonly string[],
    ancestorIds: readonly string[],
  ) => {
    for (const node of items) {
      const path = [...breadcrumb, node.label];
      const ancestors = [...ancestorIds, node.id];
      if (
        node.kind === "object" &&
        getEntitySearchText(node.entity, node.searchAliases).includes(normalized)
      ) {
        results.push({ node, breadcrumb: path, ancestorIds: ancestorIds });
      }
      visit(node.children, path, ancestors);
    }
  };

  visit(nodes, [], []);
  return results;
}

/** Resolve an exact entity identity, including objects in collapsed branches. */
export function findNavigatorTarget(
  nodes: readonly NavigatorNode[],
  entityId: string,
  breadcrumb: readonly string[] = [],
  ancestorIds: readonly string[] = [],
): NavigatorSearchResult | undefined {
  for (const node of nodes) {
    const path = [...breadcrumb, node.label];
    if (node.kind === "object" && node.entity.id === entityId) {
      return { node, breadcrumb: path, ancestorIds };
    }
    const match = findNavigatorTarget(node.children, entityId, path, [...ancestorIds, node.id]);
    if (match) return match;
  }
  return undefined;
}

export function countNavigatorObjects(node: NavigatorNode): number {
  return (
    (node.kind === "object" ? 1 : 0) +
    node.children.reduce((total, child) => total + countNavigatorObjects(child), 0)
  );
}

export function getDefaultExpandedNavigatorIds(nodes: readonly NavigatorNode[]) {
  return new Set(nodes.map((node) => node.id));
}

function buildSolarTree(mode: CatalogMode): readonly NavigatorNode[] {
  const objects =
    mode === "key" ? SOLAR_OBJECTS.filter((object) => SOLAR_KEY_IDS.has(object.id)) : SOLAR_OBJECTS;
  const moonsFor = (parentId: string) =>
    objects.filter(
      (object) => object.type === "moon" && getSolarNavigationHostId(object.id) === parentId,
    );
  const withMoons = (object: CatalogObject): NavigatorObjectNode => {
    const moons = moonsFor(object.id);
    const majorMoons = moons.filter((moon) => isMajorSatellite(moon.id));
    const minorMoons = moons.filter((moon) => !isMajorSatellite(moon.id));
    const moonGroups = [
      majorMoons.length > 0
        ? groupNode(
            "solar",
            `${object.id}:major-moons`,
            "Major moons",
            majorMoons.map((moon) => objectNode("solar", moon)),
          )
        : undefined,
      minorMoons.length > 0
        ? groupNode(
            "solar",
            `${object.id}:minor-moons`,
            "Minor moons",
            minorMoons.map((moon) => objectNode("solar", moon)),
          )
        : undefined,
    ].filter((group): group is NavigatorGroupNode => Boolean(group));
    return objectNode("solar", object, moonGroups);
  };

  const category = (id: string, label: string, predicate: (object: CatalogObject) => boolean) =>
    groupNode("solar", id, label, objects.filter(predicate).map(withMoons));

  return [
    groupNode("solar", "root", "Solar System", [
      category("stars", "Stars", (object) => object.type === "star"),
      category("planets", "Planets", (object) => object.type === "planet"),
      category("dwarf-planets", "Dwarf planets", (object) => object.type === "dwarf-planet"),
      groupNode(
        "solar",
        "dwarf-planet-candidates",
        "Dwarf-planet candidates",
        [...DWARF_PLANET_CANDIDATE_IDS].flatMap((id) => {
          const object = objects.find((candidate) => candidate.id === id);
          return object ? [withMoons(object)] : [];
        }),
      ),
      category(
        "small-bodies",
        "Small bodies",
        (object) =>
          (object.type === "asteroid" || object.type === "trans-neptunian") &&
          !DWARF_PLANET_CANDIDATE_IDS.has(object.id),
      ),
      category("comets", "Comets", (object) => object.type === "comet"),
      category("spacecraft", "Spacerafts", (object) => object.type === "spacecraft"),
      category(
        "regions",
        "Regions & boundaries",
        (object) => object.type === "derived-boundary" || object.type === "inferred-region",
      ),
    ]),
  ];
}

function buildStellarTree(
  mode: CatalogMode,
  remoteStars: readonly StellarObject[],
  cataloguedSystems: readonly CataloguedStellarSystem[],
  materializedSystems: readonly MaterializedCataloguedStellarSystem[],
): readonly NavigatorNode[] {
  const staticStars = mode === "key" ? STELLAR_OBJECTS.slice(0, 16) : STELLAR_OBJECTS;
  const stars = uniqueById([...staticStars, ...remoteStars]);
  const boundIds = new Set([
    ...cataloguedSystems.flatMap((s) => s.sourceObjectIds ?? []),
    ...materializedSystems.flatMap((s) => [
      ...s.stars.map((star) => star.id),
      ...(s.sourceBindings ?? []).map((b) => b.objectId),
    ]),
  ]);
  const standaloneStars = stars.filter(
    (star) =>
      !star.neutronStar &&
      !getCurrentStellarSystemForObject(star.id) &&
      !boundIds.has(star.id) &&
      !NEARBY_DWARF_SYSTEMS.some((s) => s.sourceObjectIds?.includes(star.id)),
  );
  const materializedById = new Map(
    materializedSystems.map((system) => [system.descriptor.id, system]),
  );
  const systemNodes = KNOWN_STELLAR_SYSTEMS.filter((system) => !system.fictional && !isPlanetarySystemRoot(system.id)).map((system) =>
    objectNode("stellar", system, [
      groupNode(
        "stellar",
        `${system.id}:exoplanets`,
        "Exoplanets",
        enrichedKnownSystemPlanets(system.id, materializedById.get(system.id)).map((planet) =>
          objectNode("stellar", planet),
        ),
      ),
    ]),
  );
  const cataloguedSystemNodes = cataloguedSystems
    .filter(
      (system) =>
        !KNOWN_STELLAR_SYSTEMS_BY_ID.has(system.id) &&
        !NEUTRON_STAR_SYSTEMS_BY_ID.has(system.id) &&
        !NEARBY_DWARF_SYSTEMS.some((s) => s.id === system.id),
    )
    .map((system) => {
      const materialized = materializedById.get(system.id);
      return objectNode(
        "stellar",
        system,
        materialized
          ? [
              groupNode(
                "stellar",
                `${system.id}:exoplanets`,
                "Exoplanets",
                materialized.planets.map((planet) => objectNode("stellar", planet)),
              ),
            ]
          : [],
      );
    });
  const starNodes = [
    ...systemNodes,
    ...cataloguedSystemNodes,
    ...standaloneStars.map((star) => objectNode("stellar", star)),
  ];

  return [
    groupNode("stellar", "root", "Stellar neighbourhood", [
      groupNode("stellar", "catalogue-stars", "Catalogue stars", starNodes),
      groupNode(
        "stellar",
        "black-holes",
        "Stellar black holes",
        getBlackHolesForGalaxy("milky-way")
          .filter(({ id }) => id !== "sagittarius-a-star")
          .map((hole) => objectNode("stellar", hole)),
      ),
      groupNode(
        "stellar",
        "exomoon-systems",
        "Exomoon candidates",
        EXOMOON_SYSTEMS.map(({ host }) =>
          objectNode("stellar", host, getCurrentSystemExomoons(host.id).map((moon) => objectNode("stellar", moon))),
        ),
      ),
      buildNeutronStarGroup("stellar", mode),
      ...buildNearbyDwarfGroups("stellar"),
    ]),
  ];
}

function buildGalaxyTree(
  mode: CatalogMode,
  remoteStars: readonly StellarObject[],
  meowsaDiscoveryAvailable: boolean,
  galaxyId: string,
): readonly NavigatorNode[] {
  if (galaxyId !== "milky-way") {
    const holes = getBlackHolesForGalaxy(galaxyId);
    if (holes.length)
      return [
        groupNode("milky-way", "root", holes[0].blackHole.hostGalaxyName, [
          groupNode(
            "milky-way",
            "black-holes",
            "Black holes",
            holes.map((hole) => objectNode("milky-way", hole)),
          ),
        ]),
      ];
  }
  if (meowsaDiscoveryAvailable) {
    return [
      groupNode("milky-way", "root", "Andromeda Galaxy", [
        ...blackHoleChildren("milky-way", "andromeda-galaxy"),
        groupNode("milky-way", "andromeda-easter-egg", "Family easter egg", [
          objectNode("milky-way", MEOWSA_SYSTEM),
        ]),
      ]),
    ];
  }

  const stars = uniqueById([
    ...(mode === "key" ? STELLAR_OBJECTS.slice(0, 8) : STELLAR_OBJECTS),
    ...remoteStars,
  ]).filter(
    (star) =>
      !star.fictional &&
      !star.neutronStar &&
      !NEARBY_DWARF_SYSTEMS.some((s) => s.sourceObjectIds?.includes(star.id)),
  );
  return [
    groupNode("milky-way", "root", "Milky Way", [
      groupNode(
        "milky-way",
        "galactic-centre",
        "Galactic centre",
        GALACTIC_LANDMARKS.filter((landmark) => landmark.landmarkType !== "supernova-remnant").map(
          (landmark) => {
            const system = getGalacticCentreSystemForObject(landmark.id);
            return objectNode(
              "milky-way",
              BLACK_HOLES_BY_ID.get(landmark.id) ?? landmark,
              system ? [objectNode("milky-way", system)] : [],
            );
          },
        ),
      ),
      groupNode(
        "milky-way",
        "catalogue-stars",
        "Catalogue stars",
        stars.map((star) => objectNode("milky-way", star)),
      ),
      groupNode(
        "milky-way",
        "nebulae",
        "Nebulae & supernova remnants",
        GALACTIC_LANDMARKS.filter((landmark) => landmark.landmarkType === "supernova-remnant").map(
          (landmark) => objectNode("milky-way", landmark),
        ),
      ),
      groupNode(
        "milky-way",
        "black-holes",
        "Stellar black holes",
        getBlackHolesForGalaxy("milky-way")
          .filter(({ id }) => id !== "sagittarius-a-star")
          .map((hole) => objectNode("milky-way", hole)),
      ),
      groupNode("milky-way", "regions", "Regions", []),
      buildNeutronStarGroup("milky-way", mode),
      ...buildNearbyDwarfGroups("milky-way"),
    ]),
  ];
}

function buildNearbyDwarfGroups(scope: CatalogScope) {
  return ["brown-dwarf", "white-dwarf"].map((kind) => {
    const records = NEARBY_DWARF_RECORDS.filter((r) => r.bodyKind === kind);
    return groupNode(
      scope,
      `${kind}-pilot`,
      `${kind === "brown-dwarf" ? "Brown" : "White"} dwarfs · nearby pilot (${records.length})`,
      records.map((r) => {
        const descriptor = getCataloguedStellarSystemDescriptor(r.systemId)!;
        const component = STELLAR_OBJECTS_BY_ID.get(r.id);
        if (!component || (r.componentCount > 1 && !r.existingSystem))
          return objectNode(scope, descriptor);
        const body = objectNode(scope, component);
        if (r.existingSystem) return objectNode(scope, descriptor, [body]);
        return { ...body, searchAliases: [...(component.aliases ?? []), ...descriptor.aliases] };
      }),
    );
  });
}

function buildNeutronStarGroup(scope: CatalogScope, mode: CatalogMode) {
  const featured = new Set([
    "Crab Pulsar",
    "Vela Pulsar",
    "Geminga",
    "Nearby millisecond pulsar",
    "Terzan 5ad",
    "Lich",
    "First discovered pulsar",
  ]);
  const systems =
    mode === "all"
      ? NEUTRON_STAR_SYSTEMS
      : NEUTRON_STAR_SYSTEMS.filter((s) => featured.has(s.name));
  return groupNode(
    scope,
    "neutron-stars",
    `Neutron stars · ATNF (${NEUTRON_STAR_SYSTEMS.length})`,
    systems.map((s) => objectNode(scope, getCataloguedStellarSystemDescriptor(s.id) ?? s)),
  );
}

function buildLocalGroupTree(): readonly NavigatorNode[] {
  return [
    groupNode("galaxy", "root", "Local Group", [...buildLocalGroupCatalogueGroups("galaxy")]),
    groupNode("galaxy", "active-galaxies", "Distant active galaxies", [
      objectNode("galaxy", QUASAR_HOST),
    ]),
  ];
}

function buildLocalVolumeTree(): readonly NavigatorNode[] {
  const families = new Map<string, GalaxyObject[]>();
  for (const galaxy of LOCAL_VOLUME_GALAXIES) {
    const family = families.get(galaxy.familyLabel) ?? [];
    family.push(galaxy);
    families.set(galaxy.familyLabel, family);
  }
  return [
    groupNode("local-volume", "root", "Local Volume · ≤ 8 Mpc", [
      groupNode(
        "local-volume",
        "local-group",
        "Local Group",
        buildLocalGroupCatalogueGroups("local-volume"),
      ),
      ...[...families].map(([label, galaxies]) =>
        groupNode(
          "local-volume",
          label.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          label,
          galaxies.map((galaxy) =>
            objectNode("local-volume", galaxy, blackHoleChildren("local-volume", galaxy.id)),
          ),
        ),
      ),
    ]),
  ];
}

function buildLocalGroupCatalogueGroups(scope: "galaxy" | "local-volume") {
  const subgroup = (id: LocalGroupRuntimeCatalogueEntry["subgroup"]) =>
    LOCAL_GROUP_RUNTIME_CATALOGUE.filter((entry) => entry.subgroup === id).map((entry) =>
      objectNode(
        scope,
        LOCAL_GROUP_OBJECTS_BY_ID.get(entry.id) ?? entry,
        blackHoleChildren(scope, entry.id),
      ),
    );
  return [
    groupNode(scope, "milky-way-subgroup", "Milky Way subgroup", subgroup("milky-way")),
    groupNode(scope, "andromeda-subgroup", "Andromeda subgroup", subgroup("andromeda")),
    groupNode(
      scope,
      "local-group-field",
      "Local Group field & nearby neighbours",
      subgroup("rest"),
    ),
  ];
}

function blackHoleChildren(scope: CatalogScope, galaxyId: string): readonly NavigatorNode[] {
  const holes = getBlackHolesForGalaxy(galaxyId);
  return holes.length
    ? [
        groupNode(
          scope,
          `${galaxyId}:black-holes`,
          "Black holes",
          holes.map((hole) => objectNode(scope, hole)),
        ),
      ]
    : [];
}

function stellarSystemRootNode(
  system: KnownStellarSystem | CataloguedStellarSystem,
  children: readonly NavigatorNode[],
  searchAliases?: readonly string[],
): NavigatorObjectNode {
  // Keep the stable root ID used by scope changes and restored expansion state.
  return {
    ...objectNode("solar", system, children),
    id: "solar:group:root",
    ...(searchAliases ? { searchAliases } : {}),
  };
}

function objectNode(
  scope: CatalogScope,
  entity: NavigatorEntity,
  children: readonly NavigatorNode[] = [],
): NavigatorObjectNode {
  return {
    id: `${scope}:object:${entity.id}`,
    kind: "object",
    label: entity.name,
    entity,
    children,
  };
}

function groupNode(
  scope: CatalogScope,
  id: string,
  label: string,
  children: readonly NavigatorNode[],
): NavigatorGroupNode {
  return { id: `${scope}:group:${id}`, kind: "group", label, children };
}

function uniqueById<T extends { id: string }>(items: readonly T[]): T[] {
  return [...new Map(items.map((item) => [item.id, item])).values()];
}

function getEntitySearchText(entity: NavigatorEntity, aliases = entity.aliases) {
  const kind = exomoonTargetKind(entity.id);
  if (kind) return normalizeNavigatorSearch([entity.name, ...aliases, kind].join(" "));
  const details =
    "fictional" in entity && entity.fictional
      ? ["fictional", "easter egg", "пасхалка", "андромеда"]
      : "targetType" in entity
        ? [
            entity.abbreviation,
            "constellation",
            "созвездие",
            "asterism",
            "line figure",
            "Earth sky",
          ]
        : "sourceId" in entity
          ? [entity.designation, entity.sourceId, "Gaia DR3"]
          : "semimajorAxisAu" in entity
            ? ["confirmed exoplanet", entity.hostName]
            : "sourceLabel" in entity
              ? [
                  "stellar system",
                  "multiple star",
                  ...getCurrentSystemStars(entity.id).map((star) => star.name),
                ]
              : "landmarkType" in entity
                ? [
                    entity.landmarkType,
                    ...(entity.blackHole
                      ? [
                          "black hole",
                          "чёрная дыра",
                          "черная дыра",
                          entity.blackHole.hostGalaxyName,
                          entity.blackHole.activity,
                          entity.blackHole.companion ?? "",
                        ]
                      : []),
                    entity.landmarkType === "supernova-remnant"
                      ? "nebula supernova remnant туманность остаток сверхновой"
                      : (entity.blackHole?.hostGalaxyName ?? "Galactic centre"),
                  ]
                : "structureType" in entity
                  ? [entity.structureType, "galaxy cluster", "catalogue member footprint"]
                  : "entityType" in entity
                    ? [entity.entityType, entity.representation, entity.status]
                    : "catalogueRecordId" in entity
                      ? [
                          entity.catalogueMorphology ?? "unknown morphology",
                          entity.morphologyFamily,
                          entity.subgroup,
                          entity.association,
                          entity.provenance.catalogue,
                        ]
                      : "morphology" in entity
                        ? [entity.morphology]
                        : [entity.type];
  return normalizeNavigatorSearch([entity.name, ...aliases, ...details].join(" "));
}
