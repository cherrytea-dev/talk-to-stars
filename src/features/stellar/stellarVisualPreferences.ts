import {
  DEFAULT_RESOLVED_STAR_EFFECTS,
  normalizeResolvedStarEffects,
  type ResolvedStarEffectSettings,
} from "./stellarVisualPolicy";

export const STELLAR_EFFECT_DEFAULTS_STORAGE_KEY = "space-atlas:stellar-effect-defaults:v1";

export function getSavedResolvedStarEffectDefaults(): ResolvedStarEffectSettings {
  if (typeof window === "undefined") return { ...DEFAULT_RESOLVED_STAR_EFFECTS };

  try {
    const saved = window.localStorage.getItem(STELLAR_EFFECT_DEFAULTS_STORAGE_KEY);
    if (!saved) return { ...DEFAULT_RESOLVED_STAR_EFFECTS };
    const parsed = JSON.parse(saved) as Partial<ResolvedStarEffectSettings>;
    return normalizeResolvedStarEffects({ ...DEFAULT_RESOLVED_STAR_EFFECTS, ...parsed });
  } catch {
    return { ...DEFAULT_RESOLVED_STAR_EFFECTS };
  }
}

export function saveResolvedStarEffectDefaults(
  settings: ResolvedStarEffectSettings,
): ResolvedStarEffectSettings {
  const normalized = normalizeResolvedStarEffects(settings);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STELLAR_EFFECT_DEFAULTS_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Keep the live tuning usable if storage is unavailable or full.
    }
  }
  return normalized;
}

export function restoreFactoryResolvedStarEffectDefaults(): ResolvedStarEffectSettings {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STELLAR_EFFECT_DEFAULTS_STORAGE_KEY);
    } catch {
      // The factory values can still be applied to the current session.
    }
  }
  return { ...DEFAULT_RESOLVED_STAR_EFFECTS };
}
