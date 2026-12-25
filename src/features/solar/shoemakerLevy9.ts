import data from "./data/shoemakerLevy9.json";

const DAY_MS = 86_400_000;
const JD_UNIX = 2_440_587.5;
export const SHOEMAKER_START_MS = Date.UTC(1994, 6, 15);
export const SHOEMAKER_END_MS = Date.UTC(1994, 6, 23);
export const JUPITER_IMPACT_RADIUS_KM = data.impactSurfaceRadiusKm;
export const SHOEMAKER_SOURCE_URL = "https://ssd.jpl.nasa.gov/horizons/";
export const SHOEMAKER_FRAGMENTS = data.records;
export const julianToTimeMs = (jd: number) => (jd - JD_UNIX) * DAY_MS;
export type FragmentRecord = (typeof SHOEMAKER_FRAGMENTS)[number];

/** Jupiter-centred ECLIPJ2000 position, bounded by the first inward model-surface crossing. */
export function fragmentPosition(
  record: FragmentRecord,
  timeMs: number,
): readonly [number, number, number] | null {
  const jd = timeMs / DAY_MS + JD_UNIX;
  const samples = record.samples;
  if (!Number.isFinite(jd) || jd < samples[0][0] || jd >= record.impact.jdTdb) return null;
  let lo = 0,
    hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid][0] <= jd) lo = mid;
    else hi = mid;
  }
  const a = samples[lo],
    b = samples[hi];
  const t = (jd - a[0]) / (b[0] - a[0]);
  const duration = (b[0] - a[0]) * 86400;
  const h00 = 2 * t ** 3 - 3 * t * t + 1,
    h10 = t ** 3 - 2 * t * t + t,
    h01 = -2 * t ** 3 + 3 * t * t,
    h11 = t ** 3 - t * t;
  return [0, 1, 2].map(
    (i) => h00 * a[i + 1] + h10 * duration * a[i + 4] + h01 * b[i + 1] + h11 * duration * b[i + 4],
  ) as unknown as [number, number, number];
}
