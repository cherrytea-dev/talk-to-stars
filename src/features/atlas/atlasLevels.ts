export type AtlasLevel =
  | "body"
  | "planetary"
  | "solar"
  | "stellar"
  | "galactic"
  | "local-group"
  | "local-volume"
  | "galaxy-cluster"
  | "supercluster-basin"
  | "nearby-cosmic-web"
  | "cosmological-survey"
  | "observable-universe";

export interface LocalAtlasMetrics {
  bodyDiameterPixels: number;
  /** Null when the surrounding frame has no stellar system (L2). */
  systemDistanceInExtents: number | null;
}

export const BODY_LEVEL_EXIT_DIAMETER_PX = 140;
export const CLUSTER_SCALE_BLEND_START_MPC = 7;
export const CLUSTER_SCALE_BLEND_END_MPC = 12;
export const CLUSTER_SCALE_ENTER_MPC = 10;
export const CLUSTER_SCALE_EXIT_MPC = 8;
export const SUPERCLUSTER_BASIN_BLEND_START_MPC = 45;
export const SUPERCLUSTER_BASIN_BLEND_END_MPC = 95;
export const SUPERCLUSTER_BASIN_ENTER_MPC = 75;
export const SUPERCLUSTER_BASIN_EXIT_MPC = 60;
export const SUPERCLUSTER_BASIN_FAR_CLIPPING_FLOOR = 80_000_000_000_000_000;
export const NEARBY_COSMIC_WEB_PRELOAD_MPC = 100;
export const NEARBY_COSMIC_WEB_BLEND_START_MPC = 120;
export const NEARBY_COSMIC_WEB_BLEND_END_MPC = 320;
export const NEARBY_COSMIC_WEB_ENTER_MPC = 240;
export const NEARBY_COSMIC_WEB_EXIT_MPC = 180;
export const NEARBY_COSMIC_WEB_FAR_CLIPPING_FLOOR = SUPERCLUSTER_BASIN_FAR_CLIPPING_FLOOR;
export const LANIAKEA_L9_CONTEXT_MIN_WEIGHT = 0.28;
export const LANIAKEA_L9_CONTEXT_FADE_START = 0.45;
export const COSMOLOGICAL_SURVEY_PRELOAD_MPC = 260;
export const COSMOLOGICAL_SURVEY_BLEND_START_MPC = 350;
export const COSMOLOGICAL_SURVEY_BLEND_END_MPC = 1_200;
export const COSMOLOGICAL_SURVEY_ENTER_MPC = 850;
export const COSMOLOGICAL_SURVEY_EXIT_MPC = 600;
export const COSMOLOGICAL_SURVEY_FAR_CLIPPING_FLOOR = 350_000_000_000_000_000;
export const NEARBY_WEB_L10_CONTEXT_MIN_WEIGHT = 0;
export const NEARBY_WEB_L10_CONTEXT_FADE_START = 0.35;
export const COSMOLOGICAL_SURVEY_BACKDROP_MIN_WEIGHT = 0.16;
export const COSMOLOGICAL_SURVEY_BACKDROP_FADE_START = 0.2;
export const LANIAKEA_L10_CONTEXT_FADE_START = 0.08;
export const LANIAKEA_L10_CONTEXT_FADE_END = 0.55;

/** Keeps complete outer Atlas fields inside the frustum regardless of the selected object. */
export function applyAtlasFarClippingFloor(level: AtlasLevel, distance: number) {
  if (level === "cosmological-survey" || level === "observable-universe") {
    return Math.max(distance, COSMOLOGICAL_SURVEY_FAR_CLIPPING_FLOOR);
  }
  if (level === "nearby-cosmic-web") {
    return Math.max(distance, NEARBY_COSMIC_WEB_FAR_CLIPPING_FLOOR);
  }
  if (level === "supercluster-basin") {
    return Math.max(distance, SUPERCLUSTER_BASIN_FAR_CLIPPING_FLOOR);
  }
  return distance;
}

export interface AtlasTransition {
  /** Canonical boundary direction runs from the more detailed level to the broader level. */
  from: AtlasLevel;
  to: AtlasLevel;
  progress: number;
  fromWeight: number;
  toWeight: number;
}

export function getAtlasLevelWeight(transition: AtlasTransition, level: AtlasLevel) {
  if (level === transition.from) return transition.fromWeight;
  if (level === transition.to) return transition.toWeight;
  return 0;
}

export function isAtlasTransitionInOverlap(transition: AtlasTransition, epsilon = 0.001) {
  return transition.progress > epsilon && transition.progress < 1 - epsilon;
}

export function createAtlasTransition(
  from: AtlasLevel,
  to: AtlasLevel,
  progress: number,
): AtlasTransition {
  const normalizedProgress = Math.min(Math.max(Number.isFinite(progress) ? progress : 0, 0), 1);
  return {
    from,
    to,
    progress: normalizedProgress,
    fromWeight: 1 - normalizedProgress,
    toWeight: normalizedProgress,
  };
}

/** Observer-centred L6→L7 coverage; L7 is a scale, not a containing cluster object. */
export function getClusterScaleTransition(distanceFromObserverMpc: number) {
  return createAtlasTransition(
    "local-volume",
    "galaxy-cluster",
    smootherstep(
      CLUSTER_SCALE_BLEND_START_MPC,
      CLUSTER_SCALE_BLEND_END_MPC,
      distanceFromObserverMpc,
    ),
  );
}

export function updateClusterScaleLevel(level: AtlasLevel, distanceFromObserverMpc: number) {
  if (level === "local-volume" && distanceFromObserverMpc >= CLUSTER_SCALE_ENTER_MPC) {
    return "galaxy-cluster";
  }
  if (level === "galaxy-cluster" && distanceFromObserverMpc <= CLUSTER_SCALE_EXIT_MPC) {
    return "local-volume";
  }
  return level;
}

/** L7→L8 transition measured by the physical vertical coverage of the current view. */
export function getSuperclusterBasinTransition(viewCoverageMpc: number) {
  return createAtlasTransition(
    "galaxy-cluster",
    "supercluster-basin",
    smootherstep(
      SUPERCLUSTER_BASIN_BLEND_START_MPC,
      SUPERCLUSTER_BASIN_BLEND_END_MPC,
      viewCoverageMpc,
    ),
  );
}

export function updateSuperclusterBasinLevel(level: AtlasLevel, viewCoverageMpc: number) {
  if (level === "galaxy-cluster" && viewCoverageMpc >= SUPERCLUSTER_BASIN_ENTER_MPC) {
    return "supercluster-basin";
  }
  if (level === "supercluster-basin" && viewCoverageMpc <= SUPERCLUSTER_BASIN_EXIT_MPC) {
    return "galaxy-cluster";
  }
  return level;
}

/** L8→L9 transition measured logarithmically across observer-centred comoving coverage. */
export function getNearbyCosmicWebTransition(viewCoverageMpc: number) {
  return createAtlasTransition(
    "supercluster-basin",
    "nearby-cosmic-web",
    logarithmicSmootherstep(
      NEARBY_COSMIC_WEB_BLEND_START_MPC,
      NEARBY_COSMIC_WEB_BLEND_END_MPC,
      viewCoverageMpc,
    ),
  );
}

/** Keeps the inferred Laniakea basin as a subdued local landmark inside the broader L9 field. */
export function getLaniakeaContextWeight(nearbyCosmicWebProgress: number) {
  const progress = Math.min(
    Math.max(Number.isFinite(nearbyCosmicWebProgress) ? nearbyCosmicWebProgress : 0, 0),
    1,
  );
  const fade = smootherstep(LANIAKEA_L9_CONTEXT_FADE_START, 1, progress);
  return 1 - fade * (1 - LANIAKEA_L9_CONTEXT_MIN_WEIGHT);
}

export function shouldPreloadNearbyCosmicWeb(viewCoverageMpc: number) {
  return Number.isFinite(viewCoverageMpc) && viewCoverageMpc >= NEARBY_COSMIC_WEB_PRELOAD_MPC;
}

export function updateNearbyCosmicWebLevel(level: AtlasLevel, viewCoverageMpc: number) {
  if (level === "supercluster-basin" && viewCoverageMpc >= NEARBY_COSMIC_WEB_ENTER_MPC) {
    return "nearby-cosmic-web";
  }
  if (level === "nearby-cosmic-web" && viewCoverageMpc <= NEARBY_COSMIC_WEB_EXIT_MPC) {
    return "supercluster-basin";
  }
  return level;
}

/** L9→L10 transition across the overlap between the all-sky nearby web and the evolving field. */
export function getCosmologicalSurveyTransition(viewCoverageMpc: number) {
  return createAtlasTransition(
    "nearby-cosmic-web",
    "cosmological-survey",
    logarithmicSmootherstep(
      COSMOLOGICAL_SURVEY_BLEND_START_MPC,
      COSMOLOGICAL_SURVEY_BLEND_END_MPC,
      viewCoverageMpc,
    ),
  );
}

export function getNearbyCosmicWebContextWeight(cosmologicalSurveyProgress: number) {
  const progress = Math.min(
    Math.max(Number.isFinite(cosmologicalSurveyProgress) ? cosmologicalSurveyProgress : 0, 0),
    1,
  );
  const fade = smootherstep(NEARBY_WEB_L10_CONTEXT_FADE_START, 1, progress);
  return 1 - fade * (1 - NEARBY_WEB_L10_CONTEXT_MIN_WEIGHT);
}

/** Dims the illustrative sky sphere so L10 data remains the dominant visual signal. */
export function getCosmologicalSurveyBackdropWeight(cosmologicalSurveyProgress: number) {
  const progress = Math.min(
    Math.max(Number.isFinite(cosmologicalSurveyProgress) ? cosmologicalSurveyProgress : 0, 0),
    1,
  );
  const fade = smootherstep(COSMOLOGICAL_SURVEY_BACKDROP_FADE_START, 1, progress);
  return 1 - fade * (1 - COSMOLOGICAL_SURVEY_BACKDROP_MIN_WEIGHT);
}

/** Removes the regional Laniakea annotation once L10 becomes the dominant full-volume field. */
export function getLaniakeaL10ContextWeight(cosmologicalSurveyProgress: number) {
  const progress = Math.min(
    Math.max(Number.isFinite(cosmologicalSurveyProgress) ? cosmologicalSurveyProgress : 0, 0),
    1,
  );
  return 1 - smootherstep(LANIAKEA_L10_CONTEXT_FADE_START, LANIAKEA_L10_CONTEXT_FADE_END, progress);
}

export function shouldPreloadCosmologicalSurvey(viewCoverageMpc: number) {
  return Number.isFinite(viewCoverageMpc) && viewCoverageMpc >= COSMOLOGICAL_SURVEY_PRELOAD_MPC;
}

export function updateCosmologicalSurveyLevel(level: AtlasLevel, viewCoverageMpc: number) {
  if (level === "nearby-cosmic-web" && viewCoverageMpc >= COSMOLOGICAL_SURVEY_ENTER_MPC) {
    return "cosmological-survey";
  }
  if (level === "cosmological-survey" && viewCoverageMpc <= COSMOLOGICAL_SURVEY_EXIT_MPC) {
    return "nearby-cosmic-web";
  }
  return level;
}

export interface StellarFrameMetrics {
  currentHostId: string;
  distanceFromCurrentHost: number;
  distanceFromSun: number;
  currentHostExitDistance?: number;
  currentSystemScreenFraction?: number;
  currentHostStellarDiameterPixels?: number;
  nearestExternalHost: {
    id: string;
    distance: number;
    enterDistance?: number;
    exitDistance?: number;
    screenFraction?: number;
    stellarDiameterPixels?: number;
  } | null;
}

export interface StellarFrameResolution {
  level: AtlasLevel;
  hostId: string;
}

const BODY_BLEND_START_PX = 120;
const BODY_BLEND_END_PX = 240;
const SYSTEM_BLEND_OUTER_EXTENTS = 16;
const SYSTEM_BLEND_INNER_EXTENTS = 6;
const EXTERNAL_SYSTEM_ENTER_DISTANCE = 32;
const EXTERNAL_SYSTEM_EXIT_DISTANCE = 48;
const EXTERNAL_SYSTEM_SCREEN_ENTER_FRACTION = 0.105;
const EXTERNAL_SYSTEM_SCREEN_EXIT_FRACTION = 0.095;
const EXTERNAL_STAR_SCREEN_ENTER_DIAMETER_PX = 4;
const EXTERNAL_STAR_SCREEN_EXIT_DIAMETER_PX = 2.5;
const EXTERNAL_STAR_FADE_START_DIAMETER_PX = 1.5;
const EXTERNAL_STAR_FULL_DIAMETER_PX = 8;
const EXTERNAL_SYSTEM_FADE_START_FRACTION = 0.1;
const EXTERNAL_SYSTEM_FULL_FRACTION = 0.2;
const STELLAR_LEVEL_EXIT_DISTANCE = 900_000;
const GALACTIC_LEVEL_ENTER_DISTANCE = 2_500_000_000;
const GALACTIC_LEVEL_EXIT_DISTANCE = 1_800_000_000;

export function isLocalSolarLevel(level: AtlasLevel) {
  return level === "body" || level === "planetary" || level === "solar";
}

export function updateLocalAtlasLevel(level: AtlasLevel, metrics: LocalAtlasMetrics): AtlasLevel {
  if (!isLocalSolarLevel(level)) return level;

  const bodyThreshold = level === "body" ? BODY_LEVEL_EXIT_DIAMETER_PX : 210;
  if (metrics.bodyDiameterPixels >= bodyThreshold) return "body";
  if (metrics.systemDistanceInExtents === null) return "planetary";
  const systemThreshold = level === "solar" ? 10 : 14;
  return metrics.systemDistanceInExtents <= systemThreshold ? "planetary" : "solar";
}

export function resolveStellarFrame(
  level: AtlasLevel,
  metrics: StellarFrameMetrics,
): StellarFrameResolution {
  const current = { level, hostId: metrics.currentHostId };
  const external = metrics.nearestExternalHost;

  if (isLocalSolarLevel(level)) {
    if (
      metrics.currentHostId !== "sun" &&
      (metrics.currentSystemScreenFraction !== undefined
        ? metrics.currentSystemScreenFraction <= EXTERNAL_SYSTEM_SCREEN_EXIT_FRACTION
        : metrics.currentHostStellarDiameterPixels !== undefined
          ? metrics.currentHostStellarDiameterPixels <= EXTERNAL_STAR_SCREEN_EXIT_DIAMETER_PX
          : metrics.distanceFromCurrentHost >=
            (metrics.currentHostExitDistance ?? EXTERNAL_SYSTEM_EXIT_DISTANCE))
    ) {
      return { level: "stellar", hostId: metrics.currentHostId };
    }
    return current;
  }

  if (level === "stellar") {
    if (
      external &&
      (external.screenFraction !== undefined
        ? external.screenFraction >= EXTERNAL_SYSTEM_SCREEN_ENTER_FRACTION
        : external.stellarDiameterPixels !== undefined
          ? external.stellarDiameterPixels >= EXTERNAL_STAR_SCREEN_ENTER_DIAMETER_PX
          : external.distance <= (external.enterDistance ?? EXTERNAL_SYSTEM_ENTER_DISTANCE)) &&
      external.distance < metrics.distanceFromSun
    ) {
      return { level: "solar", hostId: external.id };
    }
    if (metrics.distanceFromSun <= STELLAR_LEVEL_EXIT_DISTANCE) {
      return { level: "solar", hostId: "sun" };
    }
    if (metrics.distanceFromCurrentHost >= GALACTIC_LEVEL_ENTER_DISTANCE) {
      return { level: "galactic", hostId: metrics.currentHostId };
    }
    return current;
  }

  if (level === "galactic") {
    const sunCandidate = { id: "sun", distance: metrics.distanceFromSun };
    const closest = external && external.distance < sunCandidate.distance ? external : sunCandidate;
    if (closest.distance <= GALACTIC_LEVEL_EXIT_DISTANCE) {
      return {
        level:
          closest.id !== "sun" &&
          (external?.screenFraction !== undefined
            ? external.screenFraction >= EXTERNAL_SYSTEM_SCREEN_ENTER_FRACTION
            : external?.stellarDiameterPixels !== undefined
              ? external.stellarDiameterPixels >= EXTERNAL_STAR_SCREEN_ENTER_DIAMETER_PX
              : closest.distance <= (external?.enterDistance ?? EXTERNAL_SYSTEM_ENTER_DISTANCE))
            ? "solar"
            : "stellar",
        hostId: closest.id,
      };
    }
  }

  return current;
}

export function getStellarSystemDetailOpacity(screenFraction: number) {
  return smootherstep(
    EXTERNAL_SYSTEM_FADE_START_FRACTION,
    EXTERNAL_SYSTEM_FULL_FRACTION,
    screenFraction,
  );
}

export interface StellarFrameVisualTransition {
  hostId: string;
  metric: "system-extent" | "stellar-disk";
  transition: AtlasTransition;
}

/**
 * Blends the outermost local frame (L2, or L1 for a planetary root) into L3.
 * Modelled systems expand from their projected physical extent. A standalone
 * star instead hands its catalogue point to the physical disk in screen space.
 */
export function getStellarFrameVisualTransition(host: {
  id: string;
  localLevel?: "planetary" | "solar";
  screenFraction?: number;
  stellarDiameterPixels?: number;
}): StellarFrameVisualTransition | null {
  if (host.screenFraction !== undefined) {
    const localWeight = getStellarSystemDetailOpacity(host.screenFraction);
    return {
      hostId: host.id,
      metric: "system-extent",
      transition: createAtlasTransition(host.localLevel ?? "solar", "stellar", 1 - localWeight),
    };
  }
  if (host.stellarDiameterPixels === undefined) return null;
  const localWeight = smootherstep(
    EXTERNAL_STAR_FADE_START_DIAMETER_PX,
    EXTERNAL_STAR_FULL_DIAMETER_PX,
    host.stellarDiameterPixels,
  );
  return {
    hostId: host.id,
    metric: "stellar-disk",
    transition: createAtlasTransition(host.localLevel ?? "solar", "stellar", 1 - localWeight),
  };
}

/**
 * Describes the active local boundary in canonical outward order (L0→L1 or L1→L2).
 * Camera direction does not change the boundary: progress increases outward and decreases inward.
 */
export function getLocalAtlasTransition(metrics: LocalAtlasMetrics): AtlasTransition | null {
  const bodyProgress = smootherstep(
    BODY_BLEND_START_PX,
    BODY_BLEND_END_PX,
    metrics.bodyDiameterPixels,
  );
  if (bodyProgress > 0.001) {
    return createAtlasTransition("body", "planetary", 1 - bodyProgress);
  }

  if (metrics.systemDistanceInExtents === null || !Number.isFinite(metrics.systemDistanceInExtents))
    return null;
  const systemProgress =
    1 -
    smootherstep(
      SYSTEM_BLEND_INNER_EXTENTS,
      SYSTEM_BLEND_OUTER_EXTENTS,
      metrics.systemDistanceInExtents,
    );
  if (systemProgress <= 0.001) return null;
  return createAtlasTransition("planetary", "solar", 1 - systemProgress);
}

function smootherstep(edge0: number, edge1: number, value: number) {
  const progress = Math.min(1, Math.max(0, (value - edge0) / Math.max(edge1 - edge0, 1e-9)));
  return progress * progress * progress * (progress * (progress * 6 - 15) + 10);
}

function logarithmicSmootherstep(edge0: number, edge1: number, value: number) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return smootherstep(Math.log(edge0), Math.log(edge1), Math.log(value));
}
