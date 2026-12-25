import { describe, expect, it } from "vitest";

import {
  advanceReplayTime,
  getReplayDirective,
  type ReplayEventProfile,
  type ReplayTimelineEvent,
} from "./replayDirector";

const DAY_MS = 86_400_000;
const EVENT_TIME = Date.UTC(2000, 0, 10);
const PROFILE: ReplayEventProfile = {
  leadDays: 5,
  slowdownDays: 2,
  focusBeforeDays: 0.5,
  focusAfterDays: 0.5,
  trailDays: 2,
  approachRateDaysPerSecond: 10,
  focusRateDaysPerSecond: 0.5,
  departureRateDaysPerSecond: 8,
  camera: {
    mode: "actor-target-overview",
    elevationDegrees: 50,
    sideDegrees: 15,
    padding: 1.35,
  },
};
const EVENTS: readonly ReplayTimelineEvent<"probe-a" | "probe-b">[] = [
  {
    id: "probe-a-event",
    actorId: "probe-a",
    label: "Test flyby",
    timeMs: EVENT_TIME,
    targetId: "planet",
    profile: PROFILE,
    sourceUrl: "https://example.com/event",
  },
];

describe("replay director", () => {
  it("uses the cruise rate outside event windows", () => {
    const directive = getReplayDirective({
      actorId: "probe-a",
      timeMs: EVENT_TIME - 10 * DAY_MS,
      baselineRateDaysPerSecond: 365.25,
      events: EVENTS,
    });

    expect(directive.activeEvent).toBeNull();
    expect(directive.rateDaysPerSecond).toBe(365.25);
  });

  it("slows the clock around the event focus", () => {
    const directive = getReplayDirective({
      actorId: "probe-a",
      timeMs: EVENT_TIME,
      baselineRateDaysPerSecond: 365.25,
      events: EVENTS,
    });

    expect(directive.activeEvent?.id).toBe("probe-a-event");
    expect(directive.rateDaysPerSecond).toBe(0.5);
  });

  it("stops a large time step at the next event boundary", () => {
    const startTime = EVENT_TIME - 6 * DAY_MS;
    const directive = getReplayDirective({
      actorId: "probe-a",
      timeMs: startTime,
      baselineRateDaysPerSecond: 365.25,
      events: EVENTS,
    });

    expect(advanceReplayTime(startTime, 1, directive, EVENT_TIME + 20 * DAY_MS)).toBe(
      EVENT_TIME - PROFILE.leadDays * DAY_MS,
    );
  });

  it("does not apply another actor's events", () => {
    const directive = getReplayDirective({
      actorId: "probe-b",
      timeMs: EVENT_TIME,
      baselineRateDaysPerSecond: 365.25,
      events: EVENTS,
    });

    expect(directive.activeEvent).toBeNull();
  });
});
