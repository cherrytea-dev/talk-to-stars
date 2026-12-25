export interface SelectionCursorVisualState {
  scale: number;
  opacity: number;
}

const PULSE_PERIOD_MS = 2_600;
const SCALE_AMPLITUDE = 0.13;
const BASE_OPACITY = 0.75;
const OPACITY_AMPLITUDE = 0.12;

/** Keep large-object cursors near 1.2 CSS pixels instead of a thick proportional band. */
export function getSelectionCursorInnerRadius(radiusPixels: number) {
  return 1 - Math.min(0.08, 1.2 / Math.max(radiusPixels, 1));
}

/**
 * Keep the cursor outside the rendered body while reusing the screen-space
 * interaction radius as its legibility floor. A fixed world-space floor grows
 * into a huge ring when the camera approaches a small moon.
 */
export function getSelectionCursorRadius(renderedRadius: number, interactionRadius: number) {
  return Math.max(renderedRadius * 1.35, interactionRadius, 1e-8);
}

/**
 * A UI-only pulse driven by renderer time, never by simulation time. The
 * changing diameter keeps the selection cursor distinct from physical orbits
 * and planetary rings in both Visual and Scientific display modes.
 */
export function getSelectionCursorVisualState(timeMs: number): SelectionCursorVisualState {
  const phase = (timeMs / PULSE_PERIOD_MS) * Math.PI * 2;
  const wave = Math.sin(phase);
  return {
    scale: 1 + wave * SCALE_AMPLITUDE,
    opacity: BASE_OPACITY + wave * OPACITY_AMPLITUDE,
  };
}
