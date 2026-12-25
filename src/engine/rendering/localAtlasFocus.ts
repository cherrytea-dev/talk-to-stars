import type { CatalogObject } from "../../catalog/types";
import {
  getSolarNavigationHostId,
  isSolarObjectInTopologySystem,
} from "../../features/solar/solarSystemTopology";

type LocalAtlasObject = Pick<CatalogObject, "id" | "type">;

export function getSelectedL1SystemId(selected: LocalAtlasObject | undefined) {
  if (!selected) return null;
  if (selected.type === "planet" || selected.type === "dwarf-planet") {
    return selected.id;
  }
  if (selected.type !== "moon" && getSolarNavigationHostId(selected.id) === selected.id) {
    return selected.id;
  }
  if (selected.type !== "moon") return null;
  return getSolarNavigationHostId(selected.id) ?? null;
}

export function isObjectInL1System(object: LocalAtlasObject, systemId: string) {
  return isSolarObjectInTopologySystem(object.id, systemId);
}
