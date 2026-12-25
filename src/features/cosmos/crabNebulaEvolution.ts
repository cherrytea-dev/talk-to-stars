import { getCrabExpansionCentre } from "./crabNebula";
import { getCrabSupernovaFlash } from "./crabSupernovaFlash";

const YEAR_MS = 365.25 * 86_400_000;
export const CRAB_START_ISO = "1054-07-04T00:00:00.000Z";
export const CRAB_END_ISO = "2016-11-26T00:00:00.000Z";
export const CRAB_START_MS = Date.parse(CRAB_START_ISO);
export const CRAB_END_MS = Date.parse(CRAB_END_ISO);
export const CRAB_REFERENCE_YEAR = 2016;
/** Fixed observer inside the reference gas extent; presentation distance, not an emitter radius. */
export const CRAB_REPLAY_VIEW_DISTANCE_FIELDS = 0.06;

/** Modern optical-filament mean v/(r/t), not the faster radio PWN component.
 * Extending this instantaneous measurement as a power law is a reconstruction
 * assumption; it is not a measured thousand-year acceleration history.
 */
export const CRAB_EXPANSION_CALIBRATION = {
  exponent: 1.06,
  sourceUrl: "https://arxiv.org/html/2502.19632v1",
  source: "Martin et al. (2025), optical proper motions, section 6",
} as const;
export const CRAB_REFERENCE_AGE_YEARS = (CRAB_END_MS - CRAB_START_MS) / YEAR_MS;
export const CRAB_REFERENCE_EXPANSION_PER_YEAR =
  CRAB_EXPANSION_CALIBRATION.exponent / CRAB_REFERENCE_AGE_YEARS;

export function clampCrabTime(timeMs: number) {
  return Number.isFinite(timeMs)
    ? Math.min(CRAB_END_MS, Math.max(CRAB_START_MS, timeMs))
    : CRAB_END_MS;
}

/** Calendar-year convenience only for migrating old links; not a second clock. */
export function crabTimeFromYear(year: number) {
  if (!Number.isFinite(year) || year >= 2016) return CRAB_END_MS;
  return clampCrabTime(Date.UTC(Math.min(2016, Math.max(1054, Math.floor(year))), 0, 1));
}

/** Presentation pacing from the common date: days near the flash, then centuries.
 * Seeking and restoring a link therefore retain the appropriate pacing.
 */
export function getCrabReplayRateDaysPerSecond(timeMs: number) {
  const ageDays = (clampCrabTime(timeMs) - CRAB_START_MS) / 86_400_000;
  return Math.min(365.25 * 50, 5 + ageDays * 0.5);
}

/** Nonlinear kinematic reconstruction backwards from the observed gas geometry.
 * Coefficients describe the display reconstruction, not measured historical motion.
 */
export function getCrabEvolutionFrame(timeMs: number) {
  const t = clampCrabTime(timeMs);
  const ageYears = (t - CRAB_START_MS) / YEAR_MS;
  const progress = (t - CRAB_START_MS) / (CRAB_END_MS - CRAB_START_MS);
  const detail = smooth(Math.pow(progress, 0.7));
  const radiusScale = Math.pow(progress, CRAB_EXPANSION_CALIBRATION.exponent);
  const scale = Math.max(0.000002, radiusScale);
  const flash = getCrabSupernovaFlash(ageYears * 365.25);
  return {
    timeMs: t,
    ageYears,
    progress,
    scale,
    radiusScale,
    detail,
    flash: flash.intensity,
    fieldGlare: flash.fieldGlare,
    flashCoreSize: flash.coreSizeField,
    flashHaloSize: flash.haloSizeField,
    gasOpacity: smooth(ageYears / 0.12),
    stage:
      ageYears < 1
        ? "Flash & ejecta"
        : ageYears < 80
          ? "Expanding ejecta"
          : progress < 0.7
            ? "Differential expansion"
            : progress < 1
              ? "Maturing remnant"
              : "SITELLE reference · 2016",
  };
}
export type CrabEvolutionFrame = ReturnType<typeof getCrabEvolutionFrame>;

/** Smooth radial profile derived from the reference positions, without a seed shell.
 * Adjacent parcels get adjacent coefficients. Inner material collapses more rapidly
 * when rewinding; radial order along each ray is preserved.
 */
export function buildCrabCollapseProfile(positions: Float32Array) {
  const centre = getCrabExpansionCentre();
  const radii = new Float32Array(positions.length / 3);
  let maximumRadius = 0;
  for (let i = 0; i < radii.length; i++) {
    radii[i] = Math.hypot(
      positions[i * 3] - centre[0],
      positions[i * 3 + 1] - centre[1],
      positions[i * 3 + 2] - centre[2],
    );
    maximumRadius = Math.max(maximumRadius, radii[i]);
  }
  return radii.map((radius) => 0.7 * (1 - radius / (maximumRadius || 1)) ** 2);
}

/** f(0)=0, f(1)=1, f'(1)=m and f'(u)>0 for 0<u<=1.
 * The endpoint is the source snapshot; forward motion never reverses inward.
 * Coefficients describe illustrative pacing of parcels, not measured forces.
 */
export function getCrabCollapseFactor(progress: number, coefficient: number) {
  return (
    Math.pow(progress, CRAB_EXPANSION_CALIBRATION.exponent) *
    (1 - coefficient * (1 - progress) ** 2)
  );
}

/** Coordinates are expressed inside the scaled optical root. Combined with that
 * root they are exactly c + (q2016-c) * f(u), even at the tiny flash scale.
 */
export function evolveCrabParcels(
  target: Float32Array,
  collapse: Float32Array,
  frame: CrabEvolutionFrame,
  out: Float32Array,
) {
  if (frame.progress === 1) {
    out.set(target);
    return;
  }
  const centre = getCrabExpansionCentre();
  for (let i = 0; i < collapse.length; i++) {
    const factor = getCrabCollapseFactor(frame.progress, collapse[i]) / frame.scale;
    for (let axis = 0; axis < 3; axis++)
      out[i * 3 + axis] = centre[axis] + (target[i * 3 + axis] - centre[axis]) * factor;
  }
}

export function getCrabExpansionTransform(timeMs: number) {
  const frame = getCrabEvolutionFrame(timeMs);
  return {
    scale: frame.scale,
    offset: getCrabExpansionCentre().map((coordinate) => coordinate * (1 - frame.scale)),
  };
}
function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}
