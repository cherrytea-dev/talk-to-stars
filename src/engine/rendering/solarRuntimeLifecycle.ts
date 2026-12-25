import { isLocalSolarLevel, type AtlasLevel } from "../../features/atlas/atlasLevels";

export function shouldKeepSolarRuntimeActive(atlasLevel: AtlasLevel, localStellarSystemId: string) {
  return isLocalSolarLevel(atlasLevel) && localStellarSystemId === "sun";
}

export function getSolarRuntimeLifecycleAction(
  currentlyDormant: boolean,
  atlasLevel: AtlasLevel,
  localStellarSystemId: string,
) {
  const shouldBeDormant = !shouldKeepSolarRuntimeActive(atlasLevel, localStellarSystemId);
  if (shouldBeDormant === currentlyDormant) return "none" as const;
  return shouldBeDormant ? ("suspend" as const) : ("resume" as const);
}
