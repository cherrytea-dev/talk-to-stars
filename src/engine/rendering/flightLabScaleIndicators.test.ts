import { describe, expect, it, vi } from "vitest";
import { Group, PerspectiveCamera, Vector3 } from "three/webgpu";

import { FlightLab } from "./FlightLab";

function createLab(scaleIndicatorsVisible = true) {
  return Object.assign(Object.create(FlightLab.prototype), {
    timePaused: true,
    scaleIndicatorsVisible,
    scaleIndicatorsRoot: new Group(),
    atlasScaleFrameLayer: { update: vi.fn() },
    camera: new PerspectiveCamera(52),
    originOffset: new Vector3(),
    container: { clientHeight: 900 },
    getActiveAtlasTransition: () => null,
    getAtlasScaleFrameHost: vi.fn(() => null),
    emitState: vi.fn(),
  }) as {
    timePaused: boolean;
    scenarioReplay: object | null;
    scaleIndicatorsRoot: Group;
    atlasScaleFrameLayer: { update: ReturnType<typeof vi.fn> };
    getAtlasScaleFrameHost: ReturnType<typeof vi.fn>;
    toggleTime(): void;
    setScaleIndicatorsVisible(visible: boolean): void;
    updateAtlasScaleFrame(): void;
  };
}

describe("scale guides during simulation playback", () => {
  it("hides cubes immediately on play and restores them on pause", () => {
    const lab = createLab();
    lab.toggleTime();
    expect(lab.timePaused).toBe(false);
    expect(lab.scaleIndicatorsRoot.visible).toBe(false);
    lab.updateAtlasScaleFrame();
    expect(lab.getAtlasScaleFrameHost).not.toHaveBeenCalled();
    expect(lab.atlasScaleFrameLayer.update).not.toHaveBeenCalled();

    lab.toggleTime();
    expect(lab.timePaused).toBe(true);
    expect(lab.scaleIndicatorsRoot.visible).toBe(true);
    lab.updateAtlasScaleFrame();
    expect(lab.atlasScaleFrameLayer.update).toHaveBeenCalledOnce();
  });

  it("keeps the user's guides preference across play and pause", () => {
    const lab = createLab(false);
    lab.toggleTime();
    lab.setScaleIndicatorsVisible(true);
    expect(lab.scaleIndicatorsRoot.visible).toBe(false);
    lab.setScaleIndicatorsVisible(false);
    lab.toggleTime();
    expect(lab.scaleIndicatorsRoot.visible).toBe(false);
  });

  it("syncs clock changes outside the play button and preserves replay suppression", () => {
    const lab = createLab();
    lab.timePaused = false;
    lab.updateAtlasScaleFrame();
    expect(lab.scaleIndicatorsRoot.visible).toBe(false);

    lab.timePaused = true;
    lab.updateAtlasScaleFrame();
    expect(lab.scaleIndicatorsRoot.visible).toBe(true);

    lab.scenarioReplay = { phase: "playing" };
    lab.updateAtlasScaleFrame();
    expect(lab.scaleIndicatorsRoot.visible).toBe(false);
    lab.scenarioReplay = null;
    lab.updateAtlasScaleFrame();
    expect(lab.scaleIndicatorsRoot.visible).toBe(true);
  });
});
