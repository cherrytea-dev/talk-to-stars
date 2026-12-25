import { afterEach, describe, expect, it, vi } from "vitest";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { FlightLab } from "./FlightLab";
import { EVENT_REPLAYS } from "../../features/replay/eventReplay";

function harness() {
  const controller = {
    speed: 7,
    mode: "flight",
    getUserInteractionRevision: () => 0,
    enterFlightMode() {
      this.mode = "flight";
    },
    finishFlyTo() {
      this.mode = "orbit";
    },
    setSpeed(speed: number) {
      this.speed = speed;
    },
  };
  const state = {
    camera: new PerspectiveCamera(),
    controller,
    selectedId: "earth",
    originOffset: new Vector3(),
    hostChain: { galaxyId: "milky-way" },
    atlasLevel: "solar",
    simulationTimeMs: 123456,
    timePaused: true,
    timeRate: 5,
    getAbsoluteCameraPosition: () => new Vector3(1, 2, 3),
    getTargetPosition: vi.fn(() => new Vector3(123, 0, 0)),
    selectObject(id: string) {
      this.selectedId = id;
    },
    startFlyToSelected() {
      controller.mode = "fly-to";
      this.hostChain = { galaxyId: "ungc-ngc4945" };
    },
    leaveL11BonusForNavigation: vi.fn(),
    syncSceneToOrigin: vi.fn(),
    syncScaleIndicatorsVisibility: vi.fn(),
    emitState: vi.fn(),
    refreshScientificPositions: vi.fn(),
    rebuildOrbits: vi.fn(),
    enterEventScene: vi.fn(),
  };
  return Object.assign(Object.create(FlightLab.prototype), state) as typeof state & {
    replaySelectedScenario(id: string, saved?: object): void;
    skipReplayFlight(): void;
    scenarioReplay: { arrival: { files?: ArrayBuffer[]; load: AbortController } };
    prepareEventArrival(replay: unknown): boolean;
    exitReplay(): void;
  };
}

describe("Anchored local events", () => {
  afterEach(() => vi.unstubAllGlobals());
  const anchored = EVENT_REPLAYS.filter((event) => event.setting);
  it.each(anchored)(
    "gates $id on both arrival and assets, including a skipped approach",
    ({ id, setting }) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => new Promise(() => {})),
      );
      const lab = harness();
      lab.replaySelectedScenario(id);
      const replay = lab.scenarioReplay;
      expect(lab.selectedId).toBe(setting!.anchor);
      expect(lab.controller.mode).toBe("fly-to");
      lab.prepareEventArrival(replay);
      lab.skipReplayFlight();
      lab.prepareEventArrival(replay);
      expect(lab.enterEventScene).not.toHaveBeenCalled();
      replay.arrival.files = [];
      lab.prepareEventArrival(replay);
      expect(lab.enterEventScene).toHaveBeenCalledOnce();
      lab.exitReplay();
      expect(replay.arrival.load.signal.aborted).toBe(true);
      expect(lab).toMatchObject({
        selectedId: "earth",
        hostChain: { galaxyId: "milky-way" },
        simulationTimeMs: 123456,
        timeRate: 5,
        timePaused: true,
      });
      expect(lab.originOffset.toArray()).toEqual([1, 2, 3]);
    },
  );
  it.each(anchored)(
    "keeps $id closed on interrupted travel and bypasses travel for saved frames",
    ({ id }) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => new Promise(() => {})),
      );
      const lab = harness();
      lab.replaySelectedScenario(id);
      lab.scenarioReplay.arrival.files = [];
      lab.prepareEventArrival(lab.scenarioReplay);
      expect(lab.enterEventScene).not.toHaveBeenCalled();
      lab.controller.enterFlightMode();
      expect(lab.prepareEventArrival(lab.scenarioReplay)).toBe(false);
      expect(lab.selectedId).toBe("earth");
      lab.replaySelectedScenario(id, {});
      expect(lab.controller.mode).toBe("flight");
      lab.scenarioReplay.arrival.files = [];
      lab.prepareEventArrival(lab.scenarioReplay);
      expect(lab.enterEventScene).toHaveBeenCalledOnce();
      lab.exitReplay();
    },
  );
});
