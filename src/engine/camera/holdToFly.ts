export const HOLD_TO_FLY_DELAY_SECONDS = 0.25;
export const HOLD_TO_FLY_FILL_SECONDS = 1.5;

const TOUCH_HOLD_DELAY_SECONDS = 0.6;
const TOUCH_HOLD_FILL_SECONDS = 2;

export function getHoldToFlyProgress(elapsedSeconds: number, touch = false) {
  const delay = touch ? TOUCH_HOLD_DELAY_SECONDS : HOLD_TO_FLY_DELAY_SECONDS;
  const fill = touch ? TOUCH_HOLD_FILL_SECONDS : HOLD_TO_FLY_FILL_SECONDS;
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= delay) return 0;

  return Math.min(1, (elapsedSeconds - delay) / fill);
}
