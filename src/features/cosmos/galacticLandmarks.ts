import { Vector3 } from "three/webgpu";
import type { BlackHoleMetadata } from "./blackHoleTypes";
import { CRAB_DIAMETER_PARSECS, CRAB_NEBULA } from "./crabNebula";

import {
  icrsDistanceToDisplayPosition,
  PARSEC_DISPLAY_UNITS,
  PARSEC_LIGHT_YEARS,
} from "../stellar/coordinates";
import {
  GALACTIC_CENTRE_DEC_DEGREES,
  GALACTIC_CENTRE_DISTANCE_PARSECS,
  GALACTIC_CENTRE_RA_DEGREES,
} from "./galacticReference";

export type GalacticLandmarkType =
  "black-hole" | "radio-core" | "radio-complex" | "supernova-remnant";

export interface GalacticLandmark {
  id: string;
  name: string;
  aliases: readonly string[];
  landmarkType: GalacticLandmarkType;
  raDegrees: number;
  decDegrees: number;
  distanceParsecs: number;
  arrivalDistanceParsecs: number;
  physicalRadiusKm?: number;
  diameterParsecs?: number;
  explosionYear?: number;
  color: string;
  summary: string;
  representation: string;
  massSolar?: number;
  blackHole?: BlackHoleMetadata;
  /** A spatial observation can be navigable without an inferred mass or physical radius. */
  catalogueContext?: {
    systemId: string;
    hostGalaxyId: string;
    hostGalaxyName: string;
    galaxyGroupId: string;
    positionNote: string;
    distanceNote: string;
  };
  status: "Observed" | "Derived";
  sources: readonly { label: string; url: string }[];
}

const ESO_GALACTIC_CENTRE_SOURCE = {
  label: "ESO · The centre of the Milky Way",
  url: "https://www.eso.org/public/images/eso0226a/",
};

const NRAO_SAGITTARIUS_A_SOURCE = {
  label: "NRAO · The Galactic Center: Sagittarius A",
  url: "https://library.nrao.edu/public/pubs/REU_2001.pdf",
};

const ESO_SGR_A_STAR_MASS_SOURCE = {
  label: "ESO/GRAVITY · Sgr A* mass and distance",
  url: "https://www.eso.org/public/news/eso2119/",
};

/**
 * Milky Way landmarks that are not stars. Sgr A is deliberately a region,
 * while Sgr A* is the compact source associated with the central black hole.
 * Their distant markers are navigational symbols; Sgr A* resolves to a disclosed physical-scale accretion model at close range.
 */
export const GALACTIC_LANDMARKS: readonly GalacticLandmark[] = [
  {
    id: "sagittarius-a-star",
    name: "Sagittarius A*",
    aliases: ["Sgr A*", "Sgr A-star", "Sagettarius A*"],
    landmarkType: "black-hole",
    raDegrees: GALACTIC_CENTRE_RA_DEGREES,
    decDegrees: GALACTIC_CENTRE_DEC_DEGREES,
    distanceParsecs: GALACTIC_CENTRE_DISTANCE_PARSECS,
    arrivalDistanceParsecs: 0,
    physicalRadiusKm: 12_700_000,
    color: "#ffb26b",
    summary:
      "The compact radio source associated with the Milky Way's central supermassive black hole.",
    representation:
      "Observed position and mass. A symbolic distant marker resolves to a Schwarzschild ray-traced thin-disk study at close range, in both display modes. Warm false colours and plasma structure are modelled; spin, Kerr frame dragging and GRMHD are omitted. The fixed 85-degree reference orientation is a hypothesis, not a measured disk plane. Background lensing reprojects the visible scene, with a Gaia-sky fallback outside the viewport.",
    massSolar: 4_300_000,
    status: "Observed",
    sources: [ESO_GALACTIC_CENTRE_SOURCE, ESO_SGR_A_STAR_MASS_SOURCE],
  },
  {
    id: "sagittarius-a",
    name: "Sagittarius A",
    aliases: ["Sgr A", "Sagettarius A", "Sagittarius A complex"],
    landmarkType: "radio-complex",
    raDegrees: GALACTIC_CENTRE_RA_DEGREES,
    decDegrees: GALACTIC_CENTRE_DEC_DEGREES,
    distanceParsecs: GALACTIC_CENTRE_DISTANCE_PARSECS,
    arrivalDistanceParsecs: 8,
    color: "#73dfff",
    summary:
      "The extended Galactic-centre radio complex containing Sgr A East, Sgr A West and the compact source Sgr A*.",
    representation:
      "A region marker centred on the Galactic centre, not a second star or a second black hole.",
    status: "Observed",
    sources: [NRAO_SAGITTARIUS_A_SOURCE, ESO_GALACTIC_CENTRE_SOURCE],
  },
  {
    id: CRAB_NEBULA.id,
    name: "Crab Nebula",
    aliases: ["M1", "M 1", "NGC 1952", "Crab", "Краб", "Крабовидная туманность", "SN 1054"],
    landmarkType: "supernova-remnant",
    raDegrees: CRAB_NEBULA.raDegrees,
    decDegrees: CRAB_NEBULA.decDegrees,
    distanceParsecs: CRAB_NEBULA.distanceParsecs,
    arrivalDistanceParsecs: CRAB_DIAMETER_PARSECS * 1.6,
    diameterParsecs: CRAB_DIAMETER_PARSECS,
    explosionYear: CRAB_NEBULA.explosionYear,
    color: "#86dbe8",
    summary:
      "The remnant of the supernova recorded in 1054, in Taurus. A central pulsar powers the blue synchrotron glow inside a network of expanding gas filaments.",
    representation:
      "Observed Hubble sky image (1999–2000) and approximate 2.0 kpc distance. The 3D gas geometry follows Martin et al. (2021), from SITELLE spectra observed in 2016. Doppler-to-depth conversion assumes uniform expansion, not measured tomography. Hubble colours are projected onto the gas samples for display, with a warm emission floor; they are not abundance measurements. The image and gas data have different epochs and registrations. Both display modes retain the same sources. Replay adds an illustrative nonlinear collapse of the SITELLE snapshot, played backwards as outward expansion; its endpoint velocity gradient uses the mean optical-filament expansion ratio from Martin et al. (2025). Extrapolated early motion and flash luminosity remain modelled assumptions, not recovered observations.",
    status: "Observed",
    sources: [
      {
        label: "Martin et al. 2025 · Optical-filament expansion",
        url: "https://arxiv.org/html/2502.19632v1",
      },
      {
        label: "Martin et al. 2021 · SITELLE kinematic gas reconstruction",
        url: "https://doi.org/10.1093/mnras/staa4046",
      },
      {
        label: "SITELLE source data · Martin, Milisavljevic & Drissen",
        url: "https://github.com/thomasorb/M1_paper",
      },
      {
        label: "ESA/Hubble · Crab image, ICRS centre and field of view",
        url: CRAB_NEBULA.sourceUrl,
      },
      {
        label: "NASA · Crab distance, extent and supernova of 1054",
        url: "https://science.nasa.gov/asset/hubble/crab-nebula-3/",
      },
      {
        label: "NASA · Interpretation of the Crab's 3D structure",
        url: "https://science.nasa.gov/missions/hubble/nasas-great-observatories-help-astronomers-build-a-3d-visualization-of-an-exploded-star/",
      },
    ],
  },
];

export const GALACTIC_LANDMARKS_BY_ID = new Map(
  GALACTIC_LANDMARKS.map((object) => [object.id, object]),
);

export function getGalacticLandmarkPosition(object: GalacticLandmark, output = new Vector3()) {
  return icrsDistanceToDisplayPosition(
    object.raDegrees,
    object.decDegrees,
    object.distanceParsecs,
    output,
  );
}

export function getGalacticLandmarkDistanceLightYears(object: GalacticLandmark) {
  return object.distanceParsecs * PARSEC_LIGHT_YEARS;
}

export const BLACK_HOLE_ARRIVAL_RADIUS_RS = 30;

export function getGalacticLandmarkArrivalDistance(object: GalacticLandmark) {
  if (object.physicalRadiusKm)
    return Math.max(
      (object.physicalRadiusKm / 1_000_000) * BLACK_HOLE_ARRIVAL_RADIUS_RS,
      object.blackHole ? object.distanceParsecs * PARSEC_DISPLAY_UNITS * Number.EPSILON * 16 : 0,
    );
  return object.arrivalDistanceParsecs * PARSEC_DISPLAY_UNITS;
}

export function getGalacticLandmarkPhysicalRadius(object: GalacticLandmark) {
  return object.physicalRadiusKm ? object.physicalRadiusKm / 1_000_000 : 0;
}
