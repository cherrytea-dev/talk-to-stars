export type AssetDisplayMode = "visual" | "scientific";
export type AssetEvidenceKind =
  "observation" | "image-derived" | "modeled" | "reconstruction" | "fictional";

export interface VisualAssetRecord {
  id: string;
  localUrl: string;
  sourceUrl: string;
  author: string;
  license: {
    label: string;
    url: string;
  };
  projection: "equirectangular" | "radial-strip";
  resolution: readonly [number, number];
  evidenceKind: AssetEvidenceKind;
  colorProcessing: string;
  allowedModes: readonly AssetDisplayMode[];
  attribution: string;
}

const NASA_MEDIA_GUIDELINES_URL = "https://www.nasa.gov/nasa-brand-center/images-and-media/";
const SOLAR_SYSTEM_SCOPE_TEXTURES_URL = "https://link.solarsystemscope.com/textures/";
const CC_BY_4_URL = "https://creativecommons.org/licenses/by/4.0/";

/** Approved Visual-only illustrative surfaces; stable IDs retain their original Lab names. */
export const EXOPLANET_SURFACE_ASSETS: readonly VisualAssetRecord[] = [
  "Arid_02",
  "Barren_01",
  "Martian_03",
  "Snowy_02",
  "Methane_03",
  "Gaseous_05",
  "Gaseous_19",
].map((name) => ({
  id: `sbs-lab-${name.toLowerCase().replace("_", "-")}`,
  localUrl: `/assets/exoplanet-lab/${name.toLowerCase().replace("_", "-")}.png`,
  sourceUrl: `https://screamingbrainstudios.com/wp-content/uploads/2023/01/${name}-1024x512-1.png`,
  author: "Screaming Brain Studios",
  license: {
    label: "CC0 1.0 Universal",
    url: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  projection: "equirectangular",
  resolution: [1024, 512],
  evidenceKind: "fictional",
  colorProcessing:
    "Unmodified source PNG; runtime luminance conversion tinted by the catalogue display colour in Atlas Visual mode, with original artwork available in Visual Lab. Auto selection includes planetary hosts and exomoons. Selected self-luminous hosts use the Gaseous 05 luminance with illustrative scarlet cloud wisps and temperature-graded emission. Eligible Solar System moons use a separate selection. All maps are illustrative.",
  allowedModes: ["visual"],
  attribution: "Planet Surface Textures by Screaming Brain Studios (CC0)",
}));

export const EXOPLANET_LAB_ASSETS = EXOPLANET_SURFACE_ASSETS;

export const STELLAR_PHOTOSPHERE_MODEL = {
  id: "photosphere-2d-limb",
  renderer: "src/engine/rendering/resolvedStarVisual.ts",
  evidenceKind: "modeled",
  allowedModes: ["visual", "scientific"],
  assumptions:
    "Illustrative convection cells and flowing limb filaments. The Sun uses the original warm palette. Other stars use their display tint.",
  sources: [
    {
      label: "Photosphere · Pavel Boytchev (MIT)",
      url: "https://github.com/boytchev/tsl-textures/blob/main/src/photosphere.js",
    },
    {
      label: "2D coronal flares · sidigrid (CC0)",
      url: "https://godotshaders.com/shader/2d-sun-with-bloom-filter-coronal-flares/",
    },
    { label: "Distributed credits and licenses", url: "/assets/stellar-surface-lab/credits.txt" },
  ],
} as const;

/** Separately approved stellar use of the same licensed bitmap, in both display modes. */
export const BROWN_DWARF_SURFACE_ASSET: VisualAssetRecord = {
  ...EXOPLANET_SURFACE_ASSETS.find((asset) => asset.id === "sbs-lab-gaseous-05")!,
  id: "brown-dwarf-banded-scarlet",
  allowedModes: ["visual", "scientific"],
  colorProcessing:
    "Source luminance mapped to copper/brown belts; narrow positive local detail receives scarlet wisps. Artistic, temperature-graded emission and inspection exposure, not magma, observed cloud maps or measured visible luminosity.",
};

/** Code-native visual models have no bitmap resolution or licensed texture to substitute. */
export const PROCEDURAL_VISUAL_MODELS = [
  STELLAR_PHOTOSPHERE_MODEL,
  {
    id: "neutron-star-illustrative",
    renderer: "src/engine/rendering/neutronStarVisual.ts",
    evidenceKind: "modeled",
    allowedModes: ["visual", "scientific"],
    sourceUrl: "https://science.nasa.gov/universe/glossary/#pulsar",
    attribution:
      "Atlas schematic; catalogue timing from ATNF, illustrative surface and beam geometry",
    assumptions:
      "12 km representative radius; Schwarzschild lensing with catalogue component mass or a 1.4 solar mass proxy; smooth cool-white surface with faint warm regions in visible light, with an optional higher-contrast X-ray view of the spot and crescent for PSR J0030+0451 based on the 2019 NICER model; 35° magnetic obliquity; 10° radio-beam half-angle with illustrative unequal emission sectors in Visual; arbitrary spin axis and phase. Not a resolved image.",
  },
] as const;

export const VISUAL_ASSET_MANIFEST: readonly VisualAssetRecord[] = [
  BROWN_DWARF_SURFACE_ASSET,
  ...EXOPLANET_SURFACE_ASSETS,
  {
    id: "gaia-edr3-all-sky-2k",
    localUrl: "/assets/gaia-edr3-sky.png",
    sourceUrl:
      "https://www.esa.int/ESA_Multimedia/Images/2020/12/The_colour_of_the_sky_from_Gaia_s_Early_Data_Release_32",
    author: "ESA/Gaia/DPAC, acknowledgement to A. Moitinho",
    license: {
      label: "CC BY-SA 3.0 IGO",
      url: "https://creativecommons.org/licenses/by-sa/3.0/igo/",
    },
    projection: "equirectangular",
    resolution: [2160, 1080],
    evidenceKind: "observation",
    colorProcessing: "Integrated all-sky colour map; display exposure differs by atlas blend.",
    allowedModes: ["visual", "scientific"],
    attribution: "ESA/Gaia/DPAC",
  },
  {
    id: "earth-blue-marble-2k",
    localUrl: "/assets/earth-blue-marble.png",
    sourceUrl: "https://visibleearth.nasa.gov/collection/1484/blue-marble?size=small",
    author: "NASA Visible Earth",
    license: { label: "NASA media guidelines", url: NASA_MEDIA_GUIDELINES_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "observation",
    colorProcessing: "Cloud-free true-colour composite.",
    allowedModes: ["visual", "scientific"],
    attribution: "NASA Visible Earth / Blue Marble",
  },
  {
    id: "earth-city-lights-2k",
    localUrl: "/assets/earth-night-lights.png",
    sourceUrl: "https://svs.gsfc.nasa.gov/30003/",
    author: "NASA/Goddard Space Flight Center",
    license: { label: "NASA media guidelines", url: NASA_MEDIA_GUIDELINES_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "observation",
    colorProcessing:
      "DMSP/OLS cloud-free annual night-light composite combined by NASA with a night-tuned Blue Marble base; source downsampled from 4096×2048 for runtime use.",
    allowedModes: ["visual", "scientific"],
    attribution: "NASA/Goddard Space Flight Center",
  },
  {
    id: "earth-blue-marble-clouds-2k",
    localUrl: "/assets/earth-clouds.jpg",
    sourceUrl:
      "https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/",
    author: "NASA Goddard Space Flight Center / Reto Stöckli / Robert Simmon",
    license: { label: "NASA media guidelines", url: NASA_MEDIA_GUIDELINES_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "observation",
    colorProcessing:
      "Static visible-light cloud composite with thermal-infrared polar coverage; source luminance is interpreted as cloud opacity and softly shades the surface below. It is not current weather.",
    allowedModes: ["visual", "scientific"],
    attribution: "NASA Goddard Space Flight Center / Blue Marble",
  },
  {
    id: "moon-lroc-2k",
    localUrl: "/assets/moon-lroc.jpg",
    sourceUrl: "https://svs.gsfc.nasa.gov/4720/",
    author: "NASA Scientific Visualization Studio / LRO",
    license: { label: "NASA media guidelines", url: NASA_MEDIA_GUIDELINES_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "observation",
    colorProcessing: "LRO WAC colour mosaic adapted for rendering.",
    allowedModes: ["visual", "scientific"],
    attribution: "NASA SVS / LRO",
  },
  {
    id: "mars-viking-1440",
    localUrl: "/assets/mars-viking.jpg",
    sourceUrl: "https://science.nasa.gov/3d-resources/mars/",
    author: "NASA/JPL/USGS",
    license: { label: "NASA media guidelines", url: NASA_MEDIA_GUIDELINES_URL },
    projection: "equirectangular",
    resolution: [1440, 720],
    evidenceKind: "image-derived",
    colorProcessing: "Viking mosaic prepared as a global rendering map.",
    allowedModes: ["visual", "scientific"],
    attribution: "NASA/JPL/USGS",
  },
  {
    id: "jupiter-voyager-720",
    localUrl: "/assets/jupiter-voyager.jpg",
    sourceUrl: "https://science.nasa.gov/3d-resources/jupiter/",
    author: "NASA/JPL-Caltech",
    license: { label: "NASA media guidelines", url: NASA_MEDIA_GUIDELINES_URL },
    projection: "equirectangular",
    resolution: [720, 360],
    evidenceKind: "image-derived",
    colorProcessing: "Voyager imagery assembled into a global rendering texture.",
    allowedModes: ["visual", "scientific"],
    attribution: "NASA/JPL-Caltech",
  },
  {
    id: "solar-system-scope-jupiter-2k",
    localUrl: "/assets/solar-system-scope-jupiter-2k.jpg",
    sourceUrl: SOLAR_SYSTEM_SCOPE_TEXTURES_URL,
    author: "Solar System Scope / INOVE",
    license: { label: "CC BY 4.0", url: CC_BY_4_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "reconstruction",
    colorProcessing:
      "NASA-derived imagery tuned by Solar System Scope; colours are intentionally more saturated and gaps may be reconstructed.",
    allowedModes: ["visual", "scientific"],
    attribution: "Solar System Scope texture by INOVE, licensed CC BY 4.0",
  },
  {
    id: "solar-system-scope-sun-2k",
    localUrl: "/assets/solar-system-scope-sun-2k.jpg",
    sourceUrl: SOLAR_SYSTEM_SCOPE_TEXTURES_URL,
    author: "Solar System Scope / INOVE",
    license: { label: "CC BY 4.0", url: CC_BY_4_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "reconstruction",
    colorProcessing: "Neutral luminance detail for the legacy Golden Sun comparison and fictional Meowsa star.",
    allowedModes: ["visual", "scientific"],
    attribution: "Solar System Scope Sun texture by INOVE, licensed CC BY 4.0",
  },
  {
    id: "solar-system-scope-mercury-2k",
    localUrl: "/assets/solar-system-scope-mercury-2k.jpg",
    sourceUrl: SOLAR_SYSTEM_SCOPE_TEXTURES_URL,
    author: "Solar System Scope / INOVE",
    license: { label: "CC BY 4.0", url: CC_BY_4_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "reconstruction",
    colorProcessing:
      "MESSENGER-derived imagery tuned by Solar System Scope; colours are enhanced and unmapped gaps may be reconstructed.",
    allowedModes: ["visual", "scientific"],
    attribution: "Solar System Scope Mercury texture by INOVE, licensed CC BY 4.0",
  },
  {
    id: "solar-system-scope-venus-atmosphere-2k",
    localUrl: "/assets/solar-system-scope-venus-atmosphere-2k.jpg",
    sourceUrl: SOLAR_SYSTEM_SCOPE_TEXTURES_URL,
    author: "Solar System Scope / INOVE",
    license: { label: "CC BY 4.0", url: CC_BY_4_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "reconstruction",
    colorProcessing:
      "Visible Venus cloud deck reconstructed and colour-tuned by Solar System Scope; this is not a surface map beneath the atmosphere.",
    allowedModes: ["visual", "scientific"],
    attribution: "Solar System Scope Venus atmosphere texture by INOVE, licensed CC BY 4.0",
  },
  {
    id: "solar-system-scope-saturn-ring-alpha-2k",
    localUrl: "/assets/solar-system-scope-saturn-ring-alpha-2k.png",
    sourceUrl: SOLAR_SYSTEM_SCOPE_TEXTURES_URL,
    author: "Solar System Scope / INOVE",
    license: { label: "CC BY 4.0", url: CC_BY_4_URL },
    projection: "radial-strip",
    resolution: [2048, 125],
    evidenceKind: "reconstruction",
    colorProcessing:
      "Cassini-informed colour and opacity reconstruction, sampled radially across the ring plane.",
    allowedModes: ["visual", "scientific"],
    attribution: "Solar System Scope Saturn ring texture by INOVE, licensed CC BY 4.0",
  },
  {
    id: "solar-system-scope-uranus-2k",
    localUrl: "/assets/solar-system-scope-uranus-2k.jpg",
    sourceUrl: SOLAR_SYSTEM_SCOPE_TEXTURES_URL,
    author: "Solar System Scope / INOVE",
    license: { label: "CC BY 4.0", url: CC_BY_4_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "reconstruction",
    colorProcessing: "Voyager-informed atmospheric appearance tuned for display.",
    allowedModes: ["visual", "scientific"],
    attribution: "Solar System Scope Uranus texture by INOVE, licensed CC BY 4.0",
  },
  {
    id: "solar-system-scope-neptune-2k",
    localUrl: "/assets/solar-system-scope-neptune-2k.jpg",
    sourceUrl: SOLAR_SYSTEM_SCOPE_TEXTURES_URL,
    author: "Solar System Scope / INOVE",
    license: { label: "CC BY 4.0", url: CC_BY_4_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "reconstruction",
    colorProcessing: "Voyager-informed atmospheric appearance tuned for display.",
    allowedModes: ["visual", "scientific"],
    attribution: "Solar System Scope Neptune texture by INOVE, licensed CC BY 4.0",
  },
  {
    id: "solar-system-scope-ceres-fictional-2k",
    localUrl: "/assets/solar-system-scope-ceres-fictional-2k.jpg",
    sourceUrl: SOLAR_SYSTEM_SCOPE_TEXTURES_URL,
    author: "Solar System Scope / INOVE",
    license: { label: "CC BY 4.0", url: CC_BY_4_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "fictional",
    colorProcessing: "Fictional global display map published in the source's Fictional section.",
    allowedModes: ["visual", "scientific"],
    attribution: "Solar System Scope fictional Ceres texture by INOVE, licensed CC BY 4.0",
  },
  {
    id: "solar-system-scope-haumea-fictional-2k",
    localUrl: "/assets/solar-system-scope-haumea-fictional-2k.jpg",
    sourceUrl: SOLAR_SYSTEM_SCOPE_TEXTURES_URL,
    author: "Solar System Scope / INOVE",
    license: { label: "CC BY 4.0", url: CC_BY_4_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "fictional",
    colorProcessing: "Fictional global display map published in the source's Fictional section.",
    allowedModes: ["visual", "scientific"],
    attribution: "Solar System Scope fictional Haumea texture by INOVE, licensed CC BY 4.0",
  },
  {
    id: "solar-system-scope-makemake-fictional-2k",
    localUrl: "/assets/solar-system-scope-makemake-fictional-2k.jpg",
    sourceUrl: SOLAR_SYSTEM_SCOPE_TEXTURES_URL,
    author: "Solar System Scope / INOVE",
    license: { label: "CC BY 4.0", url: CC_BY_4_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "fictional",
    colorProcessing: "Fictional global display map published in the source's Fictional section.",
    allowedModes: ["visual", "scientific"],
    attribution: "Solar System Scope fictional Makemake texture by INOVE, licensed CC BY 4.0",
  },
  {
    id: "solar-system-scope-eris-fictional-2k",
    localUrl: "/assets/solar-system-scope-eris-fictional-2k.jpg",
    sourceUrl: SOLAR_SYSTEM_SCOPE_TEXTURES_URL,
    author: "Solar System Scope / INOVE",
    license: { label: "CC BY 4.0", url: CC_BY_4_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "fictional",
    colorProcessing: "Fictional global display map published in the source's Fictional section.",
    allowedModes: ["visual", "scientific"],
    attribution: "Solar System Scope fictional Eris texture by INOVE, licensed CC BY 4.0",
  },
  {
    id: "saturn-modeled-720",
    localUrl: "/assets/saturn-modeled.jpg",
    sourceUrl: "https://science.nasa.gov/3d-resources/saturn/",
    author: "NASA/JPL-Caltech",
    license: { label: "NASA media guidelines", url: NASA_MEDIA_GUIDELINES_URL },
    projection: "equirectangular",
    resolution: [720, 360],
    evidenceKind: "modeled",
    colorProcessing: "Fictionalized display texture published with the NASA 3D resource.",
    allowedModes: ["visual", "scientific"],
    attribution: "NASA/JPL-Caltech",
  },
  {
    id: "pluto-new-horizons-2k",
    localUrl: "/assets/pluto-new-horizons.jpg",
    sourceUrl: "https://science.nasa.gov/resource/pluto-global-color-map/",
    author: "NASA/JHUAPL/SwRI",
    license: { label: "NASA media guidelines", url: NASA_MEDIA_GUIDELINES_URL },
    projection: "equirectangular",
    resolution: [2048, 1024],
    evidenceKind: "observation",
    colorProcessing: "Global colour map assembled from New Horizons observations.",
    allowedModes: ["visual", "scientific"],
    attribution: "NASA/JHUAPL/SwRI",
  },
] as const;

export const VISUAL_ASSETS_BY_ID = new Map(
  VISUAL_ASSET_MANIFEST.map((asset) => [asset.id, asset] as const),
);
