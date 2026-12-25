import { isLocalSolarLevel, type AtlasLevel } from "../../features/atlas/atlasLevels";
import { isOrbitalObservatoryId } from "../../features/solar/orbitalObservatoryCatalog";

const SPACECRAFT_PICK_RADIUS_PX = 8;
const ORBITAL_OBSERVATORY_PICK_RADIUS_PX = 22;

interface SpacecraftPickingState {
  atlasLevel: AtlasLevel;
  humanMadeObjectsVisible: boolean;
  localStellarSystemId: string | null;
}

export function getSpacecraftPickRadiusPixels(id: string) {
  return isOrbitalObservatoryId(id)
    ? ORBITAL_OBSERVATORY_PICK_RADIUS_PX
    : SPACECRAFT_PICK_RADIUS_PX;
}

export function shouldEnableSpacecraftPicking({
  atlasLevel,
  humanMadeObjectsVisible,
  localStellarSystemId,
}: SpacecraftPickingState) {
  return (
    humanMadeObjectsVisible &&
    localStellarSystemId === "sun" &&
    isLocalSolarLevel(atlasLevel)
  );
}
