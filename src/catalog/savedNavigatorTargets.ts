import { savedPlanetMeta } from "../features/query/systemPlanetCounts";
import type { CatalogScope } from "./navigatorTree";

export const SAVED_NAVIGATOR_TARGETS_STORAGE_KEY = "space-travel:navigator-saved-targets:v1";

const CATALOG_SCOPES = new Set<CatalogScope>([
  "solar",
  "stellar",
  "constellations",
  "milky-way",
  "galaxy",
  "local-volume",
  "cluster-scale",
  "supercluster-basin",
]);

export interface SavedNavigatorTarget {
  id: string;
  scope: CatalogScope;
  label: string;
  meta: string;
  color: string;
  breadcrumb: readonly string[];
  sourceId?: string;
  catalogSystemId?: string;
  spatialNavigation?: boolean;
  savedAt: number;
}

export function loadSavedNavigatorTargets(
  storage: Pick<Storage, "getItem">,
): SavedNavigatorTarget[] {
  try {
    return decodeSavedNavigatorTargets(storage.getItem(SAVED_NAVIGATOR_TARGETS_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function saveSavedNavigatorTargets(
  storage: Pick<Storage, "setItem">,
  targets: readonly SavedNavigatorTarget[],
) {
  storage.setItem(SAVED_NAVIGATOR_TARGETS_STORAGE_KEY, JSON.stringify(targets));
}

export function decodeSavedNavigatorTargets(value: string | null): SavedNavigatorTarget[] {
  if (!value) return [];

  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];

    const targets = parsed.filter(isSavedNavigatorTarget).map((target) => ({
      ...target,
      meta: savedPlanetMeta(target.id, target.meta),
    }));
    return [...new Map(targets.map((target) => [target.id, target])).values()].sort(
      (left, right) => right.savedAt - left.savedAt,
    );
  } catch {
    return [];
  }
}

function isSavedNavigatorTarget(value: unknown): value is SavedNavigatorTarget {
  if (!value || typeof value !== "object") return false;
  const target = value as Partial<SavedNavigatorTarget>;
  return (
    typeof target.id === "string" &&
    target.id.length > 0 &&
    typeof target.scope === "string" &&
    CATALOG_SCOPES.has(target.scope as CatalogScope) &&
    typeof target.label === "string" &&
    target.label.length > 0 &&
    typeof target.meta === "string" &&
    typeof target.color === "string" &&
    Array.isArray(target.breadcrumb) &&
    target.breadcrumb.every((part) => typeof part === "string") &&
    (target.sourceId === undefined || typeof target.sourceId === "string") &&
    (target.catalogSystemId === undefined || typeof target.catalogSystemId === "string") &&
    (target.spatialNavigation === undefined || typeof target.spatialNavigation === "boolean") &&
    typeof target.savedAt === "number" &&
    Number.isFinite(target.savedAt)
  );
}
