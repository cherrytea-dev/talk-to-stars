import { exomoonTargetKind } from "../features/stellar/exomoonCatalog";
import { NEARBY_WHITE_DWARF_IDS } from "../features/stellar/nearbyDwarfObjects";
import {
  buildNavigatorTree,
  searchNavigatorTree,
  normalizeNavigatorSearch,
  type CatalogScope,
  type NavigatorEntity,
  type NavigatorNode,
  type NavigatorSearchResult,
} from "./navigatorTree";

export interface GlobalNavigatorSearchResult extends NavigatorSearchResult {
  scope: CatalogScope;
}

const SEARCH_SCOPES: readonly CatalogScope[] = [
  "solar",
  "stellar",
  "milky-way",
  "galaxy",
  "local-volume",
  "cluster-scale",
  "supercluster-basin",
  "constellations",
];

/** Reuse catalogue trees and aliases without materializing objects or moving the camera. */
export function buildGlobalNavigatorSearchTree(
  ...args: Parameters<typeof buildNavigatorTree>
): readonly NavigatorNode[] {
  const [, , remoteStars, stellarSystemId, discovered, systems, materialized, galaxyId] = args;
  return [
    ...SEARCH_SCOPES.flatMap((scope) =>
      buildNavigatorTree(
        scope,
        "all",
        remoteStars,
        stellarSystemId,
        discovered,
        systems,
        materialized,
        galaxyId,
      ),
    ),
    // A flight to another host must not make the Solar System or Milky Way unsearchable.
    ...(stellarSystemId && stellarSystemId !== "sun" ? buildNavigatorTree("solar", "all") : []),
    ...(discovered || (galaxyId && galaxyId !== "milky-way")
      ? buildNavigatorTree("milky-way", "all", remoteStars)
      : []),
  ];
}

export function searchGlobalNavigatorTree(
  nodes: readonly NavigatorNode[],
  query: string,
  includeAll = false,
): readonly GlobalNavigatorSearchResult[] {
  const normalized = normalizeNavigatorSearch(query);
  const unique = new Map<string, GlobalNavigatorSearchResult>();
  const matches = searchNavigatorTree(nodes, query, includeAll);
  const unresolvedAliases = new Set(
    matches.flatMap(({ node }) =>
      "sourceObjectIds" in node.entity
        ? (node.entity.sourceObjectIds ?? [])
            .filter((id) => id !== node.entity.id)
            .map((id) => `${id}\n${node.label}`)
        : [],
    ),
  );
  for (const result of matches) {
    // A named system can also occur as an unresolved HIP/Gaia source in a
    // constellation or galaxy tree. Collapse only an explicit identity binding
    // with the same label; separately named component stars remain searchable.
    if (unresolvedAliases.has(`${result.node.entity.id}\n${result.node.label}`)) continue;
    // IDs are namespaced by the owning tree; never infer scope from entity type.
    const scope = result.node.id.split(":", 1)[0] as CatalogScope;
    if (!unique.has(result.node.entity.id)) unique.set(result.node.entity.id, { ...result, scope });
  }
  return [...unique.values()].sort(
    (a, b) =>
      Number(normalizeNavigatorSearch(b.node.label) === normalized) -
      Number(normalizeNavigatorSearch(a.node.label) === normalized),
  );
}

/** Human-facing kinds are explicit; catalogue provenance remains separate. */
export function getNavigatorEntityTypeLabel(entity: NavigatorEntity): string {
  const kind = exomoonTargetKind(entity.id);
  if (kind) return kind;
  if ("targetType" in entity) return "Constellation";
  if ("sourceId" in entity) {
    if (entity.bodyKind === "brown-dwarf") return "Brown dwarf";
    if (entity.bodyKind === "white-dwarf" || NEARBY_WHITE_DWARF_IDS.has(entity.id))
      return "White dwarf";
    return "neutronStar" in entity && entity.neutronStar ? "Neutron star" : "Star";
  }
  if ("semimajorAxisAu" in entity) return "Planet";
  if ("sourceLabel" in entity) {
    if ("cataloguedCompactObjectCount" in entity) return "Compact-object system";
    if ("targetKind" in entity && entity.targetKind === "stellar-subsystem")
      return "Stellar subsystem";
    if ("topologySource" in entity && entity.topologySource === "atnf") return "Neutron star";
    return "Stellar system";
  }
  if ("landmarkType" in entity) {
    const kinds = {
      "black-hole": "Black hole",
      "radio-complex": "Radio complex",
      "radio-core": "Radio core · black-hole candidate",
      "supernova-remnant": "Supernova remnant",
    };
    return kinds[entity.landmarkType];
  }
  if ("structureType" in entity) return "Galaxy cluster";
  if ("morphology" in entity || "catalogueRecordId" in entity) return "Galaxy";
  if ("entityType" in entity)
    return entity.entityType === "supercluster-basin" ? "Supercluster basin" : "Flow attractor";
  const kinds = {
    star: "Star",
    planet: "Planet",
    moon: "Moon · natural satellite",
    "dwarf-planet": "Dwarf planet",
    comet: "Comet",
    asteroid: "Asteroid",
    "trans-neptunian": "Trans-Neptunian object",
    spacecraft: "Spacecraft",
    "derived-boundary": "Derived boundary",
    "inferred-region": "Inferred region",
  };
  return kinds[entity.type];
}
