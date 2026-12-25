import {
  BEPICOLOMBO_FACTS_URL,
  BEPICOLOMBO_ID,
  BEPICOLOMBO_LAUNCH_TIME_MS,
  BEPICOLOMBO_REPLAY_END_TIME_MS,
} from "./bepiColomboMission";
import bepiColombo from "./data/bepiColomboEphemeris.json";
import rawEphemerides from "./data/spacecraftEphemerides.json";
import { calculatePlanetPositionById } from "./jplApproximate";

const DAY_SECONDS = 86_400;
const UNIX_EPOCH_JULIAN_DATE = 2_440_587.5;

export const SPACECRAFT_IDS = [
  "voyager-1",
  "voyager-2",
  "pioneer-10",
  "pioneer-11",
  "new-horizons",
  BEPICOLOMBO_ID,
  "hubble",
  "iss",
  "jwst",
] as const;

export type SpacecraftId = (typeof SPACECRAFT_IDS)[number];

export const MISSION_REPLAY_SPACECRAFT_IDS = [
  "voyager-1",
  "voyager-2",
  "pioneer-10",
  "pioneer-11",
  "new-horizons",
  BEPICOLOMBO_ID,
] as const satisfies readonly SpacecraftId[];

export type MissionReplaySpacecraftId = (typeof MISSION_REPLAY_SPACECRAFT_IDS)[number];

export const EARTH_ORBITING_SPACECRAFT_IDS = [
  "hubble",
  "iss",
] as const satisfies readonly SpacecraftId[];
export type Vector3Tuple = readonly [number, number, number];

export interface SpacecraftState {
  positionKm: Vector3Tuple;
  velocityKmPerSecond: Vector3Tuple;
}

export interface SpacecraftEphemerisCoverage {
  startTimeMs: number;
  endTimeMs: number;
}

export interface SpacecraftMissionLaunch {
  sourceUrl: string;
  timeMs: number;
  replayEndTimeMs?: number;
  bridgeLaunchGap?: false;
  replayNote?: string;
}

type StateSample = readonly [number, number, number, number, number, number, number];
type EphemerisRecord = {
  command: string;
  centre?: string;
  step?: string;
  extrapolateAfterCoverage?: boolean;
  samples: readonly StateSample[];
  metadata?: EphemerisMetadata;
  encounterFrames?: readonly EncounterFrame[];
  trajectorySampling?: readonly { startTimeMs: number; endTimeMs: number; stepMs: number }[];
};
type EphemerisMetadata = { source: string; sourceUrl: string; interpolation: string };
type EncounterFrame = {
  planet: string;
  timeMs: number;
  flybyId?: string;
  planetSamples: readonly StateSample[];
};

const MINUTE_MS = 60_000;
const bepiColomboStartMs = julianDateToUnixTimeMs(bepiColombo.record.samples[0][0]);
const bepiColomboEndMs = julianDateToUnixTimeMs(bepiColombo.record.samples.at(-1)![0]);
const bepiColomboTrajectorySampling = [
  {
    startTimeMs: bepiColomboStartMs,
    endTimeMs: bepiColomboStartMs + 180 * MINUTE_MS,
    stepMs: 5 * MINUTE_MS,
  },
  ...bepiColombo.encounters.flatMap(({ timeMs, flybyId }) =>
    flybyId
      ? [
          {
            startTimeMs: timeMs - 360 * MINUTE_MS,
            endTimeMs: timeMs + 360 * MINUTE_MS,
            stepMs: 15 * MINUTE_MS,
          },
          {
            startTimeMs: timeMs - 30 * MINUTE_MS,
            endTimeMs: timeMs + 30 * MINUTE_MS,
            stepMs: 2 * MINUTE_MS,
          },
        ]
      : [],
  ),
  { startTimeMs: bepiColombo.insertionTimeMs, endTimeMs: bepiColomboEndMs, stepMs: 60 * MINUTE_MS },
];

const records = {
  ...rawEphemerides.records,
  [BEPICOLOMBO_ID]: {
    ...bepiColombo.record,
    metadata: bepiColombo,
    encounterFrames: bepiColombo.encounters,
    trajectorySampling: bepiColomboTrajectorySampling,
  },
} as unknown as Record<SpacecraftId, EphemerisRecord>;

const SPACECRAFT_MISSION_LAUNCHES: Readonly<
  Record<MissionReplaySpacecraftId, SpacecraftMissionLaunch>
> = {
  "pioneer-10": {
    // The launch was March 2 local time at Cape Canaveral and March 3 in UTC.
    timeMs: Date.UTC(1972, 2, 3, 1, 49, 4),
    sourceUrl: "https://science.nasa.gov/mission/pioneer-10/",
  },
  "pioneer-11": {
    timeMs: Date.UTC(1973, 3, 6, 2, 11, 0),
    sourceUrl: "https://science.nasa.gov/mission/pioneer-11/",
  },
  "voyager-1": {
    timeMs: Date.UTC(1977, 8, 5, 12, 56, 1),
    sourceUrl: "https://science.nasa.gov/mission/voyager/voyager-1/",
  },
  "voyager-2": {
    timeMs: Date.UTC(1977, 7, 20, 14, 29, 0),
    sourceUrl: "https://science.nasa.gov/mission/voyager/voyager-2/",
  },
  "new-horizons": {
    timeMs: Date.UTC(2006, 0, 19, 19, 0, 0),
    sourceUrl: "https://science.nasa.gov/mission/new-horizons/",
  },
  [BEPICOLOMBO_ID]: {
    timeMs: BEPICOLOMBO_LAUNCH_TIME_MS,
    sourceUrl: BEPICOLOMBO_FACTS_URL,
    replayEndTimeMs: BEPICOLOMBO_REPLAY_END_TIME_MS,
    bridgeLaunchGap: false,
    replayNote:
      "Playback begins about 27 minutes after liftoff. Flyby views align the spacecraft to the planets rendered by Atlas.",
  },
};

export const SPACECRAFT_EPHEMERIS_METADATA = {
  source: rawEphemerides.source,
  sourceUrl: rawEphemerides.sourceUrl,
  generatedAt: rawEphemerides.generatedAt,
  centre: rawEphemerides.centre,
  frame: rawEphemerides.frame,
  correction: rawEphemerides.correction,
  units: rawEphemerides.units,
  interpolation: rawEphemerides.interpolation,
} as const;

export function getSpacecraftEphemerisMetadata(id: SpacecraftId): EphemerisMetadata {
  return records[id].metadata ?? SPACECRAFT_EPHEMERIS_METADATA;
}

export function getSpacecraftReplayEndTime(id: MissionReplaySpacecraftId, nowMs: number) {
  const { endTimeMs } = getSpacecraftEphemerisCoverage(id);
  return Math.min(nowMs, endTimeMs, SPACECRAFT_MISSION_LAUNCHES[id].replayEndTimeMs ?? endTimeMs);
}

export function getSpacecraftTrajectoryAnchorTimes(id: SpacecraftId) {
  const times = [];
  for (const { startTimeMs, endTimeMs, stepMs } of records[id].trajectorySampling ?? []) {
    for (let time = startTimeMs; time < endTimeMs; time += stepMs) times.push(time);
    times.push(endTimeMs);
  }
  return times;
}

export function isSpacecraftId(id: string): id is SpacecraftId {
  return (SPACECRAFT_IDS as readonly string[]).includes(id);
}

export function isMissionReplaySpacecraftId(id: string): id is MissionReplaySpacecraftId {
  return (MISSION_REPLAY_SPACECRAFT_IDS as readonly string[]).includes(id);
}

export function isEarthOrbitingSpacecraftId(
  id: string,
): id is (typeof EARTH_ORBITING_SPACECRAFT_IDS)[number] {
  return (EARTH_ORBITING_SPACECRAFT_IDS as readonly string[]).includes(id);
}

export function getSpacecraftMissionLaunch(id: MissionReplaySpacecraftId): SpacecraftMissionLaunch {
  return SPACECRAFT_MISSION_LAUNCHES[id];
}

export function getSpacecraftEphemerisCoverage(id: SpacecraftId): SpacecraftEphemerisCoverage {
  const samples = records[id].samples;
  return {
    startTimeMs: julianDateToUnixTimeMs(samples[0][0]),
    endTimeMs: julianDateToUnixTimeMs(samples[samples.length - 1][0]),
  };
}

export function getSpacecraftState(id: SpacecraftId, timeMs: number): SpacecraftState | null {
  const record = records[id];
  const state = stateAtTime(record.samples, timeMs, record.extrapolateAfterCoverage);
  return state && toHeliocentricState(record, state, timeMs);
}

export function getSpacecraftEncounterPlanet(id: SpacecraftId, timeMs: number) {
  const encounters = records[id].encounterFrames;
  if (!encounters) return null;
  for (const encounter of encounters) {
    const samples = encounter.planetSamples;
    const state = stateAtTime(samples, timeMs);
    if (!state) continue;

    // Blend corrections only at the cruise boundaries, well away from closest approach.
    const blendDurationMs = 12 * 3_600_000;
    const first = julianDateToUnixTimeMs(samples[0][0]);
    const last = julianDateToUnixTimeMs(samples[samples.length - 1][0]);
    const coverage = getSpacecraftEphemerisCoverage(id);
    const progress = Math.max(
      0,
      Math.min(
        1,
        first <= coverage.startTimeMs ? 1 : (timeMs - first) / blendDurationMs,
        last >= coverage.endTimeMs ? 1 : (last - timeMs) / blendDurationMs,
      ),
    );
    return {
      id: encounter.planet,
      positionKm: state.positionKm,
      velocityKmPerSecond: state.velocityKmPerSecond,
      weight: progress * progress * (3 - 2 * progress),
    };
  }
  return null;
}

function stateAtTime(
  samples: readonly StateSample[],
  timeMs: number,
  extrapolateAfterCoverage = false,
): SpacecraftState | null {
  const julianDate = timeMs / (DAY_SECONDS * 1_000) + UNIX_EPOCH_JULIAN_DATE;
  if (julianDate < samples[0][0]) return null;

  if (julianDate >= samples[samples.length - 1][0]) {
    if (julianDate === samples[samples.length - 1][0]) {
      return sampleState(samples[samples.length - 1]);
    }
    if (!extrapolateAfterCoverage) return null;
    return extrapolateState(samples[samples.length - 1], julianDate);
  }

  let low = 0;
  let high = samples.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (samples[middle][0] <= julianDate) low = middle;
    else high = middle;
  }
  return interpolateState(samples[low], samples[high], julianDate);
}

function sampleState(sample: StateSample): SpacecraftState {
  return {
    positionKm: [sample[1], sample[2], sample[3]],
    velocityKmPerSecond: [sample[4], sample[5], sample[6]],
  };
}

function toHeliocentricState(
  record: EphemerisRecord,
  state: SpacecraftState,
  timeMs: number,
): SpacecraftState {
  if (record.centre !== "500@399") return state;

  const velocityStepSeconds = 60;
  const earth = calculatePlanetPositionById("earth", new Date(timeMs));
  const earthBefore = calculatePlanetPositionById(
    "earth",
    new Date(timeMs - velocityStepSeconds * 1_000),
  );
  const earthAfter = calculatePlanetPositionById(
    "earth",
    new Date(timeMs + velocityStepSeconds * 1_000),
  );
  if (!earth || !earthBefore || !earthAfter) return state;

  const earthVelocity: Vector3Tuple = [
    (earthAfter[0] - earthBefore[0]) / (velocityStepSeconds * 2),
    (earthAfter[1] - earthBefore[1]) / (velocityStepSeconds * 2),
    (earthAfter[2] - earthBefore[2]) / (velocityStepSeconds * 2),
  ];
  return {
    positionKm: [
      state.positionKm[0] + earth[0],
      state.positionKm[1] + earth[1],
      state.positionKm[2] + earth[2],
    ],
    velocityKmPerSecond: [
      state.velocityKmPerSecond[0] + earthVelocity[0],
      state.velocityKmPerSecond[1] + earthVelocity[1],
      state.velocityKmPerSecond[2] + earthVelocity[2],
    ],
  };
}

export function getSpacecraftTrail(
  id: SpacecraftId,
  timeMs: number,
  durationDays = 730,
  pointCount = 96,
) {
  const safePointCount = Math.max(2, Math.floor(pointCount));
  const startMs = timeMs - Math.max(1, durationDays) * DAY_SECONDS * 1_000;
  const positions: Vector3Tuple[] = [];
  for (let index = 0; index < safePointCount; index += 1) {
    const fraction = index / (safePointCount - 1);
    const state = getSpacecraftState(id, startMs + (timeMs - startMs) * fraction);
    if (state) positions.push(state.positionKm);
  }
  return positions;
}

function interpolateState(
  start: StateSample,
  end: StateSample,
  julianDate: number,
): SpacecraftState {
  const durationSeconds = (end[0] - start[0]) * DAY_SECONDS;
  const t = (julianDate - start[0]) / (end[0] - start[0]);
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  const dh00 = (6 * t2 - 6 * t) / durationSeconds;
  const dh10 = 3 * t2 - 4 * t + 1;
  const dh01 = (-6 * t2 + 6 * t) / durationSeconds;
  const dh11 = 3 * t2 - 2 * t;
  const position = [0, 1, 2].map(
    (axis) =>
      h00 * start[axis + 1] +
      h10 * durationSeconds * start[axis + 4] +
      h01 * end[axis + 1] +
      h11 * durationSeconds * end[axis + 4],
  ) as unknown as Vector3Tuple;
  const velocity = [0, 1, 2].map(
    (axis) =>
      dh00 * start[axis + 1] + dh10 * start[axis + 4] + dh01 * end[axis + 1] + dh11 * end[axis + 4],
  ) as unknown as Vector3Tuple;
  return { positionKm: position, velocityKmPerSecond: velocity };
}

function extrapolateState(sample: StateSample, julianDate: number): SpacecraftState {
  const elapsedSeconds = (julianDate - sample[0]) * DAY_SECONDS;
  return {
    positionKm: [
      sample[1] + sample[4] * elapsedSeconds,
      sample[2] + sample[5] * elapsedSeconds,
      sample[3] + sample[6] * elapsedSeconds,
    ],
    velocityKmPerSecond: [sample[4], sample[5], sample[6]],
  };
}

function julianDateToUnixTimeMs(julianDate: number) {
  return (julianDate - UNIX_EPOCH_JULIAN_DATE) * DAY_SECONDS * 1_000;
}
