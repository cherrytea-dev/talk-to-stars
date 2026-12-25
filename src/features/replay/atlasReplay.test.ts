import { EVENT_REPLAYS } from "./eventReplay";
import { describe, expect, it } from "vitest";
import { MISSION_REPLAY_SPACECRAFT_IDS } from "../solar/spacecraftEphemeris";
import { COMET_IDS } from "../solar/cometEphemeris";
import { getAtlasReplayDefinition, getAtlasReplayTimeline } from "./atlasReplay";
import { formationFilmProgress, formationSolverTime } from "./formationReplay";
import { getReplayDirective } from "./replayDirector";
import {
  getReplayProgress,
  getReplayTime,
  layoutReplayMilestones,
  replayTimeAnchors,
} from "./replayTimelineLayout";
import { createScenarioPlayback, seekScenarioPlayback } from "./scenarioPlayback";

const latestTime = Date.UTC(2026, 11, 1);

describe("Atlas replay", () => {
  it.each([
    ...MISSION_REPLAY_SPACECRAFT_IDS,
    ...COMET_IDS,
    ...EVENT_REPLAYS.map(({ id }) => id),
    "jupiter",
    "crab-nebula",
    "venus",
    "mercury",
  ])("uses the shared bounds, milestones and seek lifecycle for %s", (id) => {
    const definition = getAtlasReplayDefinition(id, latestTime)!;
    const { startTimeMs, endTimeMs } = definition;
    const { milestones } = getAtlasReplayTimeline(id, startTimeMs, endTimeMs)!;
    expect(milestones[0].timeMs).toBe(startTimeMs);
    expect(milestones.length).toBeGreaterThan(1);
    expect(milestones.every(({ timeMs }) => timeMs >= startTimeMs && timeMs <= endTimeMs)).toBe(
      true,
    );
    expect(
      definition.events.every((event) => milestones.some((milestone) => milestone === event)),
    ).toBe(true);

    const state = createScenarioPlayback();
    expect(seekScenarioPlayback(state, endTimeMs + 1, startTimeMs, endTimeMs)).toBe(endTimeMs);
    expect(state.phase).toBe("complete");
    expect(seekScenarioPlayback(state, startTimeMs - 1, startTimeMs, endTimeMs)).toBe(startTimeMs);
    expect(state.phase).toBe("playing");
  });

  it("uses elapsed replay seconds for the distant approach and collision", () => {
    const definition = getAtlasReplayDefinition("venus", latestTime)!;
    const timeline = getAtlasReplayTimeline("venus", definition.startTimeMs, definition.endTimeMs)!;
    expect(timeline.formatTime?.(0)).toBe("0.0 s");
    const approach = timeline.milestones.find(({ id }) => id === "close")!;
    const impact = timeline.milestones.find(({ id }) => id === "impact")!;
    expect(approach.timeMs).toBe(2_000);
    expect(impact.timeMs).toBeGreaterThan(approach.timeMs);
    expect(timeline.formatTime?.(definition.endTimeMs)).toBe("13.0 s");
  });

  it("stretches only the final two seconds to three and preserves timeline seeking", () => {
    expect(formationSolverTime(0.69)).toBe(8_900);
    expect(formationSolverTime(0.8)).toBe(10_000);
    expect(formationSolverTime(0.9)).toBe(11_500);
    expect(formationSolverTime(1)).toBe(13_000);
    for (const progress of [0, 0.79, 0.8, 0.9, 1]) {
      expect(formationFilmProgress(formationSolverTime(progress))).toBeCloseTo(progress);
    }
  });

  it("keeps crowded milestones in one row on a seekable nonlinear scale", () => {
    const { startTimeMs, endTimeMs } = getAtlasReplayDefinition("bepicolombo", latestTime)!;
    const { milestones } = getAtlasReplayTimeline("bepicolombo", startTimeMs, endTimeMs)!;
    const anchors = replayTimeAnchors(milestones, startTimeMs, endTimeMs);
    const layout = layoutReplayMilestones(milestones, anchors);
    expect(layout.length).toBe(12);
    for (const [index, marker] of layout.entries()) {
      expect(getReplayTime(marker.progress, anchors)).toBe(Math.round(marker.milestone.timeMs));
      if (index) expect(marker.progress).toBeGreaterThan(layout[index - 1].progress);
    }
    for (const time of [startTimeMs, (startTimeMs + endTimeMs) / 2, endTimeMs]) {
      expect(getReplayTime(getReplayProgress(time, anchors), anchors)).toBe(Math.round(time));
    }
  });

  it("runs BepiColombo's flybys at cruise pace and keeps the model separation on screen", () => {
    const replay = getAtlasReplayDefinition("bepicolombo", latestTime)!;
    const directiveAt = (timeMs: number) =>
      getReplayDirective({
        actorId: replay.id,
        timeMs,
        baselineRateDaysPerSecond: replay.rateDaysPerSecond(timeMs, 0),
        events: replay.events,
      });
    expect(directiveAt(replay.startTimeMs).rateDaysPerSecond).toBe(0.05);
    for (const event of replay.events.filter(({ marker }) => marker === "flyby")) {
      expect(directiveAt(event.timeMs).rateDaysPerSecond).toBe(90);
    }
    const separation = replay.events.find(({ marker }) => marker === "separation")!;
    const before = directiveAt(separation.timeMs - 2 * 86_400_000);
    expect(before.nextBoundaryTimeMs).toBe(
      separation.timeMs - separation.profile.leadDays * 86_400_000,
    );
    const approach = directiveAt(separation.timeMs - 10 * 60_000);
    expect(approach.nextBoundaryTimeMs).toBe(separation.timeMs);
    expect(approach.rateDaysPerSecond).toBe(6 / 1_440);
    expect(directiveAt(separation.timeMs + 30 * 60_000).rateDaysPerSecond).toBe(6 / 1_440);
    expect(directiveAt(separation.timeMs + 40 * 60_000).rateDaysPerSecond).toBe(0.9);
    expect(directiveAt(separation.timeMs + 2 * 86_400_000).rateDaysPerSecond).toBe(90);
  });
});
