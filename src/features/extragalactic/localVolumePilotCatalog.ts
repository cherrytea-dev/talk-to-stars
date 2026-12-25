export type LocalVolumePilotFamily =
  | "local-group"
  | "sculptor-filament"
  | "m81-complex"
  | "centaurus-complex"
  | "nearby-groups"
  | "galaxy-clusters";

export type LocalVolumePilotKind = "spiral" | "elliptical" | "irregular" | "cluster";

export type LocalVolumePilotSourceId =
  "ungc" | "rc3" | "skyview" | "ned" | "virgo-sbf" | "fornax-sbf";

export interface LocalVolumePilotSource {
  id: LocalVolumePilotSourceId;
  title: string;
  url: string;
  note: string;
}

export interface LocalVolumePilotObject {
  id: string;
  name: string;
  aliases: readonly string[];
  family: LocalVolumePilotFamily;
  familyLabel: string;
  kind: LocalVolumePilotKind;
  raDegrees: number;
  decDegrees: number;
  distanceMpc: number;
  distanceMethod: string;
  absoluteBMagnitude: number | null;
  color: string;
  sourceIds: readonly LocalVolumePilotSourceId[];
  representation: "observed-cutout" | "derived-model" | "cluster-gateway";
  morphology?: {
    angularMajorArcminutes: number | null;
    axisRatio: number;
    physicalMajorKpc: number;
    inclinationDegrees: number | null;
    positionAngleDegrees: number | null;
    positionAngleNote: string;
  };
  observation?: {
    imagePath: string;
    survey: "DSS2 Red";
    fieldOfViewDegrees: number;
    orientation: "J2000 north up · east left";
  };
}

/**
 * Compact, reviewable sources for the Visual Lab pilot. This is deliberately
 * not a complete production catalogue: it is the first scientific runtime
 * slice used to validate scale, hierarchy and rendering before EXG-001 import.
 */
export const LOCAL_VOLUME_PILOT_SOURCES: readonly LocalVolumePilotSource[] = [
  {
    id: "ungc",
    title: "Updated Nearby Galaxy Catalog · J/AJ/145/101",
    url: "https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/AJ/145/101/catalog",
    note: "J2000 position, heliocentric distance, distance method and absolute B magnitude",
  },
  {
    id: "rc3",
    title: "Third Reference Catalogue of Bright Galaxies · VII/155",
    url: "https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=VII/155/rc3",
    note: "optical major-axis position angle, measured north through east",
  },
  {
    id: "skyview",
    title: "NASA SkyView · DSS2 Red",
    url: "https://skyview.gsfc.nasa.gov/",
    note: "uniform optical J2000 TAN survey cutouts; north up and east left",
  },
  {
    id: "ned",
    title: "NASA/IPAC Extragalactic Database",
    url: "https://ned.ipac.caltech.edu/",
    note: "cluster identity, physical type and J2000 reference position",
  },
  {
    id: "virgo-sbf",
    title: "ACS Virgo Cluster Survey XIII",
    url: "https://doi.org/10.1086/509598",
    note: "adopted Virgo mean SBF distance: 16.5 Mpc",
  },
  {
    id: "fornax-sbf",
    title: "ACS Fornax Cluster Survey V",
    url: "https://doi.org/10.1088/0004-637X/694/1/556",
    note: "adopted Fornax SBF distance: 20.0 Mpc",
  },
] as const;

const LOCAL_GROUP = "Local Group";
const SCULPTOR = "Sculptor filament";
const M81 = "M81 complex";
const CENTAURUS = "Centaurus A / M83 complex";
const NEARBY = "Nearby group anchors";
const CLUSTERS = "Galaxy-cluster gateways";

const OBSERVATION_ROOT = "/assets/local-volume-pilot";

function observedGalaxy(
  id: string,
  angularMajorArcminutes: number,
  axisRatio: number,
  physicalMajorKpc: number,
  inclinationDegrees: number,
  positionAngleDegrees: number,
): Pick<LocalVolumePilotObject, "representation" | "morphology" | "observation"> {
  return {
    representation: "observed-cutout",
    morphology: {
      angularMajorArcminutes,
      axisRatio,
      physicalMajorKpc,
      inclinationDegrees,
      positionAngleDegrees,
      positionAngleNote: "RC3 optical major axis · north through east",
    },
    observation: {
      imagePath: `${OBSERVATION_ROOT}/${id}.jpg`,
      survey: "DSS2 Red",
      fieldOfViewDegrees: (angularMajorArcminutes / 60) * 1.35,
      orientation: "J2000 north up · east left",
    },
  };
}

export const LOCAL_VOLUME_PILOT_OBJECTS: readonly LocalVolumePilotObject[] = [
  {
    id: "milky-way-pilot",
    name: "Milky Way",
    aliases: ["Galaxy"],
    family: "local-group",
    familyLabel: LOCAL_GROUP,
    kind: "spiral",
    raDegrees: 266.416_667,
    decDegrees: -29.007_778,
    distanceMpc: 0.0082,
    distanceMethod: "geometric Galactic-centre distance",
    absoluteBMagnitude: -19.1,
    color: "#b9d8ff",
    sourceIds: ["ungc"],
    representation: "derived-model",
    morphology: {
      angularMajorArcminutes: null,
      axisRatio: 0.08,
      physicalMajorKpc: 26,
      inclinationDegrees: null,
      positionAngleDegrees: null,
      positionAngleNote: "Galactic-plane model; no external observed projection exists",
    },
  },
  {
    id: "andromeda-pilot",
    name: "Andromeda",
    aliases: ["M31", "NGC 224"],
    family: "local-group",
    familyLabel: LOCAL_GROUP,
    kind: "spiral",
    raDegrees: 10.685_417,
    decDegrees: 41.269_167,
    distanceMpc: 0.77,
    distanceMethod: "Cepheid",
    absoluteBMagnitude: -21.4,
    color: "#d7e7ff",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("andromeda-pilot", 190.55, 0.33, 43.45, 78, 35),
  },
  {
    id: "triangulum-pilot",
    name: "Triangulum",
    aliases: ["M33", "NGC 598"],
    family: "local-group",
    familyLabel: LOCAL_GROUP,
    kind: "spiral",
    raDegrees: 23.461_667,
    decDegrees: 30.660_278,
    distanceMpc: 0.85,
    distanceMethod: "Cepheid",
    absoluteBMagnitude: -18.8,
    color: "#a9ceff",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("triangulum-pilot", 69.18, 0.61, 17.38, 54, 23),
  },
  {
    id: "ngc-55-pilot",
    name: "NGC 55",
    aliases: ["Caldwell 72"],
    family: "sculptor-filament",
    familyLabel: SCULPTOR,
    kind: "irregular",
    raDegrees: 3.785_417,
    decDegrees: -39.220_278,
    distanceMpc: 2.13,
    distanceMethod: "TRGB",
    absoluteBMagnitude: -18.4,
    color: "#75e0d1",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("ngc-55-pilot", 37.15, 0.17, 21.71, 84, 102),
  },
  {
    id: "ngc-247-pilot",
    name: "NGC 247",
    aliases: ["Caldwell 62"],
    family: "sculptor-filament",
    familyLabel: SCULPTOR,
    kind: "spiral",
    raDegrees: 11.784_583,
    decDegrees: -20.76,
    distanceMpc: 3.65,
    distanceMethod: "TRGB",
    absoluteBMagnitude: -18.5,
    color: "#75e0d1",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("ngc-247-pilot", 25.12, 0.32, 25.91, 74, 174),
  },
  {
    id: "ngc-253-pilot",
    name: "Sculptor Galaxy",
    aliases: ["NGC 253", "Caldwell 65"],
    family: "sculptor-filament",
    familyLabel: SCULPTOR,
    kind: "spiral",
    raDegrees: 11.892_917,
    decDegrees: -25.292_222,
    distanceMpc: 3.94,
    distanceMethod: "TRGB",
    absoluteBMagnitude: -21.3,
    color: "#75e0d1",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("ngc-253-pilot", 37.15, 0.22, 40.83, 85, 52),
  },
  {
    id: "ngc-300-pilot",
    name: "NGC 300",
    aliases: ["Caldwell 70"],
    family: "sculptor-filament",
    familyLabel: SCULPTOR,
    kind: "spiral",
    raDegrees: 13.722_917,
    decDegrees: -37.682_5,
    distanceMpc: 2.15,
    distanceMethod: "Cepheid",
    absoluteBMagnitude: -17.9,
    color: "#75e0d1",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("ngc-300-pilot", 25.7, 0.71, 16.05, 45, 111),
  },
  {
    id: "ngc-2403-pilot",
    name: "NGC 2403",
    aliases: ["Caldwell 7"],
    family: "m81-complex",
    familyLabel: M81,
    kind: "spiral",
    raDegrees: 114.214_167,
    decDegrees: 65.599_444,
    distanceMpc: 3.18,
    distanceMethod: "Cepheid",
    absoluteBMagnitude: -19.2,
    color: "#e0b4ff",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("ngc-2403-pilot", 28.18, 0.56, 26.46, 57, 127),
  },
  {
    id: "m81-pilot",
    name: "Bode's Galaxy",
    aliases: ["M81", "NGC 3031"],
    family: "m81-complex",
    familyLabel: M81,
    kind: "spiral",
    raDegrees: 148.889_583,
    decDegrees: 69.066_667,
    distanceMpc: 3.63,
    distanceMethod: "Cepheid",
    absoluteBMagnitude: -20.9,
    color: "#e0b4ff",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("m81-pilot", 28.18, 0.52, 31.35, 62, 157),
  },
  {
    id: "m82-pilot",
    name: "Cigar Galaxy",
    aliases: ["M82", "NGC 3034"],
    family: "m81-complex",
    familyLabel: M81,
    kind: "irregular",
    raDegrees: 148.974_583,
    decDegrees: 69.682_5,
    distanceMpc: 3.53,
    distanceMethod: "TRGB",
    absoluteBMagnitude: -19.6,
    color: "#f0a9ff",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("m82-pilot", 11.48, 0.38, 13.16, 69, 65),
  },
  {
    id: "centaurus-a-pilot",
    name: "Centaurus A",
    aliases: ["NGC 5128", "Caldwell 77"],
    family: "centaurus-complex",
    familyLabel: CENTAURUS,
    kind: "elliptical",
    raDegrees: 201.370_417,
    decDegrees: -43.016_667,
    distanceMpc: 3.75,
    distanceMethod: "TRGB",
    absoluteBMagnitude: -20.8,
    color: "#ffbf87",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("centaurus-a-pilot", 34.67, 0.78, 42.65, 45, 35),
  },
  {
    id: "m83-pilot",
    name: "Southern Pinwheel",
    aliases: ["M83", "NGC 5236"],
    family: "centaurus-complex",
    familyLabel: CENTAURUS,
    kind: "spiral",
    raDegrees: 204.250_417,
    decDegrees: -29.867_778,
    distanceMpc: 4.92,
    distanceMethod: "TRGB",
    absoluteBMagnitude: -20.6,
    color: "#ffbf87",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("m83-pilot", 18.62, 0.89, 28.19, 28, 45),
  },
  {
    id: "m94-pilot",
    name: "Cat's Eye Galaxy",
    aliases: ["M94", "NGC 4736"],
    family: "nearby-groups",
    familyLabel: NEARBY,
    kind: "spiral",
    raDegrees: 192.722_917,
    decDegrees: 41.119_444,
    distanceMpc: 4.66,
    distanceMethod: "TRGB",
    absoluteBMagnitude: -19.9,
    color: "#ffe38e",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("m94-pilot", 15.14, 0.81, 20.68, 38, 105),
  },
  {
    id: "m106-pilot",
    name: "Messier 106",
    aliases: ["M106", "NGC 4258"],
    family: "nearby-groups",
    familyLabel: NEARBY,
    kind: "spiral",
    raDegrees: 184.739_583,
    decDegrees: 47.303_889,
    distanceMpc: 7.83,
    distanceMethod: "Cepheid",
    absoluteBMagnitude: -21.2,
    color: "#ffe38e",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("m106-pilot", 18.62, 0.39, 41.49, 71, 150),
  },
  {
    id: "m101-pilot",
    name: "Pinwheel Galaxy",
    aliases: ["M101", "NGC 5457"],
    family: "nearby-groups",
    familyLabel: NEARBY,
    kind: "spiral",
    raDegrees: 210.803_333,
    decDegrees: 54.350_556,
    distanceMpc: 7.38,
    distanceMethod: "Cepheid",
    absoluteBMagnitude: -21.1,
    color: "#ffe38e",
    sourceIds: ["ungc", "rc3", "skyview"],
    ...observedGalaxy("m101-pilot", 30.2, 0.93, 65.2, 22, 39),
  },
  {
    id: "virgo-cluster-pilot",
    name: "Virgo Cluster",
    aliases: ["Virgo A", "M87 subcluster"],
    family: "galaxy-clusters",
    familyLabel: CLUSTERS,
    kind: "cluster",
    raDegrees: 187.697_167,
    decDegrees: 12.338_972,
    distanceMpc: 16.5,
    distanceMethod: "cluster mean · SBF",
    absoluteBMagnitude: null,
    color: "#ff7f9e",
    sourceIds: ["ned", "virgo-sbf"],
    representation: "cluster-gateway",
  },
  {
    id: "fornax-cluster-pilot",
    name: "Fornax Cluster",
    aliases: ["NGC 1399 Group"],
    family: "galaxy-clusters",
    familyLabel: CLUSTERS,
    kind: "cluster",
    raDegrees: 54.620_833,
    decDegrees: -35.450_278,
    distanceMpc: 20,
    distanceMethod: "cluster mean · SBF",
    absoluteBMagnitude: null,
    color: "#ff7f9e",
    sourceIds: ["ned", "fornax-sbf"],
    representation: "cluster-gateway",
  },
] as const;

export function getLocalVolumePilotPosition(
  object: Pick<LocalVolumePilotObject, "raDegrees" | "decDegrees" | "distanceMpc">,
): readonly [x: number, y: number, z: number] {
  const ra = (object.raDegrees * Math.PI) / 180;
  const dec = (object.decDegrees * Math.PI) / 180;
  const projectedDistance = object.distanceMpc * Math.cos(dec);
  return [
    projectedDistance * Math.cos(ra),
    object.distanceMpc * Math.sin(dec),
    projectedDistance * Math.sin(ra),
  ];
}
