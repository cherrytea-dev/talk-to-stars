import { describe, expect, it } from "vitest";

import { SOLAR_OBJECTS_BY_ID } from "./solarCatalog";
import {
  getSpacecraftEphemerisCoverage,
  MISSION_REPLAY_SPACECRAFT_IDS,
} from "./spacecraftEphemeris";
import { SPACECRAFT_MISSION_EVENTS } from "./spacecraftMissionEvents";

describe("spacecraft mission events", () => {
  it("keeps every event inside its mission ephemeris coverage", () => {
    for (const event of SPACECRAFT_MISSION_EVENTS) {
      const coverage = getSpacecraftEphemerisCoverage(event.actorId);
      expect(event.timeMs).toBeGreaterThanOrEqual(coverage.startTimeMs);
      expect(event.timeMs).toBeLessThanOrEqual(coverage.endTimeMs);
      expect(event.sourceUrl).toMatch(/^https:\/\//);
    }
  });

  it("references catalog targets when a target is available", () => {
    for (const event of SPACECRAFT_MISSION_EVENTS) {
      if (event.targetId) expect(SOLAR_OBJECTS_BY_ID.has(event.targetId)).toBe(true);
    }
  });

  it("provides at least one directed event for every spacecraft", () => {
    for (const id of MISSION_REPLAY_SPACECRAFT_IDS) {
      expect(SPACECRAFT_MISSION_EVENTS.some((event) => event.actorId === id)).toBe(true);
    }
  });
});

it.each([
  ["voyager-1", "2004-12-16", "2012-08-25"],
  ["voyager-2", "2007-08-30", "2018-11-05"],
] as const)(
  "reaches both dated crossings for %s in chronological order after the last planetary flyby",
  (id, shock, heliopause) => {
    const events = SPACECRAFT_MISSION_EVENTS.filter((event) => event.actorId === id);
    expect(events.map((e) => e.timeMs)).toEqual(events.map((e) => e.timeMs).sort((a, b) => a - b));
    expect(events.slice(-2).map((e) => new Date(e.timeMs).toISOString().slice(0, 10))).toEqual([
      shock,
      heliopause,
    ]);
    expect(events.slice(-2).every((e) => !e.targetId)).toBe(true);
  },
);
