import { afterEach, describe, expect, it, vi } from "vitest";
import { Mesh, Vector3 } from "three/webgpu";

import { FlightLab } from "./FlightLab";
import {
  DEFAULT_ATLAS_VISUAL_SETTINGS,
  getSavedAtlasVisualSettings,
  type AtlasVisualSettings,
} from "../../features/atlas/atlasVisualPreferences";

function createLab(settings = DEFAULT_ATLAS_VISUAL_SETTINGS) {
  return Object.assign(Object.create(FlightLab.prototype), {
    atlasVisualSettings: { ...settings },
    selectedId: "earth",
    selectionRing: new Mesh(),
    originOffset: new Vector3(),
    objectRuntimes: new Map(),
    exoplanetRuntimes: new Map(),
    stellarRuntimes: new Map(),
    galaxyRuntimes: new Map(),
    galacticLandmarkRuntimes: new Map(),
    clusterScaleRuntimes: new Map(),
    getTargetPosition: vi.fn(() => new Vector3(1, 2, 3)),
    getRuntimeStellarSourceAddress: () => undefined,
    getRuntimeStellarSubsystem: () => undefined,
    isCategorizedSolarObjectVisible: () => true,
    getTargetMarkerRadius: () => 1,
    emitState: vi.fn(),
  }) as {
    atlasVisualSettings: AtlasVisualSettings;
    selectedId: string;
    scaleMode: "overview" | "true";
    selectionRing: Mesh;
    getTargetPosition: ReturnType<typeof vi.fn>;
    emitState: ReturnType<typeof vi.fn>;
    setSelectionCursorVisible(visible: boolean): void;
    setLabelsVisible(visible: boolean): void;
    updateSelectionRing(): void;
  };
}

describe("global selection cursor preference", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the cursor hidden through selection and display-mode changes", () => {
    const lab = createLab();
    lab.setSelectionCursorVisible(false);
    for (const selectedId of ["earth", "moon", "sirius"]) {
      for (const scaleMode of ["overview", "true"] as const) {
        lab.selectedId = selectedId;
        lab.scaleMode = scaleMode;
        lab.updateSelectionRing();
        expect(lab.selectionRing.visible).toBe(false);
        expect(lab.selectedId).toBe(selectedId);
      }
    }
    lab.setSelectionCursorVisible(true);
    expect(lab.selectionRing.visible).toBe(true);
    expect(lab.selectionRing.position.toArray()).toEqual([1, 2, 3]);
    expect(lab.emitState).toHaveBeenCalledTimes(2);
  });

  it("restores the saved flags in a new session and lets labels change independently", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
      },
    });
    const lab = createLab();
    lab.setSelectionCursorVisible(false);
    lab.setLabelsVisible(false);
    const reopened = createLab(getSavedAtlasVisualSettings());
    reopened.updateSelectionRing();
    expect(reopened.selectionRing.visible).toBe(false);
    reopened.setLabelsVisible(true);
    expect(getSavedAtlasVisualSettings()).toMatchObject({
      labelsVisible: true,
      selectionCursorVisible: false,
    });
    expect(reopened.selectionRing.visible).toBe(false);
  });

  it("hides a stale cursor when the selected position is unavailable", () => {
    const lab = createLab();
    lab.getTargetPosition.mockReturnValue(undefined);
    lab.updateSelectionRing();
    expect(lab.selectionRing.visible).toBe(false);
  });
});
