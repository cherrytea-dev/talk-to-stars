import { Vector3 } from "three/webgpu";

import {
  icrsDistanceToDisplayPosition,
  PARSEC_DISPLAY_UNITS,
  PARSEC_LIGHT_YEARS,
} from "../stellar/coordinates";
import {
  GALACTIC_CENTRE_DEC_DEGREES,
  GALACTIC_CENTRE_DISTANCE_PARSECS,
  GALACTIC_CENTRE_RA_DEGREES,
  getGalacticCentrePosition,
} from "./galacticReference";

export type GalaxyMorphology = "barred-spiral" | "spiral" | "irregular" | "elliptical";

export interface GalaxyObject {
  id: string;
  name: string;
  aliases: readonly string[];
  morphology: GalaxyMorphology;
  raDegrees: number;
  decDegrees: number;
  distanceParsecs: number;
  majorDiameterParsecs: number;
  minorDiameterParsecs: number;
  positionAngleDegrees: number;
  color: string;
  summary: string;
  distanceNote: string;
  status: "Observed" | "Derived";
  sources: readonly { label: string; url: string }[];
  catalogueMorphology?: string;
  scientificRepresentation?: "published-half-light-model" | "catalogue-marker";
  extentDefinition?: string;
  groupMembership?: string;
  distanceUncertaintyParsecs?: {
    plus: number | null;
    minus: number | null;
  };
}

export const NED_OBJECT_LOOKUP_URL =
  "https://ned.ipac.caltech.edu/Documents/Guides/Interface/ObjectLookup";
export const NED_DISTANCE_DATABASE_URL =
  "https://ned.ipac.caltech.edu/Library/Distances/index.html";
export const NED_NAMED_GALAXIES_URL = "https://ned.ipac.caltech.edu/level5/CATALOGS/naga.html";

const NED_POSITION_SOURCE = { label: "NASA/IPAC NED positions", url: NED_NAMED_GALAXIES_URL };
const NED_DISTANCE_SOURCE = {
  label: "NASA/IPAC redshift-independent distances",
  url: NED_DISTANCE_DATABASE_URL,
};
const MAGELLANIC_OPTICAL_EXTENT_SOURCE = {
  label: "ESO · Magellanic optical diameters (14,000 / 7,000 light-years)",
  url: "https://www.eso.org/public/images/potw2216a/",
};

/**
 * First Local Group vertical slice. Centres are measured ICRS directions and
 * redshift-independent distances. Diameters are representative optical extents,
 * not hard physical boundaries. The rendered light profile is disclosed as a model.
 */
export const LOCAL_GROUP_OBJECTS: readonly GalaxyObject[] = [
  {
    id: "milky-way",
    name: "Milky Way",
    aliases: ["Galaxy", "Via Lactea"],
    morphology: "barred-spiral",
    raDegrees: GALACTIC_CENTRE_RA_DEGREES,
    decDegrees: GALACTIC_CENTRE_DEC_DEGREES,
    distanceParsecs: GALACTIC_CENTRE_DISTANCE_PARSECS,
    majorDiameterParsecs: 30_000,
    minorDiameterParsecs: 3_000,
    positionAngleDegrees: 90,
    color: "#d9e5ff",
    summary: "Our barred spiral galaxy, shown from its measured centre and a derived disk model.",
    distanceNote: "8.2 kpc from the Sun to the Galactic centre",
    status: "Derived",
    sources: [
      {
        label: "IAU Galactic coordinate system",
        url: "https://www.iau.org/static/resolutions/IAU1958_French.pdf",
      },
      {
        label: "Gravity Collaboration · Galactic-centre distance",
        url: "https://doi.org/10.1051/0004-6361/202040208",
      },
    ],
  },
  {
    id: "large-magellanic-cloud",
    name: "Large Magellanic Cloud",
    aliases: ["LMC", "ESO 056-G115"],
    morphology: "irregular",
    raDegrees: 80.89375,
    decDegrees: -69.75611,
    distanceParsecs: 50_000,
    // Representative optical extent, converted from light-years; retain the
    // existing projected axis ratio. Extended stellar/gas halos are separate.
    majorDiameterParsecs: 14_000 / PARSEC_LIGHT_YEARS,
    minorDiameterParsecs: 10_000 / PARSEC_LIGHT_YEARS,
    positionAngleDegrees: 170,
    color: "#a9c9ff",
    summary: "A nearby irregular satellite galaxy of the Milky Way and a distance-scale anchor.",
    distanceNote: "approximately 50 kpc",
    status: "Observed",
    sources: [NED_POSITION_SOURCE, NED_DISTANCE_SOURCE, MAGELLANIC_OPTICAL_EXTENT_SOURCE],
  },
  {
    id: "small-magellanic-cloud",
    name: "Small Magellanic Cloud",
    aliases: ["SMC", "NGC 292"],
    morphology: "irregular",
    raDegrees: 12.54,
    decDegrees: -73.11,
    distanceParsecs: 63_000,
    majorDiameterParsecs: 7_000 / PARSEC_LIGHT_YEARS,
    minorDiameterParsecs: 4_000 / PARSEC_LIGHT_YEARS,
    positionAngleDegrees: 45,
    color: "#b8d2ff",
    summary:
      "An irregular Milky Way satellite. Its L4 drill-down uses individual VMC/OGLE Classical Cepheid distances rather than a procedural solid volume.",
    distanceNote:
      "63 kpc VMC Cepheid centroid; individual Cepheid distances have ~1.6 kpc uncertainty",
    status: "Derived",
    sources: [
      MAGELLANIC_OPTICAL_EXTENT_SOURCE,
      {
        label: "VMC XXV · SMC 3D structure from Classical Cepheids",
        url: "https://doi.org/10.1093/mnras/stx2096",
      },
      {
        label: "OGLE-IV · Classical Cepheids in the Magellanic System",
        url: "https://doi.org/10.26093/cds/vizier.120650297",
      },
    ],
  },
  {
    id: "andromeda-galaxy",
    name: "Andromeda Galaxy",
    aliases: ["M31", "NGC 224"],
    morphology: "spiral",
    raDegrees: 10.68479292,
    decDegrees: 41.269065,
    distanceParsecs: 765_000,
    majorDiameterParsecs: 54_000,
    minorDiameterParsecs: 14_000,
    positionAngleDegrees: 37.7,
    color: "#f4ddc6",
    summary: "The nearest large spiral galaxy and the other dominant member of the Local Group.",
    distanceNote: "765 kpc representative redshift-independent distance",
    status: "Observed",
    sources: [
      {
        label: "NASA/IPAC NED · M31 atlas",
        url: "https://ned.ipac.caltech.edu/level5/ANDROMEDA_Atlas/Hodge_intro.html",
      },
      NED_DISTANCE_SOURCE,
    ],
  },
  {
    id: "triangulum-galaxy",
    name: "Triangulum Galaxy",
    aliases: ["M33", "NGC 598"],
    morphology: "spiral",
    raDegrees: 23.46208,
    decDegrees: 30.65994,
    distanceParsecs: 840_000,
    majorDiameterParsecs: 17_300,
    minorDiameterParsecs: 10_200,
    positionAngleDegrees: 23,
    color: "#c9dcff",
    summary: "A lower-mass spiral galaxy and the third-largest member of the Local Group.",
    distanceNote: "0.84 Mpc representative redshift-independent distance",
    status: "Observed",
    sources: [
      {
        label: "NASA/IPAC GALEX atlas · M33",
        url: "https://ned.ipac.caltech.edu/level5/GALEX_Atlas/",
      },
      NED_DISTANCE_SOURCE,
    ],
  },
];

export const LOCAL_GROUP_OBJECTS_BY_ID = new Map(
  LOCAL_GROUP_OBJECTS.map((object) => [object.id, object]),
);

export function getGalaxyPosition(object: GalaxyObject, output = new Vector3()) {
  if (object.id === "milky-way") {
    return getGalacticCentrePosition(output);
  }
  return icrsDistanceToDisplayPosition(
    object.raDegrees,
    object.decDegrees,
    object.distanceParsecs,
    output,
  );
}

export function getGalaxyDiameterDisplayUnits(object: GalaxyObject) {
  return object.majorDiameterParsecs * PARSEC_DISPLAY_UNITS;
}

export function getGalaxyDistanceLightYears(object: GalaxyObject) {
  return object.distanceParsecs * PARSEC_LIGHT_YEARS;
}
