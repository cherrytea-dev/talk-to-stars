import {
  materializeCompactBinarySystem,
  COMPACT_BINARY_TRANSFER_STUDIES,
} from "../features/compact-objects/compactBinarySystems";
import { getBlackHoleSystemId } from "../features/cosmos/blackHoleCatalog";
import {
  getStellarDisplayTemperature,
  getStellarSurfaceColor,
  getStellarSurfaceEmissionScale,
} from "../features/stellar/stellarCatalog";
import type { CatalogObject } from "../catalog/types";
import type { ResolvedStarAppearanceSettings } from "../engine/rendering/resolvedStarVisual";
import { LOCAL_VOLUME_PILOT_OBJECTS } from "../features/extragalactic/localVolumePilotCatalog";
import { KOTIKA_PLANET, MEOWSA_STAR } from "../features/fictional/meowsaSystem";
import { SOLAR_OBJECTS } from "../features/solar/solarCatalog";
import {
  LEGACY_SUN_SURFACE_COLORS,
  SUN_RESOLVED_STAR_APPEARANCE,
  SUN_SURFACE_COLORS,
} from "../features/stellar/stellarVisualPolicy";
import { TRAPPIST_PLANETS } from "../features/stellar/trappistSystem";
import { COSMIC_BACKGROUND_SAMPLES } from "./cosmicBackgroundCatalog";
import { EXOPLANET_TEXTURE_SAMPLES } from "./exoplanetTextureCatalog";
import { STELLAR_SURFACES } from "./stellarSurfaceCatalog";
import { WORLD_SPHERE_VARIANTS } from "./worldSphereCatalog";
import { BROWN_DWARF_LAB_SAMPLES } from "./brownDwarfLabCatalog";

import { PULSAR_BEAM_PROFILES } from "../features/neutron-stars/pulsarBeamProfiles";

export type VisualLabGroupId =
  | "comets"
  | "solar"
  | "mercury-impact"
  | "moons"
  | "trappist"
  | "exoplanet-textures"
  | "stars"
  | "stellar-surfaces"
  | "pulsars"
  | "brown-dwarfs"
  | "milky-way"
  | "cosmic-backgrounds"
  | "world-sphere"
  | "local-volume"
  | "laniakea"
  | "cosmic-web"
  | "cosmological-survey"
  | "l3-stars"
  | "constellations"
  | "mass-transfer"
  | "orbits"
  | "quasars"
  | "black-hole"
  | "easter-egg";

export interface VisualLabGroup {
  id: VisualLabGroupId;
  level: string;
  label: string;
  shortLabel: string;
  description: string;
}

export const VISUAL_LAB_GROUPS: readonly VisualLabGroup[] = [
  {
    id: "solar",
    level: "L0",
    label: "Planets + dwarf planets",
    shortLabel: "Solar worlds",
    description: "The eight planets plus Ceres, Pluto, Haumea, Makemake and Eris.",
  },
  {
    id: "comets",
    level: "LAB",
    label: "Comet activity prototype",
    shortLabel: "Comets",
    description: "A Rosetta-derived 67P nucleus and a dust-dynamics comparison.",
  },
  {
    id: "mercury-impact",
    level: "LAB",
    label: "Proto-Mercury × Venus",
    shortLabel: "Mercury impact",
    description:
      "A hypothetical hit-and-run collision that strips most of proto-Mercury’s rocky mantle.",
  },
  {
    id: "moons",
    level: "L0",
    label: "Major moons",
    shortLabel: "Moons",
    description: "The principal resolved satellites already present in the atlas catalogue.",
  },
  {
    id: "trappist",
    level: "L0",
    label: "TRAPPIST-1 planets",
    shortLabel: "TRAPPIST-1",
    description:
      "All seven planets share one radius scale: 1 lab unit per Earth radius. Surface patterns and colours are illustrative.",
  },
  {
    id: "exoplanet-textures",
    level: "LAB",
    label: "Exoplanet surface candidates",
    shortLabel: "Exoplanet skins",
    description:
      "Seven ready-made CC0 maps beside a plain baseline. Auto uses the same appearance policy as Atlas Visual; Scientific keeps a plain surface.",
  },
  {
    id: "easter-egg",
    level: "FICTIONAL",
    label: "Мяуса + Планета Котика",
    shortLabel: "🐾 Easter egg",
    description: "The isolated fictional family system, shown outside the scientific test sets.",
  },
  {
    id: "stars",
    level: "L0–2",
    label: "Resolved star samples",
    shortLabel: "Stars",
    description: "A controlled Solar colour study followed by a compact spectral comparison set.",
  },
  {
    id: "stellar-surfaces",
    level: "LAB",
    label: "Stellar surfaces up close",
    shortLabel: "Stellar surfaces",
    description: "Compare the same solar disk and limb with four surface treatments.",
  },
  {
    id: "pulsars",
    level: "L0–2",
    label: "Pulsar beam appearance",
    shortLabel: "Pulsar beams",
    description:
      "Compare three radio emission profiles on the same rotating neutron star. The side view traces where the radio waves travel.",
  },
  {
    id: "mass-transfer",
    level: "L1–2",
    label: "Binary mass transfer",
    shortLabel: "Mass transfer",
    description:
      "Each pair uses a scaled 3D gas-density snapshot. The outer flow is frozen in the rotating frame. Colour and inner-disk motion are illustrative.",
  },
  {
    id: "brown-dwarfs",
    level: "LAB",
    label: "Brown dwarf atmosphere studies",
    shortLabel: "Brown dwarfs",
    description:
      "Original Gaseous 05, copper bands, scarlet cloud wisps and a cold Y study. Equal display sizes; artistic colour and emission. Scarlet wisps are the approved Atlas baseline.",
  },
  {
    id: "orbits",
    level: "L1–2",
    label: "Orbit guides + motion trails",
    shortLabel: "Orbits",
    description: "A moving body, its orbit guide and a directional trail using Atlas geometry.",
  },
  {
    id: "constellations",
    level: "L2–4",
    label: "L2 constellation figures",
    shortLabel: "Constellations",
    description: "Representative L2 star markers and cultural line figures using Atlas materials.",
  },
  {
    id: "l3-stars",
    level: "L3–4",
    label: "L3 catalogue stars",
    shortLabel: "L3 stars",
    description: "Dense rich-marker preview using the same three core + halo bins as the Atlas.",
  },
  {
    id: "milky-way",
    level: "L4",
    label: "Milky Way comparison",
    shortLabel: "Milky Way",
    description:
      "Nine matched views: the current particle model, a flat scientific reconstruction, Gaia Sky treatments, controlled hybrids and a shared-data Gaia Sky 3.9 far/near/bulge study set.",
  },
  {
    id: "quasars",
    level: "AGN",
    label: "3C 273 · Quasar and host",
    shortLabel: "Quasars",
    description:
      "Orbit the accretion disk and polar jet, or fly in from the elliptical host of 3C 273.",
  },
  {
    id: "black-hole",
    level: "L4",
    label: "Black hole",
    shortLabel: "Black hole",
    description:
      "Sgr A* in 3D: relativistic ray tracing through a modelled accretion flow, with gravitational lensing, redshift and Doppler beaming.",
  },
  {
    id: "cosmic-backgrounds",
    level: "L4–5",
    label: "L4/L5 deep-galaxy backgrounds",
    shortLabel: "Deep backgrounds",
    description:
      "Three flat observation references above three rotatable sky globes: observed 2MASS XSC, its model-completed variant and the current deterministic bake.",
  },
  {
    id: "world-sphere",
    level: "L8",
    label: "L8 world sphere studio",
    shortLabel: "L8 sphere",
    description:
      "An inside-out L8 background study: a neutral extragalactic field, a quiet Planck CMB map and a restrained hybrid of the two.",
  },
  {
    id: "local-volume",
    level: "L5–6",
    label: "Local Volume + L6 gateways",
    shortLabel: "Local Volume",
    description:
      "A distance-preserving J2000 pilot from the Local Group through nearby complexes to Virgo and Fornax.",
  },
  {
    id: "laniakea",
    level: "L8",
    label: "Laniakea density treatments",
    shortLabel: "Laniakea",
    description:
      "Three matched CF4 density views: production points, transparent cloudlets and a continuous soft-splat field.",
  },
  {
    id: "cosmic-web",
    level: "L9",
    label: "Nearby cosmic web",
    shortLabel: "Nearby web",
    description:
      "Observer-centred 2MRS redshift tracers, aggregate density tiles and the explicit survey mask.",
  },
  {
    id: "cosmological-survey",
    level: "L10",
    label: "Evolving cosmic web + DESI",
    shortLabel: "Evolving web",
    description:
      "Compare the current L10 volume, diagnostic cuts, a multiscale morphology prototype, three DESI-calibrated all-sky colour studies, and the exact observed DESI overlay.",
  },
] as const;

const MAJOR_MOON_IDS = new Set([
  "moon",
  "phobos",
  "deimos",
  "io",
  "europa",
  "ganymede",
  "callisto",
  "enceladus",
  "rhea",
  "titan",
  "iapetus",
  "titania",
  "triton",
  "charon",
]);

const DWARF_PLANET_IDS = new Set(["ceres", "pluto", "haumea", "makemake", "eris"]);

export const VISUAL_LAB_SOLAR_OBJECTS: readonly CatalogObject[] = SOLAR_OBJECTS.filter(
  (object) => object.type === "planet" || DWARF_PLANET_IDS.has(object.id),
);

export const VISUAL_LAB_MOONS: readonly CatalogObject[] = SOLAR_OBJECTS.filter((object) =>
  MAJOR_MOON_IDS.has(object.id),
);

export const VISUAL_LAB_TRAPPIST_PLANETS = TRAPPIST_PLANETS;

export const VISUAL_LAB_MEOWSA_OBJECTS = [MEOWSA_STAR, KOTIKA_PLANET] as const;

export const VISUAL_LAB_MILKY_WAY_VARIANTS = [
  {
    id: "milky-way-current",
    name: "Current Atlas",
    note: "24k derived particles",
  },
  {
    id: "milky-way-artistic",
    name: "ESO reconstruction",
    note: "NASA/JPL-Caltech/ESO/R. Hurt",
  },
  {
    id: "milky-way-gaia-sky",
    name: "Gaia Sky adaptation",
    note: "volume + sparse stars",
  },
  {
    id: "milky-way-gaia-sky-particles",
    name: "Gaia Sky 2.2 particles",
    note: "734k stars, gas, H II + dust",
  },
  {
    id: "milky-way-gaia-dr3-hybrid",
    name: "Gaia DR3 hybrid",
    note: "volume dust + diffuse starlight",
  },
  {
    id: "milky-way-gaia-sky-haze",
    name: "Gaia Sky + haze",
    note: "volume + sparse stars + soft emission",
  },
  {
    id: "milky-way-gaia-sky-faithful",
    name: "Gaia Sky 3.9 faithful",
    note: "medium volume + fixed STAR/H II · far LOD",
  },
  {
    id: "milky-way-gaia-sky-close-up",
    name: "Gaia Sky 3.9 close-up",
    note: "shared volume + haze + camera-facing STAR/H II",
  },
  {
    id: "milky-way-gaia-sky-bulge",
    name: "Gaia Sky 3.9 + bulge study",
    note: "close-up + official 2.2 bulge particles",
  },
] as const;

export const VISUAL_LAB_LANIAKEA_VARIANTS = [
  {
    id: "laniakea-points",
    name: "Current points",
    note: "production baseline",
  },
  {
    id: "laniakea-cloudlets",
    name: "Glowing cloudlets",
    note: "transparent 3D kernels",
  },
  {
    id: "laniakea-soft-field",
    name: "Soft density field",
    note: "Gaussian-splat comparison",
  },
] as const;

export interface VisualLabStarSample {
  id: string;
  name: string;
  temperatureKelvin: number;
  radiusSolar: number;
  color: string;
  luminosity: string;
  rocheMassRatio?: number;
  seed?: string;
  segments?: number;
  note?: string;
  appearance?: Partial<ResolvedStarAppearanceSettings>;
}

const v404 = materializeCompactBinarySystem(getBlackHoleSystemId("v404-cygni"))!;
const v404Donor = v404.stars.find((star) => star.id === v404.massTransfers![0].donorId)!;
export const V404_LAB_DONOR: VisualLabStarSample = {
  id: v404Donor.id,
  name: "V404 Cygni · donor",
  radiusSolar: v404Donor.radiusSolar!,
  temperatureKelvin: getStellarDisplayTemperature(v404Donor)!,
  color: "#" + getStellarSurfaceColor(v404Donor, true).getHexString(),
  seed: v404Donor.sourceId,
  rocheMassRatio: v404Donor.rocheFigure!.massRatio,
  segments: 48,
  appearance: { emissionScale: getStellarSurfaceEmissionScale(v404Donor) },
  luminosity: "catalogue component",
  note: "Atlas photosphere · Roche-lobe donor",
};

export const VISUAL_LAB_STARS: readonly VisualLabStarSample[] = [
  {
    id: "star-sun-legacy",
    name: "Sun · Legacy",
    temperatureKelvin: 5_772,
    radiusSolar: 1,
    color: LEGACY_SUN_SURFACE_COLORS.overview,
    luminosity: "solar",
    seed: "sun",
    segments: 96,
    note: "previous production",
  },
  {
    id: "star-sun-current",
    name: "Sun · Current",
    temperatureKelvin: 5_772,
    radiusSolar: 1,
    color: SUN_SURFACE_COLORS.overview,
    luminosity: "solar",
    seed: "sun",
    segments: 96,
    note: "golden production",
    appearance: SUN_RESOLVED_STAR_APPEARANCE,
  },
  {
    id: "star-sun-rosy",
    name: "Sun · Rosy",
    temperatureKelvin: 5_772,
    radiusSolar: 1,
    color: "#ffbd72",
    luminosity: "solar",
    seed: "sun",
    segments: 96,
    note: "amber shadows",
    appearance: {
      emissionScale: 1.03,
      highlightWhiteningScale: 0.62,
      centerIntensityScale: 1.02,
      limbWhiteMix: 0.28,
      spiculeWhiteMix: 0.22,
      coronaWhiteMix: 0.18,
      distantGlowWhiteMix: 0.5,
    },
  },
  {
    id: "star-sun-bright",
    name: "Sun · Bright",
    temperatureKelvin: 5_772,
    radiusSolar: 1,
    color: "#ffe09a",
    luminosity: "solar",
    seed: "sun",
    segments: 96,
    note: "higher energy",
    appearance: {
      emissionScale: 1.15,
      highlightWhiteningScale: 0.82,
      centerIntensityScale: 1.35,
      limbWhiteMix: 0.4,
      spiculeWhiteMix: 0.32,
      coronaWhiteMix: 0.28,
      distantGlowWhiteMix: 0.6,
    },
  },
  V404_LAB_DONOR,
  {
    id: "star-red-dwarf",
    name: "Red dwarf",
    temperatureKelvin: 2_600,
    radiusSolar: 0.12,
    color: "#ff8a68",
    luminosity: "very low",
  },
  {
    id: "star-orange-dwarf",
    name: "Orange dwarf",
    temperatureKelvin: 4_500,
    radiusSolar: 0.72,
    color: "#ffc08a",
    luminosity: "low",
  },
  {
    id: "star-white-dwarf",
    name: "White dwarf",
    temperatureKelvin: 12_000,
    radiusSolar: 0.012,
    color: "#dcecff",
    luminosity: "compact",
  },
  {
    id: "star-blue-giant",
    name: "Blue giant",
    temperatureKelvin: 18_000,
    radiusSolar: 6.5,
    color: "#a9c9ff",
    luminosity: "very high",
  },
  {
    id: "star-red-giant",
    name: "Red giant",
    temperatureKelvin: 3_800,
    radiusSolar: 12,
    color: "#ff9a72",
    luminosity: "high",
  },
  {
    id: "star-altair",
    name: "Altair · rapid rotator",
    temperatureKelvin: 7_700,
    radiusSolar: 1.8483,
    color: "#eef4ff",
    luminosity: "gravity-darkened",
    note: "2.008 × 1.566 R☉ interferometric figure",
  },
  {
    id: "star-achernar",
    name: "Achernar · rapid rotator",
    temperatureKelvin: 15_000,
    radiusSolar: 8.28591,
    color: "#b9d7ff",
    luminosity: "gravity-darkened",
    note: "9.16 × 6.78 R☉ VLTI/PIONIER figure",
  },
] as const;

export function getVisualLabObjectCount(groupId: VisualLabGroupId) {
  if (groupId === "solar") return VISUAL_LAB_SOLAR_OBJECTS.length;
  if (groupId === "moons") return VISUAL_LAB_MOONS.length;
  if (groupId === "exoplanet-textures") return EXOPLANET_TEXTURE_SAMPLES.length;
  if (groupId === "trappist") return VISUAL_LAB_TRAPPIST_PLANETS.length;
  if (groupId === "easter-egg") return VISUAL_LAB_MEOWSA_OBJECTS.length;
  if (groupId === "mass-transfer") return COMPACT_BINARY_TRANSFER_STUDIES.length;
  if (groupId === "pulsars") return PULSAR_BEAM_PROFILES.length;
  if (groupId === "stellar-surfaces") return STELLAR_SURFACES.length;
  if (groupId === "stars") return VISUAL_LAB_STARS.length;
  if (groupId === "brown-dwarfs") return BROWN_DWARF_LAB_SAMPLES.length;
  if (groupId === "milky-way") return VISUAL_LAB_MILKY_WAY_VARIANTS.length;
  if (groupId === "cosmic-backgrounds") return COSMIC_BACKGROUND_SAMPLES.length;
  if (groupId === "world-sphere") return WORLD_SPHERE_VARIANTS.length;
  if (groupId === "local-volume") return LOCAL_VOLUME_PILOT_OBJECTS.length;
  if (groupId === "laniakea") return VISUAL_LAB_LANIAKEA_VARIANTS.length;
  if (groupId === "cosmic-web") return 2;
  if (groupId === "cosmological-survey") return 8;
  if (groupId === "l3-stars" || groupId === "constellations" || groupId === "orbits") return 1;
  return 1;
}
