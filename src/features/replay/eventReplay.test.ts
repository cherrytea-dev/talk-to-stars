import { describe, expect, it } from "vitest";
import { createFlightUrl, readFlightSnapshot } from "../../engine/state/urlState";
import { getAtlasReplayDefinition, getAtlasReplayTimeline } from "./atlasReplay";
import { echoDelay, inspiralFrame, eclipseFrame } from "./eventGeometry";
import { EVENT_REPLAYS } from "./eventReplay";
import { createScenarioPlayback, stepScenarioPlayback } from "./scenarioPlayback";

describe("local Atlas events", () => {
  it.each(EVENT_REPLAYS)("keeps $id on the shared clock, including paused links", (event) => {
    const replay = getAtlasReplayDefinition(event.id, 0)!;
    const timeline = getAtlasReplayTimeline(event.id, 0, replay.endTimeMs)!;
    expect(replay.kind).toBe("event");
    expect(timeline.formatTime?.(1000)).toBe("1.0 s");
    const state = createScenarioPlayback("playing");
    const step = stepScenarioPlayback(state, {
      actorId: replay.id,
      timeMs: 0,
      seconds: 1,
      paused: false,
      rate: 30,
      baselineRate: (elapsed) => replay.rateDaysPerSecond(0, elapsed),
      endTimeMs: replay.endTimeMs,
      events: replay.events,
    });
    expect(step.timeMs).toBeCloseTo(event.id === "tidal-encounter" ? 3500 : 1000);
    const snapshot = {
      scenarioId: event.id,
      selectedId: "earth",
      position: [1, 2, 3] as [number, number, number],
      quaternion: [0, 0, 0, 1] as [number, number, number, number],
      speed: 10,
      timePaused: false,
      simulationTime: new Date(event.milestones[2].timeMs).toISOString(),
      eventView: 2,
      eventPose: [1, 2, 3, 0, 0, 0, 1, 1, 0, 0],
      eventObserver: event.setting?.legend ? true : undefined,
      variant: event.comparison ? 1 : undefined,
    };
    const url = new URL(createFlightUrl(snapshot, "https://example.test/lab/solar"));
    expect(readFlightSnapshot(url.search)).toMatchObject({ ...snapshot, timePaused: true });
    expect(timeline.milestones.every((m) => m.description && m.sourceUrl === event.sourceUrl)).toBe(
      true,
    );
    for (const [variant, option] of (event.comparison?.options ?? []).entries()) {
      url.searchParams.set("alternate", String(variant));
      expect(readFlightSnapshot(url.search)?.variant ?? 0).toBe(variant);
      const times = event.milestones.map((m) => m.timeMs);
      // The short flyby omits intermediate disruption cues.
      const expected =
        event.id === "tidal-encounter" && variant === 2
          ? [0, 30000, 50000, 78000, 120000, 136000]
          : times;
      expect(option.milestones.map((m) => m.timeMs)).toEqual(expected);
      expect(times).toEqual(expect.arrayContaining(expected));
    }
    for (const { view } of event.setting?.scales ?? []) {
      const locked = new URL(createFlightUrl({ ...snapshot, eventView: view }, url.href));
      expect(readFlightSnapshot(locked.search)?.eventView).toBe(view);
    }
    url.searchParams.set("alternate", "3");
    expect(readFlightSnapshot(url.search)?.variant).toBeUndefined();
  });
  it("paces each encounter on the shared clock through the year-end comparison", () => {
    const replay = getAtlasReplayDefinition("tidal-encounter", 0)!;
    for (const [variant, duration] of [40.4, 49, 21].entries()) {
      const state = createScenarioPlayback("playing");
      let timeMs = 0;
      let frames = 0;
      while (timeMs < replay.endTimeMs && frames < 3600) {
        const step = stepScenarioPlayback(state, {
          actorId: replay.id,
          timeMs,
          seconds: 1 / 60,
          paused: false,
          rate: 30,
          baselineRate: (elapsed) => replay.rateDaysPerSecond(timeMs, elapsed, variant),
          endTimeMs: replay.endTimeMs,
          events: replay.events,
        });
        timeMs = step.timeMs;
        frames++;
      }
      expect(state.phase).toBe("complete");
      expect(timeMs).toBe(136000);
      expect(Math.abs(frames / 60 - duration)).toBeLessThan(0.25);
    }
  });
  it("never restores view or comparison flags on ordinary targets", () => {
    const snapshot = readFlightSnapshot(
      "?p=1,2,3&q=0,0,0,1&s=1&scenario=sun&alternate=1&eventView=2&observer=1",
    );
    expect(snapshot?.scenarioId).toBeUndefined();
    expect(snapshot?.eventObserver).toBeUndefined();
    expect(snapshot?.eventView).toBeUndefined();
    expect(snapshot?.variant).toBeUndefined();
  });
  it("enforces equal light arrival time on the echo paraboloid", () => {
    for (const r of [0, 0.5, 2, 4]) {
      const delay = 1.3;
      expect(echoDelay(r, 0, (r * r - delay * delay) / (2 * delay))).toBeCloseTo(delay, 10);
    }
    expect(echoDelay(0, 0, -1)).toBe(2);
    expect(echoDelay(0, 0, 1)).toBe(0);
  });
  it("accelerates the inspiral to surface contact without a singularity", () => {
    expect(inspiralFrame(10).radius).toBeCloseTo(0.43);
    expect(inspiralFrame(11)).toEqual(inspiralFrame(10));
    expect(inspiralFrame(9).phase - inspiralFrame(8).phase).toBeGreaterThan(inspiralFrame(1).phase);
    expect(inspiralFrame(0).radius).toBeGreaterThan(inspiralFrame(8).radius);
  });
  it("passes near the published impact parameter at greatest eclipse", () => {
    const { x, y, separation } = eclipseFrame(14);
    expect(Math.hypot(x, y)).toBeCloseTo(0.3431, 3);
    expect(separation).toBe(0);
    expect(eclipseFrame(10).separation).toBeLessThan(-0.0566);
    expect(eclipseFrame(17).separation).toBeGreaterThan(0.0566);
    expect(eclipseFrame(20).x).toBeGreaterThan(x);
  });
});
