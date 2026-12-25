import { isLocalSolarLevel, type AtlasLevel } from "../../features/atlas/atlasLevels";

export const MOON_TRAIL_FADE_DURATION_SECONDS = 0.24;

export function advanceMoonTrailFadeProgress(
  current: number,
  target: number,
  elapsedSeconds: number,
) {
  const step = Math.max(0, elapsedSeconds) / MOON_TRAIL_FADE_DURATION_SECONDS;
  return current < target ? Math.min(target, current + step) : Math.max(target, current - step);
}

export function getMoonTrailFadeOpacity(progress: number) {
  const clamped = Math.min(1, Math.max(0, progress));
  return clamped * clamped * (3 - 2 * clamped);
}

export function shouldFadeOrbitTrail(objectType: string) {
  return objectType === "moon";
}

export function shouldShowSolarOrbitLayers(
  atlasLevel: AtlasLevel,
  localStellarSystemId: string,
  orbitsVisible: boolean,
) {
  return orbitsVisible && isLocalSolarLevel(atlasLevel) && localStellarSystemId === "sun";
}

interface MoonTrailContext {
  atlasLevel: AtlasLevel;
  cameraMode: string;
  localSystemId: string | null;
  moonClass: "major" | "minor";
  objectId: string;
  parentId?: string;
  selectedId: string;
  timePaused: boolean;
}

export function shouldShowMoonTrail(context: MoonTrailContext) {
  if (!context.timePaused || context.cameraMode === "fly-to") return false;
  if (context.atlasLevel !== "planetary" && context.atlasLevel !== "body") return false;
  if (!context.localSystemId || context.parentId !== context.localSystemId) return false;
  return context.moonClass === "major" || context.objectId === context.selectedId;
}

interface MoonTrailBuildContext {
  atlasLevel: AtlasLevel;
  localSystemId: string | null;
  orbitTrailsVisible: boolean;
  selectedId: string;
  selectedMoonClass?: "major" | "minor";
}

export function getMoonTrailBuildContextKey(context: MoonTrailBuildContext) {
  const localSystemId =
    context.orbitTrailsVisible && isLocalSolarLevel(context.atlasLevel)
      ? (context.localSystemId ?? "")
      : "";
  const selectedMinorId = context.selectedMoonClass === "minor" ? context.selectedId : "";
  return `${localSystemId}|${selectedMinorId}`;
}

export function shouldBuildMoonOrbit(
  moonClass: "major" | "minor",
  objectId: string,
  selectedId: string,
) {
  return moonClass === "major" || objectId === selectedId;
}

interface OrbitContext {
  atlasLevel: AtlasLevel;
  localSystemId?: string | null;
  objectMoonClass?: "major" | "minor";
  objectId: string;
  objectType: string;
  orbitTrail?: boolean;
  parentId?: string;
  planetaryWeight?: number;
  selectedId: string;
  selectedMoonClass?: "major" | "minor";
  selectedParentId?: string;
  selectedType?: string;
  solarWeight?: number;
  nearParent: boolean;
}

export const L1_FOCUS_ORBIT_OPACITY_FACTOR = 0.55;

function shouldShowMoonOrbitInLocalContext(context: OrbitContext) {
  if (context.atlasLevel !== "planetary" && context.atlasLevel !== "body") return false;
  if (context.selectedType === "moon") {
    return (
      context.objectId === context.selectedId ||
      (context.selectedMoonClass === "minor" &&
        context.objectMoonClass === "major" &&
        context.parentId === context.selectedParentId)
    );
  }
  return (
    context.objectId === context.selectedId ||
    context.parentId === context.selectedId ||
    context.nearParent
  );
}

export function getOrbitLocalContextOpacity(context: OrbitContext): number {
  if (context.objectType === "moon") {
    return shouldShowMoonOrbitInLocalContext(context) ? 1 : 0;
  }
  if (context.selectedType === "star") return 1;

  const solarWeight = Math.min(
    1,
    Math.max(0, context.solarWeight ?? (context.atlasLevel === "solar" ? 1 : 0)),
  );
  const planetaryWeight = Math.min(
    1,
    Math.max(0, context.planetaryWeight ?? (context.atlasLevel === "planetary" ? 1 : 0)),
  );
  const focusWeight =
    context.objectId === context.localSystemId
      ? planetaryWeight * L1_FOCUS_ORBIT_OPACITY_FACTOR
      : 0;
  return Math.min(1, solarWeight + focusWeight);
}

export function shouldShowOrbitInLocalContext(context: OrbitContext): boolean {
  if (context.objectType !== "moon") {
    return getOrbitLocalContextOpacity(context) > 0.001;
  }
  return shouldShowMoonOrbitInLocalContext(context);
}

export function orbitGuideOpacity(base: number, selected: boolean, context = 1) {
  return Math.min(1, base * (selected ? 1.65 : 1)) * context;
}
