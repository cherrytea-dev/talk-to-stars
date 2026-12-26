export const HOLD_TO_FLY_DELAY_SECONDS = 0.25;
export const HOLD_TO_FLY_FILL_SECONDS = 1.5;

export function getHoldToFlyProgress(elapsedSeconds: number) {
  const delay = HOLD_TO_FLY_DELAY_SECONDS;
  const fill = HOLD_TO_FLY_FILL_SECONDS;
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= delay) return 0;

  return Math.min(1, (elapsedSeconds - delay) / fill);
}
