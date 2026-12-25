import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_RESOLVED_STAR_EFFECTS } from "./stellarVisualPolicy";
import {
  getSavedResolvedStarEffectDefaults,
  restoreFactoryResolvedStarEffectDefaults,
  saveResolvedStarEffectDefaults,
  STELLAR_EFFECT_DEFAULTS_STORAGE_KEY,
} from "./stellarVisualPreferences";

describe("stellar visual preferences", () => {
  const values = new Map<string, string>();

  beforeEach(() => {
    values.clear();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
      },
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("uses the repository defaults when no preference is saved", () => {
    expect(getSavedResolvedStarEffectDefaults()).toEqual(DEFAULT_RESOLVED_STAR_EFFECTS);
  });

  it("normalizes, saves and reloads the selected defaults", () => {
    const saved = saveResolvedStarEffectDefaults({
      ...DEFAULT_RESOLVED_STAR_EFFECTS,
      spiculeCount: 9_999,
      coronaScale: 4.1,
    });

    expect(saved.spiculeCount).toBe(1_600);
    expect(getSavedResolvedStarEffectDefaults()).toEqual(saved);
  });

  it("clears the preference when factory defaults are restored", () => {
    values.set(STELLAR_EFFECT_DEFAULTS_STORAGE_KEY, "{}");

    expect(restoreFactoryResolvedStarEffectDefaults()).toEqual(DEFAULT_RESOLVED_STAR_EFFECTS);
    expect(values.has(STELLAR_EFFECT_DEFAULTS_STORAGE_KEY)).toBe(false);
  });
});
