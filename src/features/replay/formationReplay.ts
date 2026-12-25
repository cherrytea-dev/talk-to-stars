const FORMATION_PLAYBACK_SPEED = 2;
export const FORMATION_APPROACH_MS = 4_000 / FORMATION_PLAYBACK_SPEED;
const FORMATION_COLLISION_MS = 20_000 / FORMATION_PLAYBACK_SPEED;
const ORIGINAL_END_MS = FORMATION_APPROACH_MS + FORMATION_COLLISION_MS;
const EPILOGUE_START_MS = ORIGINAL_END_MS - 2_000;
const EPILOGUE_STRETCH = 1.5;
export const FORMATION_END_MS =
  EPILOGUE_START_MS + (ORIGINAL_END_MS - EPILOGUE_START_MS) * EPILOGUE_STRETCH;
export const FORMATION_REFERENCE = "https://doi.org/10.1038/ngeo2189";
export type FormationBody = "venus" | "mercury";

export function isFormationReplayTarget(id: string): id is FormationBody {
  return id === "venus" || id === "mercury";
}

export function formationSolverTime(progress: number) {
  const timeMs = FORMATION_APPROACH_MS + progress * FORMATION_COLLISION_MS;
  return timeMs + Math.max(0, timeMs - EPILOGUE_START_MS) * (EPILOGUE_STRETCH - 1);
}

export function formationFilmProgress(timeMs: number) {
  const progress = (originalTime(timeMs) - FORMATION_APPROACH_MS) / FORMATION_COLLISION_MS;
  return Math.min(1, Math.max(0, progress));
}

function originalTime(timeMs: number) {
  return timeMs - Math.max(0, timeMs - EPILOGUE_START_MS) * (1 - 1 / EPILOGUE_STRETCH);
}

// Slow retrograde spin is accelerated for visibility in the compressed replay.
export function formationVenusSpin(timeMs: number) {
  return -Math.max(0, originalTime(timeMs)) * 0.00006 * FORMATION_PLAYBACK_SPEED;
}

export function formatFormationReplayTime(timeMs: number) {
  return `${(Math.max(0, timeMs) / 1000).toFixed(1)} s`;
}
