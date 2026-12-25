const DAYS_PER_YEAR = 365.25;
const LAUNCH_RATE_DAYS_PER_SECOND = 0.05;

export const MISSION_REPLAY_CAMERA_SETTLE_SECONDS = 0.8;
export const MISSION_OVERVIEW_LAUNCH_HOLD_DAYS = 0.1;
export const MISSION_OVERVIEW_PULLBACK_END_DAYS = 1.5;

export function shouldShowScaleIndicators(
  scaleIndicatorsVisible: boolean,
  missionReplayActive: boolean,
  timePaused: boolean,
) {
  return scaleIndicatorsVisible && !missionReplayActive && timePaused;
}

export function getMissionReplayRateDaysPerSecond(elapsedSeconds: number) {
  const elapsed = Math.max(0, elapsedSeconds);
  if (elapsed < 2) return LAUNCH_RATE_DAYS_PER_SECOND;
  if (elapsed < 6) return lerp(LAUNCH_RATE_DAYS_PER_SECOND, 1, smoothstep((elapsed - 2) / 4));
  if (elapsed < 11) return lerp(1, 30, smoothstep((elapsed - 6) / 5));
  if (elapsed < 20) return lerp(30, DAYS_PER_YEAR, smoothstep((elapsed - 11) / 9));
  return DAYS_PER_YEAR;
}

export function getOverviewMissionRateDaysPerSecond(missionDays: number) {
  const pullbackDays = MISSION_OVERVIEW_PULLBACK_END_DAYS - MISSION_OVERVIEW_LAUNCH_HOLD_DAYS;
  const elapsedPullbackDays = missionDays - MISSION_OVERVIEW_LAUNCH_HOLD_DAYS;
  const pullbackRate =
    LAUNCH_RATE_DAYS_PER_SECOND + Math.min(pullbackDays, Math.max(0, elapsedPullbackDays)) * 0.75;
  return Math.min(
    90,
    pullbackRate + Math.max(0, missionDays - MISSION_OVERVIEW_PULLBACK_END_DAYS) * 5,
  );
}

function lerp(start: number, end: number, amount: number) {
  return start + (end - start) * amount;
}

function smoothstep(amount: number) {
  const clamped = Math.min(1, Math.max(0, amount));
  return clamped * clamped * (3 - 2 * clamped);
}
