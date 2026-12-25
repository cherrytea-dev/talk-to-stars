import type { SpacecraftId } from "./spacecraftEphemeris";
import {
  BEPICOLOMBO_GEOMETRY_URL,
  BEPICOLOMBO_ID,
  BEPICOLOMBO_MTM_SEPARATION_ANIMATION_MS,
  BEPICOLOMBO_MTM_SEPARATION_TIME_MS,
} from "./bepiColomboMission";

export interface SpacecraftModelProfile {
  localUrl: string;
  sourceUrl: string;
  author: string;
  licenseUrl: string;
  modelAntennaAxis: readonly [number, number, number];
  modelReferenceAxis: readonly [number, number, number];
  separablePart?: {
    nodeName: string;
    separationTimeMs: number;
    animationDurationMs: number;
    travelOffset: readonly [number, number, number];
    closeupDirection: readonly [number, number, number];
  };
}

const NASA_MEDIA_GUIDELINES_URL = "https://www.nasa.gov/nasa-brand-center/images-and-media/";

export const SPACECRAFT_MODEL_PROFILES: Readonly<Record<SpacecraftId, SpacecraftModelProfile>> = {
  "voyager-1": voyagerProfile(),
  "voyager-2": voyagerProfile(),
  "pioneer-10": pioneerProfile(),
  "pioneer-11": pioneerProfile(),
  "new-horizons": {
    localUrl: "/assets/spacecraft/new-horizons.glb",
    sourceUrl: "https://science.nasa.gov/resource/new-horizons-3d-model/",
    author: "NASA Visualization Technology Applications and Development",
    licenseUrl: NASA_MEDIA_GUIDELINES_URL,
    modelAntennaAxis: [0, 1, 0],
    modelReferenceAxis: [0, 0, 1],
  },
  [BEPICOLOMBO_ID]: {
    localUrl: "/assets/spacecraft/bepicolombo.glb",
    sourceUrl: BEPICOLOMBO_GEOMETRY_URL,
    author: "Atlas",
    licenseUrl: "https://opensource.org/license/mit",
    modelAntennaAxis: [0, 0, 1],
    modelReferenceAxis: [0, 1, 0],
    separablePart: {
      nodeName: "MercuryTransferModule",
      separationTimeMs: BEPICOLOMBO_MTM_SEPARATION_TIME_MS,
      animationDurationMs: BEPICOLOMBO_MTM_SEPARATION_ANIMATION_MS,
      travelOffset: [0, -115, 0],
      closeupDirection: [0.2, 0.43, 0.88],
    },
  },
  hubble: {
    localUrl: "/assets/spacecraft/hubble.glb",
    sourceUrl: "https://science.nasa.gov/resource/hubble-space-telescope-3d-model/",
    author: "NASA 3D Resources",
    licenseUrl: NASA_MEDIA_GUIDELINES_URL,
    modelAntennaAxis: [0, 0, 1],
    modelReferenceAxis: [0, 1, 0],
  },
  iss: {
    localUrl: "/assets/spacecraft/iss.glb",
    sourceUrl: "https://science.nasa.gov/3d-resources/international-space-station-iss-b/",
    author: "NASA / Michael D. Carbajal",
    licenseUrl: NASA_MEDIA_GUIDELINES_URL,
    modelAntennaAxis: [0, 0, 1],
    modelReferenceAxis: [1, 0, 0],
  },
  jwst: {
    localUrl: "/assets/spacecraft/jwst.glb",
    sourceUrl: "https://science.nasa.gov/3d-resources/james-webb-space-telescope-a/",
    author: "NASA Goddard Space Flight Center",
    licenseUrl: NASA_MEDIA_GUIDELINES_URL,
    modelAntennaAxis: [0, 0, -1],
    modelReferenceAxis: [0, 1, 0],
  },
};

function voyagerProfile(): SpacecraftModelProfile {
  return {
    localUrl: "/assets/spacecraft/voyager.glb",
    sourceUrl: "https://science.nasa.gov/3d-resources/voyager-probe-b/",
    author: "NASA / Michael D. Carbajal",
    licenseUrl: NASA_MEDIA_GUIDELINES_URL,
    modelAntennaAxis: [0, 1, 0],
    modelReferenceAxis: [0, 0, 1],
  };
}

function pioneerProfile(): SpacecraftModelProfile {
  return {
    localUrl: "/assets/spacecraft/pioneer.glb",
    sourceUrl: "https://science.nasa.gov/3d-resources/pioneer/",
    author: "NASA/JPL / Eyes on the Solar System",
    licenseUrl: NASA_MEDIA_GUIDELINES_URL,
    modelAntennaAxis: [0, 0, -1],
    modelReferenceAxis: [0, 1, 0],
  };
}
