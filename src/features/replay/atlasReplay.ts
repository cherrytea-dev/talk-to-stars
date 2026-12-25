import { eventTimeline, findEventReplay, type EventReplayId } from "./eventReplay";
import { CRAB_NEBULA } from "../cosmos/crabNebula";
import {
  CRAB_END_MS,
  CRAB_EXPANSION_CALIBRATION,
  CRAB_START_MS,
  CRAB_REFERENCE_AGE_YEARS,
  getCrabReplayRateDaysPerSecond,
} from "../cosmos/crabNebulaEvolution";
import { BEPICOLOMBO_ID } from "../solar/bepiColomboMission";
import {
  getMissionReplayRateDaysPerSecond,
  getOverviewMissionRateDaysPerSecond,
} from "../solar/missionReplay";
import {
  getSpacecraftEphemerisCoverage,
  getSpacecraftEphemerisMetadata,
  getSpacecraftMissionLaunch,
  getSpacecraftReplayEndTime,
  isMissionReplaySpacecraftId,
  type MissionReplaySpacecraftId,
} from "../solar/spacecraftEphemeris";
import { getSpacecraftMissionEvents } from "../solar/spacecraftMissionEvents";
import { getCometEphemerisCoverage, isCometId, type CometId } from "../solar/cometEphemeris";
import { cometReplayWindow } from "../solar/cometReplay";
import {
  SHOEMAKER_START_MS,
  SHOEMAKER_END_MS,
  SHOEMAKER_FRAGMENTS,
  julianToTimeMs,
} from "../solar/shoemakerLevy9";
import type { ReplayMilestone, ReplayTimelineEvent } from "./replayDirector";
import {
  FORMATION_APPROACH_MS,
  FORMATION_END_MS,
  FORMATION_REFERENCE,
  formatFormationReplayTime,
  formationSolverTime,
  isFormationReplayTarget,
} from "./formationReplay";

const DAY_MS = 86_400_000;
const CRAB_EVOLUTION_SOURCE = CRAB_EXPANSION_CALIBRATION.sourceUrl;
const CRAB_MILESTONES: readonly ReplayMilestone[] = [
  {
    id: "supernova",
    label: "Supernova",
    marker: "start",
    timeMs: CRAB_START_MS,
    description: "The reconstruction starts at the 1054 explosion.",
    sourceUrl: CRAB_EVOLUTION_SOURCE,
  },
  {
    id: "flash-peak",
    label: "Flash peak",
    marker: "expansion",
    timeMs: CRAB_START_MS + 5 * DAY_MS,
    description: "The flash reaches peak brightness in the visualization.",
    sourceUrl: CRAB_EVOLUTION_SOURCE,
  },
  {
    id: "afterglow",
    label: "Fading flash",
    marker: "expansion",
    timeMs: CRAB_START_MS + 23 * DAY_MS,
    description: "The flash fades as the ejecta expand.",
    sourceUrl: CRAB_EVOLUTION_SOURCE,
  },
  {
    id: "expanding-ejecta",
    label: "Expanding ejecta",
    marker: "expansion",
    timeMs: CRAB_START_MS + 2 * 365.25 * DAY_MS,
    description: "The expanding gas begins to form the remnant.",
    sourceUrl: CRAB_EVOLUTION_SOURCE,
  },
  {
    id: "differential-expansion",
    label: "Differential expansion",
    marker: "expansion",
    timeMs: CRAB_START_MS + 80 * 365.25 * DAY_MS,
    description:
      "The reconstruction lets different regions of the remnant expand at different rates.",
    sourceUrl: CRAB_EVOLUTION_SOURCE,
  },
  {
    id: "maturing-remnant",
    label: "Maturing remnant",
    marker: "expansion",
    timeMs: Math.ceil(CRAB_START_MS + CRAB_REFERENCE_AGE_YEARS * 0.7 * 365.25 * DAY_MS),
    description: "The visible filaments approach the observed reference geometry.",
    sourceUrl: CRAB_EVOLUTION_SOURCE,
  },
  {
    id: "sitelle-reference",
    label: "SITELLE reference",
    marker: "reference",
    timeMs: CRAB_END_MS,
    description: "The reconstruction reaches the observed 2016 SITELLE geometry.",
    sourceUrl: CRAB_EVOLUTION_SOURCE,
  },
];

interface ReplayDefinition<Id extends string, Kind extends string> {
  id: Id;
  kind: Kind;
  startTimeMs: number;
  endTimeMs: number;
  events: readonly ReplayTimelineEvent<Id>[];
  rateDaysPerSecond(timeMs: number, elapsedSeconds: number, variant?: number): number;
}

export type AtlasReplayDefinition =
  | ReplayDefinition<EventReplayId, "event">
  | (ReplayDefinition<MissionReplaySpacecraftId, "mission"> & {
      overviewCamera?: {
        direction: readonly [number, number, number];
        orbitRadiusAu: number;
        trailDays: number;
      };
    })
  | ReplayDefinition<typeof CRAB_NEBULA.id, "crab">
  | ReplayDefinition<CometId, "comet">
  | ReplayDefinition<"venus" | "mercury", "formation">
  | ReplayDefinition<"jupiter", "impact">;

export function getAtlasReplayDefinition(
  id: string,
  latestTimeMs: number,
): AtlasReplayDefinition | null {
  const event = findEventReplay(id);
  if (event)
    return {
      id: event.id,
      kind: "event",
      startTimeMs: 0,
      endTimeMs: event.endTimeMs,
      events: [],
      rateDaysPerSecond: (timeMs, _, variant = 0) =>
        ((event.setting?.pace?.(timeMs / 1000, variant) ?? 1) * 1000) / DAY_MS,
    };
  if (isFormationReplayTarget(id)) {
    return {
      id,
      kind: "formation",
      startTimeMs: 0,
      endTimeMs: FORMATION_END_MS,
      events: [],
      rateDaysPerSecond: () => 1_000 / DAY_MS,
    };
  }
  if (isCometId(id)) {
    const { start, end } = cometReplayWindow(id);
    return {
      id,
      kind: "comet",
      startTimeMs: start,
      endTimeMs: end,
      events: [],
      rateDaysPerSecond: () => (end - start) / DAY_MS / 45,
    };
  }
  if (id === "jupiter") {
    return {
      id,
      kind: "impact",
      startTimeMs: SHOEMAKER_START_MS,
      endTimeMs: SHOEMAKER_END_MS,
      events: [],
      rateDaysPerSecond: () => (SHOEMAKER_END_MS - SHOEMAKER_START_MS) / DAY_MS / 75,
    };
  }
  if (id === CRAB_NEBULA.id) {
    return {
      id,
      kind: "crab",
      startTimeMs: CRAB_START_MS,
      endTimeMs: CRAB_END_MS,
      events: [],
      rateDaysPerSecond: getCrabReplayRateDaysPerSecond,
    };
  }
  if (!isMissionReplaySpacecraftId(id)) return null;

  const { startTimeMs } = getSpacecraftEphemerisCoverage(id);
  const endTimeMs = getSpacecraftReplayEndTime(id, latestTimeMs);
  if (endTimeMs <= startTimeMs) return null;
  const overviewCamera =
    id === BEPICOLOMBO_ID
      ? { direction: [0.7, 0.63, 0.4] as const, orbitRadiusAu: 1.22, trailDays: 140 }
      : undefined;
  return {
    id,
    kind: "mission",
    startTimeMs,
    endTimeMs,
    events: getSpacecraftMissionEvents(id).filter((event) => event.timeMs <= endTimeMs),
    overviewCamera,
    rateDaysPerSecond: (timeMs, elapsedSeconds) =>
      overviewCamera
        ? getOverviewMissionRateDaysPerSecond((timeMs - startTimeMs) / DAY_MS)
        : getMissionReplayRateDaysPerSecond(elapsedSeconds),
  };
}

interface AtlasReplayTimeline {
  title: string;
  milestones: readonly ReplayMilestone[];
  coverage: { startTimeMs: number; endTimeMs: number } | null;
  formatTime?: (timeMs: number) => string;
  interpolation?: string;
  note?: string;
  source: string;
  sourceUrl: string;
}

export function getAtlasReplayTimeline(
  id: string,
  startTimeMs: number,
  endTimeMs: number,
): AtlasReplayTimeline | null {
  const event = findEventReplay(id);
  if (event) return eventTimeline(event);
  if (isFormationReplayTarget(id)) {
    const milestones: ReplayMilestone[] = [
      {
        id: "approach",
        label: "Distant approach",
        marker: "start",
        timeMs: 0,
        sourceUrl: FORMATION_REFERENCE,
      },
      {
        id: "close",
        label: "Close approach",
        marker: "flyby",
        timeMs: FORMATION_APPROACH_MS,
        sourceUrl: FORMATION_REFERENCE,
      },
      {
        id: "impact",
        label: "First contact",
        marker: "crossing",
        timeMs: formationSolverTime(0.14),
        sourceUrl: FORMATION_REFERENCE,
      },
      {
        id: "debris",
        label: "Debris flight",
        marker: "separation",
        timeMs: formationSolverTime(0.69),
        sourceUrl: FORMATION_REFERENCE,
      },
      {
        id: "cooling",
        label: "Cooling",
        marker: "expansion",
        timeMs: formationSolverTime(0.85),
        sourceUrl: FORMATION_REFERENCE,
      },
      {
        id: "present",
        label: "Present-day orbits",
        marker: "orbit",
        timeMs: FORMATION_END_MS,
        sourceUrl: FORMATION_REFERENCE,
      },
    ];
    return {
      title: "Formation scenario",
      milestones,
      coverage: null,
      formatTime: formatFormationReplayTime,
      note: "The collision uses a three-layer SPH run. Debris continues in the gravity of the two remnants and is removed on surface contact. The lead-in extrapolates the first calculated motion. Visible Venus spin, cooling and placement on present-day orbits are illustrative. Timeline values are replay seconds.",
      source: "Collision study",
      sourceUrl: FORMATION_REFERENCE,
    };
  }
  if (isCometId(id)) {
    const { perihelion } = cometReplayWindow(id);
    return {
      title: "Comet flyby",
      milestones: [
        {
          id: "approach",
          label: "Approach",
          marker: "start" as const,
          timeMs: startTimeMs,
          sourceUrl: "https://ssd.jpl.nasa.gov/horizons/",
        },
        {
          id: "perihelion",
          label: "Near perihelion",
          marker: "flyby" as const,
          timeMs: perihelion,
          sourceUrl: "https://ssd.jpl.nasa.gov/horizons/",
        },
      ],
      coverage: getCometEphemerisCoverage(id),
      interpolation: "cubic Hermite interpolation; UTC approximates TDB",
      note: "Dust uses an assumed emission model. During replay the tail is enlarged 4× for visibility; brightness is illustrative.",
      source: "NASA/JPL Horizons",
      sourceUrl: "https://ssd.jpl.nasa.gov/horizons/",
    };
  }
  if (id === "jupiter") {
    return {
      title: "Shoemaker–Levy 9 impacts",
      milestones: [
        {
          id: "approach",
          label: "Fragment approach",
          marker: "start" as const,
          timeMs: startTimeMs,
          sourceUrl: "https://ssd.jpl.nasa.gov/horizons/",
        },
        ...SHOEMAKER_FRAGMENTS.filter((fragment) =>
          ["A", "G", "Q1", "W"].includes(fragment.fragment),
        )
          .map((fragment) => ({
            id: `impact-${fragment.fragment}`,
            label: `Fragment ${fragment.fragment}`,
            marker: "flyby" as const,
            timeMs: julianToTimeMs(fragment.impact.jdTdb),
            sourceUrl: "https://ssd.jpl.nasa.gov/horizons/",
          }))
          .filter((event) => event.timeMs <= endTimeMs)
          .sort((a, b) => a.timeMs - b.timeMs),
      ],
      coverage: null,
      note: "Jupiter-centred fragment paths use Horizons data. Impact flashes and fragment sizes are illustrative; impacts use an approximate spherical boundary. Times are at Jupiter, before light travel to Earth.",
      source: "NASA/JPL Horizons",
      sourceUrl: "https://ssd.jpl.nasa.gov/horizons/",
      interpolation: "cubic Hermite",
    };
  }
  if (id === CRAB_NEBULA.id) {
    return {
      title: "Crab Nebula evolution",
      milestones: CRAB_MILESTONES,
      coverage: null,
      note: "The replay reconstructs the remnant's expansion between the 1054 supernova and the 2016 SITELLE observations.",
      source: CRAB_EXPANSION_CALIBRATION.source,
      sourceUrl: CRAB_EVOLUTION_SOURCE,
    };
  }
  if (!isMissionReplaySpacecraftId(id)) return null;
  const launch = getSpacecraftMissionLaunch(id);
  const metadata = getSpacecraftEphemerisMetadata(id);
  const milestones: readonly ReplayMilestone[] = [
    {
      id: "trajectory-start",
      label: "Start of trajectory",
      description: `Launch took place on ${new Date(launch.timeMs).toISOString().slice(0, 10)} UTC. The replay starts with the first available trajectory sample.`,
      marker: "start",
      sourceUrl: launch.sourceUrl,
      timeMs: startTimeMs,
    },
    ...getSpacecraftMissionEvents(id).filter(
      (event) => event.timeMs >= startTimeMs && event.timeMs <= endTimeMs,
    ),
  ];
  return {
    title: "Mission replay",
    milestones,
    coverage: getSpacecraftEphemerisCoverage(id),
    note: launch.replayNote,
    source: metadata.source,
    sourceUrl: metadata.sourceUrl,
    interpolation: metadata.interpolation,
  };
}
