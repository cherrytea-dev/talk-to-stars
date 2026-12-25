import { advanceReplayTime, getReplayDirective, type ReplayTimelineEvent } from "./replayDirector";
import type { FormationBody } from "./formationReplay";

/** Shared lifecycle for all replay actors. The application clock remains the only clock. */
export interface ScenarioPlayback {
  phase: "positioning" | "settling" | "playing" | "complete";
  elapsedSeconds: number;
  phaseElapsedSeconds: number;
  manualRate: boolean;
}

export function createScenarioPlayback(
  phase: ScenarioPlayback["phase"] = "positioning",
): ScenarioPlayback {
  return { phase, elapsedSeconds: 0, phaseElapsedSeconds: 0, manualRate: false };
}

export function prepareScenarioPlayback(
  state: ScenarioPlayback,
  seconds: number,
  ready: boolean,
  settleSeconds: number,
) {
  if (state.phase === "positioning") {
    if (ready) {
      state.phase = "settling";
      state.phaseElapsedSeconds = 0;
    }
    return false;
  }
  if (state.phase !== "settling" || !ready) return false;
  state.phaseElapsedSeconds += Math.max(0, seconds);
  if (state.phaseElapsedSeconds < settleSeconds) return false;
  state.phase = "playing";
  state.elapsedSeconds = 0;
  return true;
}

export function stepScenarioPlayback(
  state: ScenarioPlayback,
  options: {
    actorId: string;
    timeMs: number;
    seconds: number;
    paused: boolean;
    rate: number;
    baselineRate: (elapsedSeconds: number) => number;
    endTimeMs: number;
    events: readonly ReplayTimelineEvent[];
  },
) {
  if (options.paused || state.phase !== "playing")
    return {
      timeMs: options.timeMs,
      rate: options.rate,
      event: null,
      finished: state.phase === "complete",
    };
  const seconds = Number.isFinite(options.seconds) ? Math.max(0, options.seconds) : 0;
  state.elapsedSeconds += seconds;
  const baselineRateDaysPerSecond = state.manualRate
    ? options.rate
    : options.baselineRate(state.elapsedSeconds);
  const directive = getReplayDirective({
    actorId: options.actorId,
    timeMs: options.timeMs,
    baselineRateDaysPerSecond,
    events: state.manualRate ? [] : options.events,
  });
  const timeMs = advanceReplayTime(options.timeMs, seconds, directive, options.endTimeMs);
  const current = getReplayDirective({
    actorId: options.actorId,
    timeMs,
    baselineRateDaysPerSecond,
    events: state.manualRate ? [] : options.events,
  });
  if (timeMs >= options.endTimeMs) state.phase = "complete";
  return {
    timeMs,
    rate: current.rateDaysPerSecond,
    event: current.activeEvent,
    finished: timeMs >= options.endTimeMs,
  };
}

export function seekScenarioPlayback(
  state: ScenarioPlayback,
  timeMs: number,
  startTimeMs: number,
  endTimeMs: number,
) {
  const clampedTime = Math.min(endTimeMs, Math.max(startTimeMs, timeMs));
  state.phase = clampedTime === endTimeMs ? "complete" : "playing";
  state.manualRate = false;
  return clampedTime;
}

export interface ReplayMeter {
  label: string;
  fraction: number;
  marker?: number;
}

export interface ScenarioTimeState {
  id: string;
  phase: ScenarioPlayback["phase"];
  startTime: string;
  endTime: string;
  eventView?: number;
  variant?: number;
  eventObserver?: boolean;
  ruler?: { label: string; pixels: number; readout?: string; meter?: ReplayMeter };
  manualCamera?: boolean;
  formationFollow?: FormationBody;
}
