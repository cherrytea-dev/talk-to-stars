import { CatmullRomCurve3 } from "three/webgpu";

import type { AtlasLevel } from "../../features/atlas/atlasLevels";
import { BEPICOLOMBO_ORBIT_INSERTION_TIME_MS } from "../../features/solar/bepiColomboMission";
import {
  getSpacecraftEncounterPlanet,
  getSpacecraftState,
  isEarthOrbitingSpacecraftId,
  type SpacecraftId,
} from "../../features/solar/spacecraftEphemeris";
import type { SpacecraftTrajectorySample } from "./spacecraftTrajectoryTrail";

const ORBITAL_PERIOD_DAYS = {
  iss: 92.68 / (24 * 60),
  hubble: 95.42 / (24 * 60),
} as const;

const GUIDE_SEGMENT_COUNT = {
  earth: 256,
} as const;

export type SpacecraftMotionPath =
  | { kind: "trajectory" }
  | {
      kind: "orbit";
      centreId: "earth" | "mercury";
      periodDays: number;
      encounter?: {
        startTimeMs: number;
        stepMs: number;
        gmKm3PerSecond2: number;
      };
    };

const DEFAULT_MOTION_PATHS: readonly SpacecraftMotionPath[] = [{ kind: "trajectory" }];
const SPACECRAFT_MOTION_PATHS: Partial<Record<SpacecraftId, readonly SpacecraftMotionPath[]>> = {
  iss: [{ kind: "orbit", centreId: "earth", periodDays: ORBITAL_PERIOD_DAYS.iss }],
  hubble: [{ kind: "orbit", centreId: "earth", periodDays: ORBITAL_PERIOD_DAYS.hubble }],
  jwst: [],
  bepicolombo: [
    {
      kind: "orbit",
      centreId: "mercury",
      periodDays: 75 / 24, // Initial capture orbit reported by ESA.
      encounter: {
        startTimeMs: BEPICOLOMBO_ORBIT_INSERTION_TIME_MS,
        stepMs: 5 * 60_000,
        gmKm3PerSecond2: 22_031.868551, // JPL DE440, https://ssd.jpl.nasa.gov/astro_par.html
      },
    },
    ...DEFAULT_MOTION_PATHS,
  ],
};

interface ObservatoryPathVisibility {
  atlasLevel: AtlasLevel;
  centreId: "earth" | "mercury" | "sun";
  humanMadeObjectsVisible: boolean;
  localStellarSystemId: string | null;
  localSystemId: string | null;
}

export function getOrbitalObservatoryPathCentreId(id: SpacecraftId) {
  if (isEarthOrbitingSpacecraftId(id)) return "earth" as const;
  return null;
}

export function getSpacecraftMotionPaths(id: SpacecraftId) {
  return SPACECRAFT_MOTION_PATHS[id] ?? DEFAULT_MOTION_PATHS;
}

export function getActiveSpacecraftMotionPath(id: SpacecraftId, timeMs: number, replay: boolean) {
  return getSpacecraftMotionPaths(id).find(
    (path) =>
      path.kind === "trajectory" ||
      !path.encounter ||
      (!replay && timeMs >= path.encounter.startTimeMs),
  );
}

export function getSpacecraftMotionTrailDurationDays(
  path: SpacecraftMotionPath,
  id: SpacecraftId,
  timeMs: number,
  fallbackDays: number,
) {
  if (path.kind === "trajectory") return fallbackDays;
  const periodDays = path.encounter
    ? (getEncounterOrbitalPeriodDays(id, timeMs, path) ?? path.periodDays)
    : path.periodDays;
  return periodDays * 0.72;
}

function getEncounterOrbitalPeriodDays(
  id: SpacecraftId,
  timeMs: number,
  path: Extract<SpacecraftMotionPath, { kind: "orbit" }>,
) {
  const gm = path.encounter?.gmKm3PerSecond2;
  const planet = getSpacecraftEncounterPlanet(id, timeMs);
  const state = getSpacecraftState(id, timeMs);
  if (!gm || planet?.id !== path.centreId || !state) return null;

  const [x, y, z] = state.positionKm;
  const [px, py, pz] = planet.positionKm;
  const [vx, vy, vz] = state.velocityKmPerSecond;
  const [pvx, pvy, pvz] = planet.velocityKmPerSecond;
  const distanceKm = Math.hypot(x - px, y - py, z - pz);
  const speedSquared = (vx - pvx) ** 2 + (vy - pvy) ** 2 + (vz - pvz) ** 2;
  const inverseSemimajorAxis = 2 / distanceKm - speedSquared / gm;
  if (!Number.isFinite(inverseSemimajorAxis) || inverseSemimajorAxis <= 0) return null;

  const periodDays = (2 * Math.PI) / Math.sqrt(gm * inverseSemimajorAxis ** 3) / 86_400;
  // Bound the lookback near insertion, where a nearly parabolic state implies a long period.
  return Math.min(path.periodDays, periodDays);
}

export function buildOrbitalObservatoryGuide(
  id: SpacecraftId,
  samples: readonly SpacecraftTrajectorySample[],
  currentMissionDay: number,
  overviewMode: boolean,
) {
  const centreId = getOrbitalObservatoryPathCentreId(id);
  const periodDays = id === "iss" || id === "hubble" ? ORBITAL_PERIOD_DAYS[id] : 0;
  const firstDay = samples[0]?.missionDay;
  const lastDay = samples.at(-1)?.missionDay;
  if (
    !centreId ||
    periodDays <= 0 ||
    firstDay === undefined ||
    lastDay === undefined ||
    currentMissionDay < firstDay ||
    currentMissionDay > lastDay
  ) {
    return null;
  }

  const durationDays = Math.min(periodDays, lastDay - firstDay);
  const startDay = Math.min(
    Math.max(currentMissionDay - durationDays * 0.5, firstDay),
    lastDay - durationDays,
  );
  const endDay = startDay + durationDays;
  const controlPoints = samples
    .filter(({ missionDay }) => missionDay >= startDay && missionDay <= endDay)
    .map((sample) =>
      overviewMode && sample.overviewPosition ? sample.overviewPosition : sample.position,
    );
  if (controlPoints.length < 3) return null;

  const curve = new CatmullRomCurve3(controlPoints, centreId === "earth", "centripetal");
  return {
    centreId,
    points: curve.getSpacedPoints(GUIDE_SEGMENT_COUNT[centreId]),
  };
}

export function shouldShowOrbitalObservatoryPath({
  atlasLevel,
  centreId,
  humanMadeObjectsVisible,
  localStellarSystemId,
  localSystemId,
}: ObservatoryPathVisibility) {
  if (!humanMadeObjectsVisible || localStellarSystemId !== "sun") return false;
  if (atlasLevel === "solar") return true;
  return (atlasLevel === "planetary" || atlasLevel === "body") && centreId === localSystemId;
}
