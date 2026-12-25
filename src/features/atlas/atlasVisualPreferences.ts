export interface ConstellationVisualSettings {
  starBrightness: number;
  starDiameterPixels: number;
  lineBrightness: number;
}

export interface OrbitVisualSettings {
  orbitBrightness: number;
  trailEnabled: boolean;
  trailBrightness: number;
  trailLengthPercent: number;
  trailOpacity: number;
  trailFade: number;
  trailTaper: number;
}

export interface L3StarVisualSettings {
  radiusScale: number;
  brightness: number;
}

export interface DeepSpaceVisualSettings {
  brightness: number;
}

export interface SuperclusterBasinVisualSettings {
  boundaryVisible: boolean;
  velocityVisible: boolean;
}

export interface AtlasVisualSettings {
  selectionCursorVisible: boolean;
  labelsVisible: boolean;
  constellation: ConstellationVisualSettings;
  deepSpace: DeepSpaceVisualSettings;
  l3Stars: L3StarVisualSettings;
  orbit: OrbitVisualSettings;
  superclusterBasin: SuperclusterBasinVisualSettings;
}

export const DEFAULT_ATLAS_VISUAL_SETTINGS: AtlasVisualSettings = {
  selectionCursorVisible: true,
  labelsVisible: true,
  constellation: {
    starBrightness: 0.25,
    starDiameterPixels: 1.2,
    lineBrightness: 0.15,
  },
  deepSpace: {
    brightness: 0.23,
  },
  l3Stars: {
    radiusScale: 0.56,
    brightness: 0.48,
  },
  orbit: {
    orbitBrightness: 2.35,
    trailEnabled: true,
    trailBrightness: 1.33,
    trailLengthPercent: 32,
    trailOpacity: 0.21,
    trailFade: 3.15,
    trailTaper: 0.24,
  },
  superclusterBasin: {
    boundaryVisible: false,
    velocityVisible: false,
  },
};

export const ATLAS_VISUAL_SETTINGS_STORAGE_KEY = "space-atlas:visual-settings:v1";

// Older profiles stored the previous appearance alongside independent View choices.
const APPEARANCE_REVISION = 2;

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, Number.isFinite(value) ? value : minimum));

export function normalizeAtlasVisualSettings(
  settings: Partial<AtlasVisualSettings> | undefined,
): AtlasVisualSettings {
  const constellation = settings?.constellation;
  const deepSpace = settings?.deepSpace;
  const l3Stars = settings?.l3Stars;
  const orbit = settings?.orbit;
  const superclusterBasin = settings?.superclusterBasin;
  return {
    selectionCursorVisible:
      typeof settings?.selectionCursorVisible === "boolean"
        ? settings.selectionCursorVisible
        : DEFAULT_ATLAS_VISUAL_SETTINGS.selectionCursorVisible,
    labelsVisible:
      typeof settings?.labelsVisible === "boolean"
        ? settings.labelsVisible
        : DEFAULT_ATLAS_VISUAL_SETTINGS.labelsVisible,
    constellation: {
      starBrightness: clamp(
        constellation?.starBrightness ?? DEFAULT_ATLAS_VISUAL_SETTINGS.constellation.starBrightness,
        0,
        2,
      ),
      starDiameterPixels: clamp(
        constellation?.starDiameterPixels ??
          DEFAULT_ATLAS_VISUAL_SETTINGS.constellation.starDiameterPixels,
        1,
        12,
      ),
      lineBrightness: clamp(
        constellation?.lineBrightness ?? DEFAULT_ATLAS_VISUAL_SETTINGS.constellation.lineBrightness,
        0,
        2,
      ),
    },
    deepSpace: {
      brightness: clamp(
        deepSpace?.brightness ?? DEFAULT_ATLAS_VISUAL_SETTINGS.deepSpace.brightness,
        0.1,
        3,
      ),
    },
    l3Stars: {
      radiusScale: clamp(
        l3Stars?.radiusScale ?? DEFAULT_ATLAS_VISUAL_SETTINGS.l3Stars.radiusScale,
        0.2,
        2,
      ),
      brightness: clamp(
        l3Stars?.brightness ?? DEFAULT_ATLAS_VISUAL_SETTINGS.l3Stars.brightness,
        0.05,
        1,
      ),
    },
    orbit: {
      orbitBrightness: clamp(
        orbit?.orbitBrightness ?? DEFAULT_ATLAS_VISUAL_SETTINGS.orbit.orbitBrightness,
        0,
        6,
      ),
      trailEnabled: orbit?.trailEnabled ?? DEFAULT_ATLAS_VISUAL_SETTINGS.orbit.trailEnabled,
      trailBrightness: clamp(
        orbit?.trailBrightness ?? DEFAULT_ATLAS_VISUAL_SETTINGS.orbit.trailBrightness,
        0,
        2,
      ),
      trailLengthPercent: clamp(
        orbit?.trailLengthPercent ?? DEFAULT_ATLAS_VISUAL_SETTINGS.orbit.trailLengthPercent,
        1,
        75,
      ),
      trailOpacity: clamp(
        orbit?.trailOpacity ?? DEFAULT_ATLAS_VISUAL_SETTINGS.orbit.trailOpacity,
        0,
        1,
      ),
      trailFade: clamp(orbit?.trailFade ?? DEFAULT_ATLAS_VISUAL_SETTINGS.orbit.trailFade, 0.2, 5),
      trailTaper: clamp(orbit?.trailTaper ?? DEFAULT_ATLAS_VISUAL_SETTINGS.orbit.trailTaper, 0, 1),
    },
    superclusterBasin: {
      boundaryVisible:
        superclusterBasin?.boundaryVisible ??
        DEFAULT_ATLAS_VISUAL_SETTINGS.superclusterBasin.boundaryVisible,
      velocityVisible:
        superclusterBasin?.velocityVisible ??
        DEFAULT_ATLAS_VISUAL_SETTINGS.superclusterBasin.velocityVisible,
    },
  };
}

export function getSavedAtlasVisualSettings(): AtlasVisualSettings {
  if (typeof window === "undefined") return normalizeAtlasVisualSettings(undefined);
  try {
    const saved = window.localStorage.getItem(ATLAS_VISUAL_SETTINGS_STORAGE_KEY);
    if (!saved) return normalizeAtlasVisualSettings(undefined);
    const profile = JSON.parse(saved) as Partial<AtlasVisualSettings> & {
      appearanceRevision?: number;
    };
    if (profile.appearanceRevision === APPEARANCE_REVISION) {
      return normalizeAtlasVisualSettings(profile);
    }
    return normalizeAtlasVisualSettings({
      selectionCursorVisible: profile.selectionCursorVisible,
      labelsVisible: profile.labelsVisible,
      superclusterBasin: profile.superclusterBasin,
    });
  } catch {
    return normalizeAtlasVisualSettings(undefined);
  }
}

export function saveAtlasVisualSettings(settings: AtlasVisualSettings): AtlasVisualSettings {
  const normalized = normalizeAtlasVisualSettings(settings);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        ATLAS_VISUAL_SETTINGS_STORAGE_KEY,
        JSON.stringify({ ...normalized, appearanceRevision: APPEARANCE_REVISION }),
      );
    } catch {
      // Keep live tuning available when persistence is unavailable.
    }
  }
  return normalized;
}

export function restoreFactoryAtlasVisualSettings(): AtlasVisualSettings {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(ATLAS_VISUAL_SETTINGS_STORAGE_KEY);
    } catch {
      // Factory settings can still be applied to the current preview.
    }
  }
  return normalizeAtlasVisualSettings(undefined);
}
