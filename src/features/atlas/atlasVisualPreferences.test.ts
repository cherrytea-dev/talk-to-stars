import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ATLAS_VISUAL_SETTINGS_STORAGE_KEY,
  DEFAULT_ATLAS_VISUAL_SETTINGS,
  getSavedAtlasVisualSettings,
  normalizeAtlasVisualSettings,
  restoreFactoryAtlasVisualSettings,
  saveAtlasVisualSettings,
} from "./atlasVisualPreferences";

describe("atlas visual preferences", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps factory settings when no saved profile exists", () => {
    expect(getSavedAtlasVisualSettings()).toMatchObject({
      selectionCursorVisible: true,
      labelsVisible: true,
      constellation: { starBrightness: 0.25, starDiameterPixels: 1.2, lineBrightness: 0.15 },
      deepSpace: { brightness: 0.23 },
      l3Stars: { radiusScale: 0.56, brightness: 0.48 },
      orbit: {
        orbitBrightness: 2.35,
        trailEnabled: true,
        trailBrightness: 1.33,
        trailLengthPercent: 32,
        trailOpacity: 0.21,
        trailFade: 3.15,
        trailTaper: 0.24,
      },
    });
  });

  it("updates earlier profiles to the shared appearance while retaining View choices", () => {
    const view = {
      selectionCursorVisible: false,
      labelsVisible: false,
      superclusterBasin: { boundaryVisible: true, velocityVisible: false },
    };
    const values = new Map([
      [
        ATLAS_VISUAL_SETTINGS_STORAGE_KEY,
        JSON.stringify({
          ...view,
          constellation: { starBrightness: 1, starDiameterPixels: 3.6, lineBrightness: 1 },
          l3Stars: { radiusScale: 1, brightness: 1 },
          deepSpace: { brightness: 1 },
          orbit: { orbitBrightness: 1, trailEnabled: false },
        }),
      ],
    ]);
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
      },
    });
    expect(getSavedAtlasVisualSettings()).toEqual({ ...DEFAULT_ATLAS_VISUAL_SETTINGS, ...view });
    const customized = saveAtlasVisualSettings({
      ...getSavedAtlasVisualSettings(),
      orbit: { ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit, trailEnabled: false },
    });
    expect(getSavedAtlasVisualSettings()).toEqual(customized);
    expect(restoreFactoryAtlasVisualSettings()).toEqual(DEFAULT_ATLAS_VISUAL_SETTINGS);
    expect(getSavedAtlasVisualSettings()).toEqual(DEFAULT_ATLAS_VISUAL_SETTINGS);
  });

  it("clamps Atlas tuning to supported ranges", () => {
    expect(
      normalizeAtlasVisualSettings({
        constellation: { starBrightness: 8, starDiameterPixels: 0, lineBrightness: -1 },
        deepSpace: { brightness: 8 },
        l3Stars: { radiusScale: 8, brightness: -1 },
        orbit: {
          orbitBrightness: 8,
          trailEnabled: true,
          trailBrightness: -2,
          trailLengthPercent: 100,
          trailOpacity: 4,
          trailFade: 0,
          trailTaper: 2,
        },
        superclusterBasin: { boundaryVisible: true, velocityVisible: true },
      }),
    ).toEqual({
      selectionCursorVisible: true,
      labelsVisible: true,
      constellation: { starBrightness: 2, starDiameterPixels: 1, lineBrightness: 0 },
      deepSpace: { brightness: 3 },
      l3Stars: { radiusScale: 2, brightness: 0.05 },
      orbit: {
        orbitBrightness: 6,
        trailEnabled: true,
        trailBrightness: 0,
        trailLengthPercent: 75,
        trailOpacity: 1,
        trailFade: 0.2,
        trailTaper: 1,
      },
      superclusterBasin: { boundaryVisible: true, velocityVisible: true },
    });
  });

  it("persists L3 rich-star tuning for Atlas sessions", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
      },
    });

    const saved = saveAtlasVisualSettings({
      ...DEFAULT_ATLAS_VISUAL_SETTINGS,
      l3Stars: { radiusScale: 0.64, brightness: 0.42 },
    });

    expect(values.has(ATLAS_VISUAL_SETTINGS_STORAGE_KEY)).toBe(true);
    expect(getSavedAtlasVisualSettings()).toEqual(saved);
  });

  it("defaults older profiles to visible annotations and rejects malformed flags", () => {
    expect(normalizeAtlasVisualSettings({})).toMatchObject({
      selectionCursorVisible: true,
      labelsVisible: true,
    });
    const malformed = JSON.parse('{"selectionCursorVisible":"false","labelsVisible":0}');
    expect(normalizeAtlasVisualSettings(malformed)).toEqual(DEFAULT_ATLAS_VISUAL_SETTINGS);
  });

  it("persists cursor and label visibility independently across sessions", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
      },
    });
    saveAtlasVisualSettings({ ...DEFAULT_ATLAS_VISUAL_SETTINGS, selectionCursorVisible: false });
    expect(getSavedAtlasVisualSettings()).toMatchObject({
      selectionCursorVisible: false,
      labelsVisible: true,
    });
    saveAtlasVisualSettings({ ...getSavedAtlasVisualSettings(), labelsVisible: false });
    saveAtlasVisualSettings({ ...getSavedAtlasVisualSettings(), selectionCursorVisible: true });
    expect(getSavedAtlasVisualSettings()).toMatchObject({
      selectionCursorVisible: true,
      labelsVisible: false,
    });
  });
});
