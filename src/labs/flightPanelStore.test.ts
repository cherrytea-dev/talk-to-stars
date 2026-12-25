import { describe, expect, it, vi } from "vitest";
import type { FlightLabState } from "../engine/rendering/types";
import { DEFAULT_ATLAS_HOST_CHAIN } from "../features/atlas/atlasHostChain";
import { createFlightPanelStore } from "./flightPanelStore";

const earth = {
  atlasLevel: "planetary",
  selectedId: "earth",
  selectedDistance: 1,
  hostChain: DEFAULT_ATLAS_HOST_CHAIN,
  simulationTime: "2026-03-01T00:00:00.000Z",
  replayScenario: null,
  timePaused: true,
} as FlightLabState;

describe("flight panel subscriptions", () => {
  it("publishes live readings without changing the page snapshot", () => {
    const store = createFlightPanelStore(earth);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    const next: FlightLabState = {
      ...earth,
      hostChain: { ...earth.hostChain },
      position: [1, 2, 3],
      selectedDistance: 2,
      simulationTime: "2026-03-02T00:00:00.000Z",
      fps: 34,
      drawCalls: 200,
      atlasTransitionProgress: 0.6,
      observableUniverseDistanceMpc: 0.001,
    };
    store.publish(next);
    expect(store.getSnapshot()).toBe(next);
    expect(store.getPageSnapshot()).toBe(earth);
    unsubscribe();
    store.publish({ ...next, selectedId: "moon" });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getPageSnapshot()).toMatchObject({ selectedId: "moon", selectedDistance: 2 });
  });

  it("refreshes host changes, controls, replay time and the deep-time readouts", () => {
    const store = createFlightPanelStore(earth);
    for (const change of [
      { hostChain: { ...earth.hostChain, localStructureId: "structure" } },
      { hostChain: earth.hostChain },
      { timePaused: false },
      { replayScenario: { id: "voyager-1", phase: "playing", startTime: "1977", endTime: "2026" } },
      { simulationTime: "2026-03-03T00:00:00.000Z" },
      { atlasLevel: "cosmological-survey", replayScenario: null },
      { observableUniverseDistanceMpc: 500 },
    ] satisfies Partial<FlightLabState>[]) {
      const next = { ...store.getSnapshot(), ...change };
      store.publish(next);
      expect(store.getPageSnapshot()).toBe(next);
    }
  });
});
