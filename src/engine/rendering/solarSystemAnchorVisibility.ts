import type { AtlasLevel } from "../../features/atlas/atlasLevels";

export function getSolarSystemAnchorVisibility(atlasLevel: AtlasLevel, visualMode: boolean) {
  const marker = atlasLevel === "stellar" || atlasLevel === "galactic";
  return { marker, halo: marker && visualMode };
}
