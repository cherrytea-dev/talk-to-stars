import type { NavigatorEntity, NavigatorNode, NavigatorObjectNode } from "./navigatorTree";
import { canNavigateStellarEntity } from "../features/stellar/stellarSystemTargets";
import {
  getSolarNavigationHostId,
  SOLAR_SYSTEM_SOURCE_ID,
} from "../features/solar/solarSystemTopology";
import { SOLAR_OBJECTS_BY_ID } from "../features/solar/solarCatalog";
import { getAtlasHostName } from "../features/atlas/atlasHostChain";

// Traverse catalogue groups for browsing, but never turn a category into a flight target.
export function navigationContext(nodes: readonly NavigatorNode[], selectedId: string) {
  function locate(
    items: readonly NavigatorNode[],
    path: NavigatorObjectNode[],
  ):
    | {
        path: NavigatorObjectNode[];
        siblings: readonly NavigatorNode[];
      }
    | undefined {
    for (const node of items) {
      if (node.kind === "object" && node.entity.id === selectedId)
        return { path: [...path, node], siblings: items };
      if (!node.children.length) continue;
      const match = locate(node.children, node.kind === "object" ? [...path, node] : path);
      if (match) return match;
    }
  }

  const match = locate(nodes, []);
  const path = match?.path ?? [];
  const route = new Map<string, string>();
  if (SOLAR_OBJECTS_BY_ID.has(selectedId) && selectedId !== SOLAR_SYSTEM_SOURCE_ID) {
    route.set(SOLAR_SYSTEM_SOURCE_ID, getAtlasHostName(SOLAR_SYSTEM_SOURCE_ID));
    const hostId = getSolarNavigationHostId(selectedId);
    const host = hostId && SOLAR_OBJECTS_BY_ID.get(hostId);
    if (host && host.id !== selectedId && host.id !== SOLAR_SYSTEM_SOURCE_ID)
      route.set(host.id, host.name);
  }
  for (const { entity, label } of path.slice(0, -1)) {
    if (canNavigateStellarEntity(entity)) route.set(entity.id, label);
  }
  const related = new Map<string, NavigatorEntity>();
  function collect(items: readonly NavigatorNode[]) {
    for (const node of items) {
      if (node.kind === "group") collect(node.children);
      else if (node.entity.id !== selectedId && canNavigateStellarEntity(node.entity))
        related.set(node.entity.id, node.entity);
    }
  }
  const current = path.at(-1);
  if (selectedId === SOLAR_SYSTEM_SOURCE_ID) {
    for (const body of SOLAR_OBJECTS_BY_ID.values()) {
      if (body.type === "planet" || body.type === "dwarf-planet") related.set(body.id, body);
    }
  } else if (current?.children.length) collect(current.children);
  else if (current?.entity && match) {
    const parent = path.at(-2);
    collect(parent?.children ?? match.siblings);
  }
  return { route: [...route], related: [...related.values()] };
}
