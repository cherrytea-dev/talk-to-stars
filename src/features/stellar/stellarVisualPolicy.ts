import { STELLAR_PHOTOSPHERE_MODEL } from "../solar/assetManifest";
import type { SolarScaleMode } from "../solar/solarScale";
import type { AtlasLevel } from "../atlas/atlasLevels";
import { isLocalSolarLevel } from "../atlas/atlasLevels";

/** Diameter of the unresolved local host marker in the Visual system overview. */
export function getStellarMarkerDiameter(pixels: number, level: AtlasLevel, mode: SolarScaleMode, localHost: boolean) {
  return level === "solar" && mode === "overview" && localHost ? Math.max(8, pixels) : pixels;
}

export type StellarSurfaceDetail = typeof STELLAR_PHOTOSPHERE_MODEL.id;

/** Compact remnants have their own disclosed code-native surface in both modes. */
export function getStellarVisualModel(neutronStar: boolean, bodyKind?: string) {
  return neutronStar
    ? "neutron-star-illustrative"
    : bodyKind === "brown-dwarf"
      ? "brown-dwarf-banded-scarlet"
      : STELLAR_PHOTOSPHERE_MODEL.id;
}

export interface ResolvedStarShaderProfile {
  emissionStrength: number;
  surfaceContrast: number;
  shadowBrightness: number;
  highlightWhitening: number;
  centerIntensity: number;
  centerFalloff: number;
  limbDarkeningFloor: number;
  limbIntensity: number;
  limbFresnelPower: number;
  coronaScale: number;
  coronaOpacity: number;
  animationSpeed: number;
}

export interface ResolvedStarEffectSettings {
  spiculeCount: number;
  spiculeLength: number;
  spiculeBaseRadius: number;
  spiculeHeightUniformity: number;
  spiculeOpacity: number;
  spiculeTipOpacity: number;
  coronaScale: number;
  coronaOpacity: number;
  systemGlowPixels: number;
  systemGlowOpacity: number;
}

export type CatalogueStarFamily = "curated" | "constellation" | "streamed-gaia";

export const RICH_CATALOGUE_STAR_STYLE = {
  visualCorePixels: [5.2, 4.1, 3],
  scientificCorePixels: [3.2, 2.4, 1.5],
  visualHaloPixels: [22, 16, 11],
  visualCoreOpacities: [1, 0.92, 0.76],
  scientificCoreOpacities: [0.9, 0.78, 0.62],
  visualHaloOpacities: [0.32, 0.22, 0.13],
} as const;

export interface RichCatalogueInstanceLod {
  coreRadiusScale: number;
  coreOpacityScale: number;
  haloRadiusScale: number;
  haloOpacityScale: number;
}

export function getRichCatalogueDensityContribution(apparentMagnitude: number) {
  const brightness = 1 - smootherstep(1, 11, apparentMagnitude);
  return mix(0.35, 1, brightness);
}

/**
 * Per-instance LOD. Local screen density removes additive halo first, while
 * continuous magnitude lets bright or isolated stars persist longer. The
 * catalogue completes its hand-off before the L4 background reaches full opacity.
 */
export function getRichCatalogueInstanceLod(
  neighbourDensity: number,
  apparentMagnitude: number,
  galacticBlend: number,
): RichCatalogueInstanceLod {
  const density = Math.max(Number.isFinite(neighbourDensity) ? neighbourDensity : 0, 0);
  const brightness = 1 - smootherstep(1, 11, apparentMagnitude);
  const haloCrowding = smootherstep(
    mix(0.15, 0.45, brightness),
    mix(1.8, 4.5, brightness),
    density,
  );
  const coreCrowding = smootherstep(mix(0.8, 1.8, brightness), mix(5, 10, brightness), density);
  const l4Progress = smootherstep(0.05, 1, galacticBlend);
  const haloL4Weight = 1 - smootherstep(0, 0.45, galacticBlend);
  const crowdedCoreOpacity = mix(0.42, 0.65, brightness);
  return {
    coreRadiusScale: mix(1, mix(0.55, 0.72, brightness), coreCrowding) * mix(1, 0.72, l4Progress),
    coreOpacityScale: mix(1, crowdedCoreOpacity, coreCrowding) * (1 - l4Progress),
    haloRadiusScale: mix(1, 0.65, haloCrowding),
    haloOpacityScale: (1 - haloCrowding) ** 1.5 * haloL4Weight,
  };
}

export const STREAMED_GAIA_POINT_STYLE = {
  visualOpacity: 0.48,
  scientificOpacity: 0.58,
} as const;

export interface GaiaCatalogueTransitionWeights {
  detail: number;
  overview: number;
}

/**
 * The legacy point-density model is only a bridge while the atlas moves from
 * the L3 catalogue into the L4 galaxy view. It must not survive as a second
 * point sphere behind the fully established deep-space background.
 */
export function getGalacticDensityHandoffWeight(galacticBlend: number) {
  const galactic = clamp(galacticBlend, 0, 1);
  return 4 * galactic * (1 - galactic);
}

/**
 * Cross-fades the L3 detail catalogue through the sparser overview buffer,
 * then removes both point layers before the L4 background is fully established.
 * Shared sources may be present in both GPU buffers, so their combined weight
 * must never exceed the remaining L3 catalogue light.
 */
export function getGaiaCatalogueTransitionWeights(
  galacticBlend: number,
  localGroupBlend: number,
): GaiaCatalogueTransitionWeights {
  const galactic = clamp(galacticBlend, 0, 1);
  const remainingCatalogue = 1 - galactic;
  const catalogue = 1 - clamp(localGroupBlend, 0, 1);
  return {
    detail: remainingCatalogue * catalogue,
    overview: galactic * remainingCatalogue * catalogue,
  };
}

export function blendGaiaUnresolvedFlux(
  detailFraction: number,
  overviewFraction: number,
  galacticBlend: number,
) {
  return mix(clamp(detailFraction, 0, 1), clamp(overviewFraction, 0, 1), galacticBlend);
}

export function getCatalogueStarRendererTier(family: CatalogueStarFamily) {
  return family === "streamed-gaia" ? "compact-point" : "rich-core-halo";
}

/**
 * Constellation membership must not turn a catalogue star into sky-layer
 * chrome at catalogue scales. L3/L4 stars remain visible regardless of the
 * local star-layer setting; local sky views may hide their endpoint markers.
 */
export function isConstellationCatalogueStarVisible(level: AtlasLevel, starsVisible: boolean) {
  return !isLocalSolarLevel(level) || starsVisible;
}

/** Cross-fade light across L2/L3 independently of the semantic level switch. */
export function getConstellationStarTransitionWeights(
  solarStellarBlend: number,
  starsVisible: boolean,
) {
  const catalogue = clamp(solarStellarBlend, 0, 1);
  return { local: starsVisible ? 1 - catalogue : 0, catalogue };
}

export function getRichCatalogueBrightnessBin(
  _family: Exclude<CatalogueStarFamily, "streamed-gaia">,
  apparentMagnitude: number,
) {
  if (apparentMagnitude <= 5) return 0;
  if (apparentMagnitude <= 8.5) return 1;
  return 2;
}

export const DEFAULT_RESOLVED_STAR_EFFECTS: Readonly<ResolvedStarEffectSettings> = {
  spiculeCount: 816,
  spiculeLength: 0.2,
  spiculeBaseRadius: 0.025,
  spiculeHeightUniformity: 0,
  spiculeOpacity: 0.07,
  spiculeTipOpacity: 0,
  coronaScale: 3.35,
  coronaOpacity: 0.4,
  systemGlowPixels: 70,
  systemGlowOpacity: 0.64,
};

export function normalizeResolvedStarEffects(
  settings: Partial<ResolvedStarEffectSettings>,
): ResolvedStarEffectSettings {
  return {
    spiculeCount: Math.round(
      clamp(settings.spiculeCount ?? DEFAULT_RESOLVED_STAR_EFFECTS.spiculeCount, 0, 1_600),
    ),
    spiculeLength: clamp(
      settings.spiculeLength ?? DEFAULT_RESOLVED_STAR_EFFECTS.spiculeLength,
      0.005,
      0.24,
    ),
    spiculeBaseRadius: clamp(
      settings.spiculeBaseRadius ?? DEFAULT_RESOLVED_STAR_EFFECTS.spiculeBaseRadius,
      0.001,
      0.03,
    ),
    spiculeHeightUniformity: clamp(
      settings.spiculeHeightUniformity ?? DEFAULT_RESOLVED_STAR_EFFECTS.spiculeHeightUniformity,
      0,
      100,
    ),
    spiculeOpacity: clamp(
      settings.spiculeOpacity ?? DEFAULT_RESOLVED_STAR_EFFECTS.spiculeOpacity,
      0,
      1,
    ),
    spiculeTipOpacity: clamp(
      settings.spiculeTipOpacity ?? DEFAULT_RESOLVED_STAR_EFFECTS.spiculeTipOpacity,
      0,
      1,
    ),
    coronaScale: clamp(settings.coronaScale ?? DEFAULT_RESOLVED_STAR_EFFECTS.coronaScale, 1.2, 5),
    coronaOpacity: clamp(
      settings.coronaOpacity ?? DEFAULT_RESOLVED_STAR_EFFECTS.coronaOpacity,
      0,
      1,
    ),
    systemGlowPixels: clamp(
      settings.systemGlowPixels ?? DEFAULT_RESOLVED_STAR_EFFECTS.systemGlowPixels,
      16,
      240,
    ),
    systemGlowOpacity: clamp(
      settings.systemGlowOpacity ?? DEFAULT_RESOLVED_STAR_EFFECTS.systemGlowOpacity,
      0,
      1,
    ),
  };
}

export function getSpiculeHeightFactor(randomHeight: number, uniformityPercent: number) {
  const random = clamp(randomHeight, 0, 1);
  const uniformity = clamp(uniformityPercent, 0, 100) / 100;
  return random * (1 - uniformity) + uniformity;
}

export function shouldResolvedStarUseTransparentPass(opacity: number) {
  return clamp(opacity, 0, 1) < 0.85;
}

/**
 * L3 and above are catalogue-scale views: even bright stars are represented
 * by points there. The layered renderer is reserved for a resolved disk in a
 * local stellar-system frame.
 */
export function shouldUseResolvedStarRenderer(
  level: AtlasLevel,
  diskResolved: boolean,
  localFrameWeight = 0,
) {
  return (
    diskResolved && (isLocalSolarLevel(level) || (level === "stellar" && localFrameWeight > 0))
  );
}

/**
 * The active host star keeps its screen-space glow throughout the local
 * L0–L2 frame. Catalogue points take over at L3 and beyond.
 */
export function shouldShowStellarSystemGlow(
  level: AtlasLevel,
  isLocalHost: boolean,
  overviewMode: boolean,
) {
  return isLocalSolarLevel(level) && isLocalHost && overviewMode;
}

export const LEGACY_SUN_SURFACE_COLORS: Readonly<Record<SolarScaleMode, string>> = {
  overview: "#fff0c8",
  true: "#fff8ea",
};

export const SUN_SURFACE_COLORS: Readonly<Record<SolarScaleMode, string>> = {
  overview: "#ffd27a",
  true: "#ffe6b0",
};

export const SUN_RESOLVED_STAR_APPEARANCE = {
  emissionScale: 1.04,
  highlightWhiteningScale: 0.7,
  centerIntensityScale: 1.05,
  limbWhiteMix: 0.34,
  spiculeWhiteMix: 0.28,
  coronaWhiteMix: 0.22,
  distantGlowWhiteMix: 0.56,
} as const;

/**
 * Resolved stars always retain the same procedural Photosphere and 2D limb. Visual
 * and Scientific are scale/display modes, not competing asset-provenance modes.
 */
export function getStellarSurfaceDetail(_mode: SolarScaleMode): StellarSurfaceDetail {
  return STELLAR_PHOTOSPHERE_MODEL.id;
}

export function hasResolvedStellarSurfaceDetail(mode: SolarScaleMode) {
  return Boolean(getStellarSurfaceDetail(mode));
}

/**
 * Shared visual-mode parameters for every resolved star. Temperature changes
 * energy and corona prominence without selecting a different renderer.
 */
export function getResolvedStarShaderProfile(temperatureKelvin = 5_772): ResolvedStarShaderProfile {
  const temperature = Math.min(20_000, Math.max(2_400, temperatureKelvin));
  const heat = (temperature - 2_400) / (20_000 - 2_400);
  return {
    emissionStrength: 1.12 + heat * 0.18,
    surfaceContrast: 1.42,
    shadowBrightness: 0.28 + heat * 0.06,
    highlightWhitening: 0.18 + heat * 0.22,
    centerIntensity: 0.14 + heat * 0.22,
    centerFalloff: 2.7,
    limbDarkeningFloor: 0.63,
    limbIntensity: 0.72 + heat * 0.38,
    limbFresnelPower: 6.5,
    coronaScale: 2.78,
    coronaOpacity: 0.72 + heat * 0.18,
    animationSpeed: 0.003,
  };
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

function smootherstep(edge0: number, edge1: number, value: number) {
  const progress = clamp((value - edge0) / Math.max(edge1 - edge0, 1e-9), 0, 1);
  return progress * progress * progress * (progress * (progress * 6 - 15) + 10);
}

function mix(start: number, end: number, amount: number) {
  return start + (end - start) * clamp(amount, 0, 1);
}
