const DAY_MS = 86_400_000;

export interface ReplayEventProfile {
  pacing?: "baseline" | "fixed-phases";
  leadDays: number;
  slowdownDays: number;
  focusBeforeDays: number;
  focusAfterDays: number;
  trailDays: number;
  approachRateDaysPerSecond: number;
  focusRateDaysPerSecond: number;
  departureRateDaysPerSecond: number;
  camera: {
    mode: "actor-target-overview";
    elevationDegrees: number;
    sideDegrees: number;
    padding: number;
  };
}

export interface ReplayMilestone {
  id: string;
  label: string;
  timeMs: number;
  description?: string;
  marker?: "start" | "flyby" | "crossing" | "separation" | "orbit" | "reference" | "expansion";
  sourceUrl: string;
}

export interface ReplayTimelineEvent<ActorId extends string = string> extends ReplayMilestone {
  actorId: ActorId;
  targetId?: string;
  profile: ReplayEventProfile;
  encounterTrail?: { beforeMinutes: number; afterMinutes: number; stepMinutes: number };
}

export interface ReplayDirective<ActorId extends string = string> {
  rateDaysPerSecond: number;
  activeEvent: ReplayTimelineEvent<ActorId> | null;
  nextBoundaryTimeMs: number | null;
}

interface ReplayDirectiveOptions<ActorId extends string> {
  actorId: ActorId;
  timeMs: number;
  baselineRateDaysPerSecond: number;
  events: readonly ReplayTimelineEvent<ActorId>[];
}

export function activeReplayEvent<T extends string>(
  events: readonly ReplayTimelineEvent<T>[],
  actorId: string,
  timeMs: number,
) {
  return events.find(
    (event) =>
      event.actorId === actorId &&
      timeMs >= event.timeMs - event.profile.leadDays * DAY_MS &&
      timeMs <= event.timeMs + event.profile.trailDays * DAY_MS,
  );
}

export function getReplayDirective<ActorId extends string>({
  actorId,
  timeMs,
  baselineRateDaysPerSecond,
  events,
}: ReplayDirectiveOptions<ActorId>): ReplayDirective<ActorId> {
  const missionEvents = events.filter(
    (event) => event.actorId === actorId && event.profile.pacing !== "baseline",
  );
  const activeEvent = activeReplayEvent(missionEvents, actorId, timeMs) ?? null;
  const nextBoundary = missionEvents.reduce<number | null>((next, event) => {
    const profile = event.profile;
    const offsets =
      profile.pacing === "fixed-phases"
        ? [
            -profile.leadDays,
            -profile.focusBeforeDays,
            0,
            profile.focusAfterDays,
            profile.trailDays,
          ]
        : [-profile.leadDays];
    const first = offsets.find((days) => event.timeMs + days * DAY_MS > timeMs);
    if (first === undefined) return next;
    const boundary = event.timeMs + first * DAY_MS;
    return next === null ? boundary : Math.min(next, boundary);
  }, null);

  return {
    rateDaysPerSecond: activeEvent
      ? Math.min(baselineRateDaysPerSecond, getEventRateDaysPerSecond(activeEvent, timeMs))
      : baselineRateDaysPerSecond,
    activeEvent,
    nextBoundaryTimeMs: nextBoundary,
  };
}

export function advanceReplayTime(
  timeMs: number,
  elapsedSeconds: number,
  directive: ReplayDirective,
  endTimeMs: number,
) {
  const proposedTime = timeMs + Math.max(0, elapsedSeconds) * directive.rateDaysPerSecond * DAY_MS;
  return Math.min(
    endTimeMs,
    proposedTime,
    directive.nextBoundaryTimeMs ?? Number.POSITIVE_INFINITY,
  );
}

function getEventRateDaysPerSecond(event: ReplayTimelineEvent, timeMs: number) {
  const profile = event.profile;
  const deltaDays = (timeMs - event.timeMs) / DAY_MS;

  if (profile.pacing === "fixed-phases") {
    if (deltaDays < -profile.focusBeforeDays) return profile.approachRateDaysPerSecond;
    if (deltaDays < profile.focusAfterDays) return profile.focusRateDaysPerSecond;
    return profile.departureRateDaysPerSecond;
  }
  if (deltaDays < -profile.slowdownDays) return profile.approachRateDaysPerSecond;
  if (deltaDays < -profile.focusBeforeDays) {
    const progress = inverseLerp(-profile.slowdownDays, -profile.focusBeforeDays, deltaDays);
    return lerp(
      profile.approachRateDaysPerSecond,
      profile.focusRateDaysPerSecond,
      smoothstep(progress),
    );
  }
  if (deltaDays <= profile.focusAfterDays) return profile.focusRateDaysPerSecond;

  const progress = inverseLerp(profile.focusAfterDays, profile.trailDays, deltaDays);
  return lerp(
    profile.focusRateDaysPerSecond,
    profile.departureRateDaysPerSecond,
    smoothstep(progress),
  );
}

function inverseLerp(start: number, end: number, value: number) {
  if (start === end) return 1;
  return Math.min(1, Math.max(0, (value - start) / (end - start)));
}

function lerp(start: number, end: number, amount: number) {
  return start + (end - start) * amount;
}

function smoothstep(amount: number) {
  const clamped = Math.min(1, Math.max(0, amount));
  return clamped * clamped * (3 - 2 * clamped);
}
