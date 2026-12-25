import { type ReplayEventProfile, type ReplayTimelineEvent } from "../replay/replayDirector";
import type { MissionReplaySpacecraftId } from "./spacecraftEphemeris";
import {
  BEPICOLOMBO_ARRIVAL_URL,
  BEPICOLOMBO_FACTS_URL,
  BEPICOLOMBO_ID,
  BEPICOLOMBO_MTM_SEPARATION_ANIMATION_MS,
  BEPICOLOMBO_MTM_SEPARATION_TIME_MS,
  BEPICOLOMBO_ORBIT_INSERTION_TIME_MS,
  BEPICOLOMBO_SEPARATION_URL,
} from "./bepiColomboMission";
import bepiColombo from "./data/bepiColomboEphemeris.json";

const PLANETARY_FLYBY_PROFILE: ReplayEventProfile = {
  leadDays: 45,
  slowdownDays: 7,
  focusBeforeDays: 1,
  focusAfterDays: 1,
  trailDays: 7,
  approachRateDaysPerSecond: 12,
  focusRateDaysPerSecond: 0.5,
  departureRateDaysPerSecond: 8,
  camera: {
    mode: "actor-target-overview",
    elevationDegrees: 50,
    sideDegrees: 15,
    padding: 1.35,
  },
};

const CLOSE_ENCOUNTER_PROFILE: ReplayEventProfile = {
  ...PLANETARY_FLYBY_PROFILE,
  leadDays: 30,
  slowdownDays: 5,
  trailDays: 5,
  approachRateDaysPerSecond: 10,
};

const BEPICOLOMBO_FLYBY_PROFILE: ReplayEventProfile = {
  ...PLANETARY_FLYBY_PROFILE,
  pacing: "baseline",
  leadDays: 3,
  trailDays: 0.18,
};

export const SPACECRAFT_MISSION_EVENTS: readonly ReplayTimelineEvent<MissionReplaySpacecraftId>[] =
  [
    flyby(
      "pioneer-10-jupiter",
      "pioneer-10",
      "Pioneer 10 at Jupiter",
      "jupiter",
      [1973, 12, 4, 2, 26, 0],
      "https://science.nasa.gov/mission/pioneer-10/",
    ),
    flyby(
      "pioneer-11-jupiter",
      "pioneer-11",
      "Pioneer 11 at Jupiter",
      "jupiter",
      [1974, 12, 3, 5, 22, 0],
      "https://science.nasa.gov/mission/pioneer-11/",
    ),
    flyby(
      "pioneer-11-saturn",
      "pioneer-11",
      "Pioneer 11 at Saturn",
      "saturn",
      [1979, 9, 1, 16, 31, 0],
      "https://science.nasa.gov/mission/pioneer-11/",
    ),
    flyby(
      "voyager-1-jupiter",
      "voyager-1",
      "Voyager 1 at Jupiter",
      "jupiter",
      [1979, 3, 5, 12, 5, 26],
    ),
    flyby(
      "voyager-1-saturn",
      "voyager-1",
      "Voyager 1 at Saturn",
      "saturn",
      [1980, 11, 12, 23, 46, 30],
    ),
    crossing("voyager-1", "termination-shock", "Voyager 1 enters the heliosheath", "2004-12-16"),
    crossing("voyager-1", "heliopause", "Voyager 1 enters interstellar space", "2012-08-25"),
    flyby(
      "voyager-2-jupiter",
      "voyager-2",
      "Voyager 2 at Jupiter",
      "jupiter",
      [1979, 7, 9, 22, 29, 51],
    ),
    flyby(
      "voyager-2-saturn",
      "voyager-2",
      "Voyager 2 at Saturn",
      "saturn",
      [1981, 8, 26, 3, 24, 57],
    ),
    flyby(
      "voyager-2-uranus",
      "voyager-2",
      "Voyager 2 at Uranus",
      "uranus",
      [1986, 1, 24, 17, 59, 47],
    ),
    flyby(
      "voyager-2-neptune",
      "voyager-2",
      "Voyager 2 at Neptune",
      "neptune",
      [1989, 8, 25, 3, 56, 36],
    ),
    crossing(
      "voyager-2",
      "termination-shock",
      "Voyager 2 begins its termination shock crossings",
      "2007-08-30",
    ),
    crossing("voyager-2", "heliopause", "Voyager 2 enters interstellar space", "2018-11-05"),
    flyby(
      "new-horizons-jupiter",
      "new-horizons",
      "New Horizons at Jupiter",
      "jupiter",
      [2007, 2, 28, 5, 43, 40],
      "https://science.nasa.gov/mission/new-horizons/",
    ),
    encounter(
      "new-horizons-pluto",
      "new-horizons",
      "New Horizons at Pluto",
      "pluto",
      [2015, 7, 14, 11, 48, 29],
      "https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=NH-P-LEISA-3-PLUTO-V3.0",
    ),
    ...bepiColombo.encounters.flatMap<ReplayTimelineEvent<MissionReplaySpacecraftId>>((entry) => {
      if (!entry.flybyId || entry.distanceKm === undefined) return [];
      const planet = entry.planet[0].toUpperCase() + entry.planet.slice(1);
      const number = entry.flybyId.split("-")[1];
      return [
        {
          id: `bepicolombo-${entry.flybyId}`,
          actorId: BEPICOLOMBO_ID,
          label: entry.planet === "earth" ? "Earth flyby" : `${planet} flyby ${number}`,
          targetId: entry.planet,
          timeMs: entry.timeMs,
          profile: BEPICOLOMBO_FLYBY_PROFILE,
          sourceUrl: BEPICOLOMBO_FACTS_URL,
          marker: "flyby",
          description: `Closest approach to ${planet}, ${Math.round(entry.distanceKm).toLocaleString("en-US")} km from the planet's centre.`,
          encounterTrail: { beforeMinutes: 90, afterMinutes: 90, stepMinutes: 2 },
        },
      ];
    }),
    {
      id: "bepicolombo-mtm-separation",
      actorId: BEPICOLOMBO_ID,
      label: "Mercury Transfer Module separates",
      timeMs: BEPICOLOMBO_MTM_SEPARATION_TIME_MS,
      profile: {
        ...BEPICOLOMBO_FLYBY_PROFILE,
        pacing: "fixed-phases",
        leadDays: 1.65,
        focusBeforeDays: 0.0125,
        focusAfterDays: (BEPICOLOMBO_MTM_SEPARATION_ANIMATION_MS + 6 * 60_000) / 86_400_000,
        trailDays: 1.65,
        approachRateDaysPerSecond: 0.7,
        focusRateDaysPerSecond: 6 / 1_440,
        departureRateDaysPerSecond: 0.9,
      },
      sourceUrl: BEPICOLOMBO_SEPARATION_URL,
      marker: "separation",
      description:
        "The transfer module and its two solar wings separate. MPO and Mio continue together with Mio's sunshield. The separation motion is illustrative.",
    },
    {
      id: "bepicolombo-mercury-orbit-insertion",
      actorId: BEPICOLOMBO_ID,
      label: "Mercury orbit insertion",
      targetId: "mercury",
      timeMs: BEPICOLOMBO_ORBIT_INSERTION_TIME_MS,
      profile: {
        ...BEPICOLOMBO_FLYBY_PROFILE,
        trailDays: 4,
      },
      sourceUrl: BEPICOLOMBO_ARRIVAL_URL,
      marker: "orbit",
      description:
        "MPO and Mio enter a shared orbit around Mercury. The replay continues through their first orbit.",
      encounterTrail: { beforeMinutes: 180, afterMinutes: 4 * 24 * 60, stepMinutes: 15 },
    },
  ];

type UtcDateParts = readonly [number, number, number, number, number, number];

function flyby(
  id: string,
  actorId: MissionReplaySpacecraftId,
  label: string,
  targetId: string,
  date: UtcDateParts,
  sourceUrl = "https://nssdc.gsfc.nasa.gov/planetary/voyager-periapse.html",
): ReplayTimelineEvent<MissionReplaySpacecraftId> {
  return event(id, actorId, label, targetId, date, sourceUrl, PLANETARY_FLYBY_PROFILE);
}

function encounter(
  id: string,
  actorId: MissionReplaySpacecraftId,
  label: string,
  targetId: string | undefined,
  date: UtcDateParts,
  sourceUrl: string,
): ReplayTimelineEvent<MissionReplaySpacecraftId> {
  return event(id, actorId, label, targetId, date, sourceUrl, CLOSE_ENCOUNTER_PROFILE);
}

function event(
  id: string,
  actorId: MissionReplaySpacecraftId,
  label: string,
  targetId: string | undefined,
  [year, month, day, hour, minute, second]: UtcDateParts,
  sourceUrl: string,
  profile: ReplayEventProfile,
): ReplayTimelineEvent<MissionReplaySpacecraftId> {
  return {
    id,
    actorId,
    label,
    targetId,
    timeMs: Date.UTC(year, month - 1, day, hour, minute, second),
    profile,
    sourceUrl,
    marker: "flyby",
    description: targetId
      ? `Closest approach to ${targetId[0].toUpperCase() + targetId.slice(1)}.`
      : undefined,
  };
}

function crossing(
  actorId: MissionReplaySpacecraftId,
  boundary: string,
  label: string,
  date: string,
): ReplayTimelineEvent<MissionReplaySpacecraftId> {
  // NASA gives calendar dates. Midnight anchors the replay to the published day.
  return {
    actorId,
    id: actorId + "-" + boundary,
    label,
    timeMs: Date.parse(date + "T00:00:00Z"),
    sourceUrl: "https://voyager.gsfc.nasa.gov/mission.html",
    profile: CLOSE_ENCOUNTER_PROFILE,
    marker: "crossing",
    description:
      boundary === "heliopause"
        ? "The spacecraft crosses the heliopause and enters interstellar space."
        : "The spacecraft crosses the solar wind termination shock.",
  };
}

export function getSpacecraftMissionEvents(id: MissionReplaySpacecraftId) {
  return SPACECRAFT_MISSION_EVENTS.filter((event) => event.actorId === id);
}
