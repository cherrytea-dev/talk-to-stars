import { describe, it, expect } from "vitest";
import {
  createScenarioPlayback,
  prepareScenarioPlayback,
  stepScenarioPlayback,
} from "./scenarioPlayback";

describe("shared scenario lifecycle", () => {
  it("waits for both actor assets and camera, then uses the same lifecycle for every actor", () => {
    for (const actorId of ["voyager-1", "crab-nebula"]) {
      const state = createScenarioPlayback();
      expect(prepareScenarioPlayback(state, 10, false, 0.8)).toBe(false);
      expect(state.phase).toBe("positioning");
      expect(prepareScenarioPlayback(state, 1, true, 0.8)).toBe(false);
      expect(prepareScenarioPlayback(state, 0.8, true, 0.8)).toBe(true);
      const options = {
        actorId,
        timeMs: 0,
        seconds: 1,
        paused: true,
        rate: 1,
        baselineRate: () => 2,
        endTimeMs: 5 * 86400000,
        events: [],
      };
      expect(stepScenarioPlayback(state, options).timeMs).toBe(0);
      expect(state.elapsedSeconds).toBe(0);
      expect(stepScenarioPlayback(state, { ...options, paused: false }).timeMs).toBe(2 * 86400000);
      state.manualRate = true;
      expect(stepScenarioPlayback(state, { ...options, paused: false, rate: 3 }).timeMs).toBe(
        3 * 86400000,
      );
      expect(stepScenarioPlayback(state, { ...options, paused: false, seconds: 20 }).timeMs).toBe(
        options.endTimeMs,
      );
      expect(state.phase).toBe("complete");
    }
  });
});
