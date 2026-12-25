import { Matrix4, Quaternion, Vector3 } from "three/webgpu";

export type SurfaceKind =
  "observed mosaic" | "image-derived map" | "modeled map" | "reconstructed map" | "fictional map";

export interface SurfaceProfile {
  assetId: string;
  textureUrl: string;
  kind: SurfaceKind;
  label: string;
  sourceUrl: string;
  note: string;
}

export interface AtmosphereProfile {
  color: string;
  opacity: number;
  trueScale: number;
  readableScale: number;
  note: string;
}

export interface CloudLayerProfile extends SurfaceProfile {
  trueScale: number;
  readableScale: number;
  relativeRotationPeriodHours: number;
}

export interface RingBand {
  innerRadius: number;
  outerRadius: number;
  color: string;
  opacity: number;
}

interface RingProfileBase {
  innerRadius: number;
  outerRadius: number;
  label: string;
  sourceUrl: string;
  note: string;
}

export type RingProfile = RingProfileBase &
  (
    | {
        assetId: string;
        textureUrl: string;
        kind: "reconstructed radial map";
      }
    | {
        bands: readonly RingBand[];
        kind: "procedural radial model";
      }
  );

export interface SolarVisualProfile {
  axialTiltDegrees: number;
  rotationPeriodHours?: number;
  surface?: SurfaceProfile;
  nightSurface?: SurfaceProfile;
  cloudLayer?: CloudLayerProfile;
  atmosphere?: AtmosphereProfile;
  rings?: RingProfile;
}

export const GAIA_SKY_SOURCE_URL =
  "https://www.esa.int/ESA_Multimedia/Images/2020/12/The_colour_of_the_sky_from_Gaia_s_Early_Data_Release_32";
export const PLANETARY_FACT_SHEET_URL = "https://nssdc.gsfc.nasa.gov/planetary/factsheet/";

export const SOLAR_VISUALS: Readonly<Record<string, SolarVisualProfile>> = {
  sun: { axialTiltDegrees: 7.25, rotationPeriodHours: 609.1 },
  mercury: {
    axialTiltDegrees: 0.034,
    rotationPeriodHours: 1_407.6,
    surface: {
      assetId: "solar-system-scope-mercury-2k",
      textureUrl: "/assets/solar-system-scope-mercury-2k.jpg",
      kind: "reconstructed map",
      label: "Solar System Scope Mercury · CC BY 4.0",
      sourceUrl: "https://link.solarsystemscope.com/textures/",
      note: "MESSENGER-derived reconstruction; colours are enhanced and unmapped gaps may contain matched fictional terrain.",
    },
  },
  venus: {
    axialTiltDegrees: 177.4,
    rotationPeriodHours: -5_832.5,
    surface: {
      assetId: "solar-system-scope-venus-atmosphere-2k",
      textureUrl: "/assets/solar-system-scope-venus-atmosphere-2k.jpg",
      kind: "reconstructed map",
      label: "Solar System Scope Venus atmosphere · CC BY 4.0",
      sourceUrl: "https://link.solarsystemscope.com/textures/",
      note: "Reconstructed visible cloud deck; this deliberately does not represent the hidden solid surface.",
    },
    atmosphere: {
      color: "#e9c585",
      opacity: 0.2,
      trueScale: 1.012,
      readableScale: 1.08,
      note: "Opaque cloud-deck display shell; thickness and brightness are enhanced in Visual.",
    },
  },
  earth: {
    axialTiltDegrees: 23.44,
    rotationPeriodHours: 23.934,
    surface: {
      assetId: "earth-blue-marble-2k",
      textureUrl: "/assets/earth-blue-marble.png",
      kind: "observed mosaic",
      label: "NASA Blue Marble",
      sourceUrl: "https://visibleearth.nasa.gov/collection/1484/blue-marble?size=small",
      note: "Satellite observations composited into a cloud-free true-colour global map.",
    },
    nightSurface: {
      assetId: "earth-city-lights-2k",
      textureUrl: "/assets/earth-night-lights.png",
      kind: "observed mosaic",
      label: "NASA Earth’s City Lights",
      sourceUrl: "https://svs.gsfc.nasa.gov/30003/",
      note: "Cloud-free DMSP/OLS composite combined with a night-tuned Blue Marble base; shown only on the stellar night side.",
    },
    cloudLayer: {
      assetId: "earth-blue-marble-clouds-2k",
      textureUrl: "/assets/earth-clouds.jpg",
      kind: "observed mosaic",
      label: "NASA Blue Marble Clouds",
      sourceUrl:
        "https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/",
      note: "Static multi-day MODIS cloud composite rendered as a separate lit deck; it represents plausible coverage, not current weather.",
      trueScale: 1.0015,
      readableScale: 1.0045,
      relativeRotationPeriodHours: 720,
    },
    atmosphere: {
      color: "#4fb4ff",
      opacity: 0.42,
      trueScale: 1.016,
      readableScale: 1.026,
      note: "Thin Rayleigh-like shell: a clearly readable cyan sunlit limb, a clear disc and a faint night edge; thickness is moderately enhanced in Visual mode.",
    },
  },
  moon: {
    axialTiltDegrees: 6.68,
    rotationPeriodHours: 655.72,
    surface: {
      assetId: "moon-lroc-2k",
      textureUrl: "/assets/moon-lroc.jpg",
      kind: "observed mosaic",
      label: "NASA LRO CGI Moon Kit",
      sourceUrl: "https://svs.gsfc.nasa.gov/4720/",
      note: "LRO WAC colour mosaic adapted for rendering; polar gaps use lower-resolution albedo.",
    },
  },
  mars: {
    axialTiltDegrees: 25.19,
    rotationPeriodHours: 24.623,
    surface: {
      assetId: "mars-viking-1440",
      textureUrl: "/assets/mars-viking.jpg",
      kind: "observed mosaic",
      label: "NASA/JPL/USGS Viking mosaic",
      sourceUrl: "https://science.nasa.gov/3d-resources/mars/",
      note: "Viking imagery processed by USGS and prepared by JPL/Caltech as a global map.",
    },
    atmosphere: {
      color: "#e99a73",
      opacity: 0.07,
      trueScale: 1.03,
      readableScale: 1.07,
      note: "Thin-shell display model; colour is explanatory and not a calibrated sky spectrum.",
    },
  },
  jupiter: {
    axialTiltDegrees: 3.13,
    rotationPeriodHours: 9.925,
    rings: {
      innerRadius: 1.29,
      outerRadius: 3.25,
      kind: "procedural radial model",
      label: "Jupiter halo, main ring and gossamer rings",
      sourceUrl: "https://science.nasa.gov/jupiter/jupiter-facts/",
      note: "Dust-ring display model; opacity is strongly enhanced because the real rings are exceptionally faint.",
      bands: [
        { innerRadius: 1.29, outerRadius: 1.76, color: "#8c7163", opacity: 0.1 },
        { innerRadius: 1.76, outerRadius: 1.845, color: "#c39a78", opacity: 0.42 },
        { innerRadius: 1.845, outerRadius: 2.55, color: "#9a7868", opacity: 0.08 },
        { innerRadius: 2.55, outerRadius: 3.25, color: "#80655c", opacity: 0.04 },
      ],
    },
    surface: {
      assetId: "solar-system-scope-jupiter-2k",
      textureUrl: "/assets/solar-system-scope-jupiter-2k.jpg",
      kind: "reconstructed map",
      label: "Solar System Scope Jupiter · CC BY 4.0",
      sourceUrl: "https://link.solarsystemscope.com/textures/",
      note: "NASA-derived reconstruction used in both display modes; colour is intentionally enhanced and mapped gaps may be artistically filled.",
    },
  },
  saturn: {
    axialTiltDegrees: 26.73,
    rotationPeriodHours: 10.656,
    rings: {
      assetId: "solar-system-scope-saturn-ring-alpha-2k",
      textureUrl: "/assets/solar-system-scope-saturn-ring-alpha-2k.png",
      innerRadius: 1.25,
      outerRadius: 2.15,
      kind: "reconstructed radial map",
      label: "Solar System Scope Saturn rings · CC BY 4.0",
      sourceUrl: "https://link.solarsystemscope.com/textures/",
      note: "Cassini-informed colour and opacity reconstruction; not resolved individual ring particles.",
    },
    surface: {
      assetId: "saturn-modeled-720",
      textureUrl: "/assets/saturn-modeled.jpg",
      kind: "modeled map",
      label: "JPL/Caltech modeled texture",
      sourceUrl: "https://science.nasa.gov/3d-resources/saturn/",
      note: "NASA labels this texture fictional; it is used only as a recognizable display model.",
    },
  },
  titan: {
    axialTiltDegrees: 0.33,
    rotationPeriodHours: 382.68,
    atmosphere: {
      color: "#d99a45",
      opacity: 0.18,
      trueScale: 1.025,
      readableScale: 1.09,
      note: "Dense nitrogen-atmosphere display shell; haze thickness and brightness are enhanced.",
    },
  },
  uranus: {
    axialTiltDegrees: 97.77,
    rotationPeriodHours: -17.24,
    surface: {
      assetId: "solar-system-scope-uranus-2k",
      textureUrl: "/assets/solar-system-scope-uranus-2k.jpg",
      kind: "reconstructed map",
      label: "Solar System Scope Uranus · CC BY 4.0",
      sourceUrl: "https://link.solarsystemscope.com/textures/",
      note: "Voyager-informed atmospheric reconstruction with display-tuned colour and contrast.",
    },
    rings: {
      innerRadius: 1.53,
      outerRadius: 4,
      kind: "procedural radial model",
      label: "Uranus narrow-ring system",
      sourceUrl: "https://science.nasa.gov/uranus/facts/",
      note: "Thirteen-ring display model; widths and brightness are enhanced, while the distant dusty Nu and Mu rings remain faint.",
      bands: [
        { innerRadius: 1.53, outerRadius: 1.59, color: "#615957", opacity: 0.08 },
        { innerRadius: 1.63, outerRadius: 1.645, color: "#817775", opacity: 0.36 },
        { innerRadius: 1.65, outerRadius: 1.665, color: "#756d6c", opacity: 0.32 },
        { innerRadius: 1.68, outerRadius: 1.7, color: "#89807d", opacity: 0.42 },
        { innerRadius: 1.74, outerRadius: 1.77, color: "#786f6d", opacity: 0.48 },
        { innerRadius: 1.78, outerRadius: 1.81, color: "#827775", opacity: 0.5 },
        { innerRadius: 1.83, outerRadius: 1.86, color: "#6f6868", opacity: 0.36 },
        { innerRadius: 1.87, outerRadius: 1.9, color: "#817979", opacity: 0.5 },
        { innerRadius: 1.91, outerRadius: 1.935, color: "#716a6a", opacity: 0.42 },
        { innerRadius: 1.955, outerRadius: 1.97, color: "#887e7d", opacity: 0.3 },
        { innerRadius: 1.98, outerRadius: 2.025, color: "#9a8e89", opacity: 0.72 },
        { innerRadius: 2.55, outerRadius: 2.72, color: "#8e655d", opacity: 0.07 },
        { innerRadius: 3.65, outerRadius: 4, color: "#7090a0", opacity: 0.055 },
      ],
    },
  },
  neptune: {
    axialTiltDegrees: 28.32,
    rotationPeriodHours: 16.11,
    surface: {
      assetId: "solar-system-scope-neptune-2k",
      textureUrl: "/assets/solar-system-scope-neptune-2k.jpg",
      kind: "reconstructed map",
      label: "Solar System Scope Neptune · CC BY 4.0",
      sourceUrl: "https://link.solarsystemscope.com/textures/",
      note: "Voyager-informed atmospheric reconstruction with display-tuned colour and contrast.",
    },
    rings: {
      innerRadius: 1.68,
      outerRadius: 2.57,
      kind: "procedural radial model",
      label: "Neptune Galle–Adams ring system",
      sourceUrl: "https://science.nasa.gov/neptune/neptune-facts/",
      note: "Five-ring display model; opacity and widths are enhanced. The clumpy arcs in the outer Adams ring are not yet resolved azimuthally.",
      bands: [
        { innerRadius: 1.68, outerRadius: 1.72, color: "#7a7774", opacity: 0.12 },
        { innerRadius: 2.14, outerRadius: 2.18, color: "#aaa39b", opacity: 0.42 },
        { innerRadius: 2.22, outerRadius: 2.3, color: "#77787b", opacity: 0.08 },
        { innerRadius: 2.32, outerRadius: 2.36, color: "#8d8b89", opacity: 0.18 },
        { innerRadius: 2.53, outerRadius: 2.57, color: "#b2aaa0", opacity: 0.5 },
      ],
    },
  },
  pluto: {
    axialTiltDegrees: 122.53,
    rotationPeriodHours: -153.293,
    surface: {
      assetId: "pluto-new-horizons-2k",
      textureUrl: "/assets/pluto-new-horizons.jpg",
      kind: "observed mosaic",
      label: "NASA/JHUAPL/SwRI New Horizons map",
      sourceUrl: "https://science.nasa.gov/resource/pluto-global-color-map/",
      note: "Global colour map assembled from New Horizons observations; gaps and colour balance are image products, not a live view.",
    },
    atmosphere: {
      color: "#8cb8d0",
      opacity: 0.06,
      trueScale: 1.018,
      readableScale: 1.07,
      note: "Thin nitrogen-atmosphere display shell; thickness and brightness are enhanced for visibility.",
    },
  },
  charon: { axialTiltDegrees: 122.53, rotationPeriodHours: -153.293 },
  ceres: {
    axialTiltDegrees: 4,
    rotationPeriodHours: 9.074,
    surface: {
      assetId: "solar-system-scope-ceres-fictional-2k",
      textureUrl: "/assets/solar-system-scope-ceres-fictional-2k.jpg",
      kind: "fictional map",
      label: "Solar System Scope fictional Ceres · CC BY 4.0",
      sourceUrl: "https://link.solarsystemscope.com/textures/",
      note: "Illustrative fictional global map; it must not be interpreted as the Dawn-observed Ceres mosaic.",
    },
  },
  haumea: {
    axialTiltDegrees: 0,
    surface: {
      assetId: "solar-system-scope-haumea-fictional-2k",
      textureUrl: "/assets/solar-system-scope-haumea-fictional-2k.jpg",
      kind: "fictional map",
      label: "Solar System Scope fictional Haumea · CC BY 4.0",
      sourceUrl: "https://link.solarsystemscope.com/textures/",
      note: "Illustrative fictional global map; surface features are not observationally resolved.",
    },
  },
  makemake: {
    axialTiltDegrees: 0,
    surface: {
      assetId: "solar-system-scope-makemake-fictional-2k",
      textureUrl: "/assets/solar-system-scope-makemake-fictional-2k.jpg",
      kind: "fictional map",
      label: "Solar System Scope fictional Makemake · CC BY 4.0",
      sourceUrl: "https://link.solarsystemscope.com/textures/",
      note: "Illustrative fictional global map; surface features are not observationally resolved.",
    },
  },
  eris: {
    axialTiltDegrees: 0,
    surface: {
      assetId: "solar-system-scope-eris-fictional-2k",
      textureUrl: "/assets/solar-system-scope-eris-fictional-2k.jpg",
      kind: "fictional map",
      label: "Solar System Scope fictional Eris · CC BY 4.0",
      sourceUrl: "https://link.solarsystemscope.com/textures/",
      note: "Illustrative fictional global map; surface features are not observationally resolved.",
    },
  },
};

export function getSurfaceProfile(
  profile: SolarVisualProfile | undefined,
  _mode: "overview" | "true",
) {
  if (!profile) return undefined;
  return profile.surface;
}

export function createGaiaSkyQuaternion() {
  const galacticCentre = equatorialToRendererEcliptic(266.4051, -28.936175).normalize();
  const galacticNorth = equatorialToRendererEcliptic(192.85948, 27.12825)
    .addScaledVector(
      galacticCentre,
      -equatorialToRendererEcliptic(192.85948, 27.12825).dot(galacticCentre),
    )
    .normalize();
  const galacticLongitude90 = new Vector3().crossVectors(galacticCentre, galacticNorth).normalize();
  const basis = new Matrix4().makeBasis(galacticCentre, galacticNorth, galacticLongitude90);
  return new Quaternion().setFromRotationMatrix(basis).normalize();
}

export function equatorialToRendererEcliptic(
  rightAscensionDegrees: number,
  declinationDegrees: number,
) {
  const rightAscension = toRadians(rightAscensionDegrees);
  const declination = toRadians(declinationDegrees);
  const obliquity = toRadians(23.4392911);
  const equatorialX = Math.cos(declination) * Math.cos(rightAscension);
  const equatorialY = Math.cos(declination) * Math.sin(rightAscension);
  const equatorialZ = Math.sin(declination);
  const eclipticX = equatorialX;
  const eclipticY = Math.cos(obliquity) * equatorialY + Math.sin(obliquity) * equatorialZ;
  const eclipticZ = -Math.sin(obliquity) * equatorialY + Math.cos(obliquity) * equatorialZ;

  return new Vector3(eclipticX, eclipticZ, -eclipticY);
}

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

/** Stable illustrative map for moons lacking a canonical surface; never evidence of terrain. */
export function getIllustrativeMoonSurfaceAsset(
  object: { id: string; type: string },
  mode: "overview" | "true",
  profile: SolarVisualProfile | undefined = SOLAR_VISUALS[object.id],
): string | undefined {
  if (mode !== "overview" || object.type !== "moon" || profile?.surface) return undefined;
  const assets = ["sbs-lab-barren-01", "sbs-lab-arid-02", "sbs-lab-martian-03"];
  let hash = 2166136261;
  for (const char of object.id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return assets[(hash >>> 0) % assets.length];
}
