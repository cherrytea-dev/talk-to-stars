import data from "./data/cometEphemerides.json";

export type CometId = keyof typeof data.records;
export const COMET_IDS = Object.keys(data.records) as CometId[];
type Sample = readonly number[];
export type CometVector = readonly [number, number, number];
export interface CometState {
  positionKm: CometVector;
  velocityKmPerSecond: CometVector;
}
const DAY_SECONDS = 86_400;
const UNIX_EPOCH_JULIAN_DATE = 2_440_587.5;
const perihelionCache = new Map<CometId, readonly number[]>();

export function isCometId(id: string): id is CometId {
  return Object.prototype.hasOwnProperty.call(data.records, id);
}

export function getCometEphemerisCoverage(id: CometId) {
  const samples = data.records[id].samples;
  return {
    startTimeMs: (samples[0][0] - UNIX_EPOCH_JULIAN_DATE) * DAY_SECONDS * 1000,
    endTimeMs: (samples.at(-1)![0] - UNIX_EPOCH_JULIAN_DATE) * DAY_SECONDS * 1000,
  };
}

/** A bounded cubic Hermite interpolation of Sun-centred ECLIPJ2000 Horizons states.
 * UTC is approximated as TDB, with a minute-scale time offset that is insignificant
 * at this interpolation's visualization scale. No state is supplied outside coverage.
 */
export function getCometState(id: CometId, timeMs: number): CometState | null {
  if (!Number.isFinite(timeMs)) return null;
  const samples: readonly Sample[] = data.records[id].samples;
  const jd = timeMs / (DAY_SECONDS * 1000) + UNIX_EPOCH_JULIAN_DATE;
  if (jd < samples[0][0] || jd > samples.at(-1)![0]) return null;
  let low = 0,
    high = samples.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (samples[middle][0] <= jd) low = middle;
    else high = middle;
  }
  const a = samples[low],
    b = samples[high];
  const t = (jd - a[0]) / (b[0] - a[0]);
  const duration = (b[0] - a[0]) * DAY_SECONDS;
  const t2 = t * t,
    t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1,
    h10 = t3 - 2 * t2 + t,
    h01 = -2 * t3 + 3 * t2,
    h11 = t3 - t2;
  const d00 = (6 * t2 - 6 * t) / duration,
    d10 = 3 * t2 - 4 * t + 1,
    d01 = (-6 * t2 + 6 * t) / duration,
    d11 = 3 * t2 - 2 * t;
  const position = [0, 1, 2].map(
    (i) => h00 * a[i + 1] + h10 * duration * a[i + 4] + h01 * b[i + 1] + h11 * duration * b[i + 4],
  ) as unknown as CometVector;
  const velocity = [0, 1, 2].map(
    (i) => d00 * a[i + 1] + d10 * a[i + 4] + d01 * b[i + 1] + d11 * b[i + 4],
  ) as unknown as CometVector;
  return { positionKm: position, velocityKmPerSecond: velocity };
}

/** One measured perihelion-to-perihelion passage, or a bounded partial passage. */
export function getCometPathInterval(id: CometId, timeMs: number) {
  const { startTimeMs, endTimeMs } = getCometEphemerisCoverage(id);
  if ((id !== "67p" && id !== "encke") || !Number.isFinite(timeMs))
    return { startTimeMs, endTimeMs };
  let passages = perihelionCache.get(id);
  if (!passages) {
    const samples: readonly Sample[] = data.records[id].samples;
    const r2 = (sample: Sample) => sample[1] ** 2 + sample[2] ** 2 + sample[3] ** 2;
    const found: number[] = [];
    for (let i = 1; i < samples.length - 1; i++) {
      if (r2(samples[i]) < r2(samples[i - 1]) && r2(samples[i]) <= r2(samples[i + 1]))
        found.push((samples[i][0] - UNIX_EPOCH_JULIAN_DATE) * DAY_SECONDS * 1000);
    }
    perihelionCache.set(id, found);
    passages = found;
  }
  const bounded = Math.max(startTimeMs, Math.min(endTimeMs, timeMs));
  return {
    startTimeMs: passages.filter((time) => time <= bounded).at(-1) ?? startTimeMs,
    endTimeMs: passages.find((time) => time > bounded) ?? endTimeMs,
  };
}

/** Finite sourced arc, never artificially closed or extrapolated. */
export function getCometEphemerisPath(
  id: CometId,
  segmentCount: number,
  timeMs?: number,
): CometVector[] {
  const { startTimeMs, endTimeMs } = getCometPathInterval(id, timeMs ?? NaN);
  const segments = Math.max(8, Math.floor(segmentCount));
  return Array.from({ length: segments + 1 }, (_, index) => {
    const time = startTimeMs + ((endTimeMs - startTimeMs) * index) / segments;
    return getCometState(id, time)!.positionKm;
  });
}
