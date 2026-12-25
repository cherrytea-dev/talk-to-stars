import { Vector3 } from "three/webgpu";

import type { AtlasHostChain } from "../atlas/atlasHostChain";
import { isLocalSolarLevel, type AtlasLevel } from "../atlas/atlasLevels";
import { getStellarPosition, type StellarObject } from "../stellar/stellarCatalog";
import { CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID } from "./constellationFigureStars.generated";

/**
 * A constellation figure is a cultural convention, not a physical group.
 * The catalogue retains each star's distance: the renderer may project
 * the familiar figure onto the local sky at L0–L2, then continuously unfold
 * it into those measured 3D positions across L3 and at the start of L4.
 */
export interface ConstellationStar {
  id: string;
  name: string;
  designation: string;
  /** Stable catalogue identity used when CAT-003 materializes the star. */
  catalogueId: string;
}

export interface ConstellationFigureSegment {
  from: string;
  to: string;
}

export interface Constellation {
  id: string;
  name: string;
  latinName: string;
  abbreviation: string;
  tradition: string;
  summary: string;
  stars: readonly ConstellationStar[];
  figure: readonly ConstellationFigureSegment[];
}

function star(id: string, name: string, designation: string): ConstellationStar {
  return {
    id,
    name,
    designation,
    catalogueId: `hip-${designation.replace(/^HIP /, "")}`,
  };
}

const ORION_STARS = [
  star("orion-betelgeuse", "Betelgeuse", "HIP 27989"),
  star("orion-bellatrix", "Bellatrix", "HIP 25336"),
  star("orion-meissa", "Meissa", "HIP 26207"),
  star("orion-alnitak", "Alnitak", "HIP 26727"),
  star("orion-alnilam", "Alnilam", "HIP 26311"),
  star("orion-mintaka", "Mintaka", "HIP 25930"),
  star("orion-saiph", "Saiph", "HIP 27366"),
  star("orion-rigel", "Rigel", "HIP 24436"),
] as const;

const SAGITTARIUS_STARS = [
  star("sagittarius-kaus-australis", "Kaus Australis", "HIP 90185"),
  star("sagittarius-alnasl", "Alnasl", "HIP 88635"),
  star("sagittarius-nunki", "Nunki", "HIP 92855"),
  star("sagittarius-ascella", "Ascella", "HIP 93506"),
] as const;

const URSA_MAJOR_STARS = [
  star("ursa-major-dubhe", "Dubhe", "HIP 54061"),
  star("ursa-major-merak", "Merak", "HIP 53910"),
  star("ursa-major-phecda", "Phecda", "HIP 58001"),
  star("ursa-major-megrez", "Megrez", "HIP 59774"),
  star("ursa-major-alioth", "Alioth", "HIP 62956"),
  star("ursa-major-mizar", "Mizar", "HIP 65378"),
  star("ursa-major-alkaid", "Alkaid", "HIP 67301"),
] as const;

export const CONSTELLATIONS: readonly Constellation[] = [
  {
    id: "orion",
    name: "Orion",
    latinName: "Orion",
    abbreviation: "Ori",
    tradition: "IAU figure; Western hunter tradition",
    summary:
      "A familiar winter-sky figure whose bright stars span substantially different distances.",
    stars: ORION_STARS,
    figure: [
      { from: "orion-meissa", to: "orion-bellatrix" },
      { from: "orion-bellatrix", to: "orion-betelgeuse" },
      { from: "orion-betelgeuse", to: "orion-alnilam" },
      { from: "orion-bellatrix", to: "orion-alnitak" },
      { from: "orion-alnitak", to: "orion-alnilam" },
      { from: "orion-alnilam", to: "orion-mintaka" },
      { from: "orion-alnitak", to: "orion-saiph" },
      { from: "orion-mintaka", to: "orion-rigel" },
    ],
  },
  {
    id: "sagittarius",
    name: "Sagittarius",
    latinName: "Sagittarius",
    abbreviation: "Sgr",
    tradition: "IAU figure; Western archer tradition",
    summary:
      "A southern-sky figure toward the Milky Way centre; its lines are a sky convention, not a compact group.",
    stars: SAGITTARIUS_STARS,
    figure: [
      { from: "sagittarius-alnasl", to: "sagittarius-kaus-australis" },
      { from: "sagittarius-kaus-australis", to: "sagittarius-ascella" },
      { from: "sagittarius-ascella", to: "sagittarius-nunki" },
      { from: "sagittarius-kaus-australis", to: "sagittarius-nunki" },
    ],
  },
  {
    id: "ursa-major",
    name: "Ursa Major",
    latinName: "Ursa Major",
    abbreviation: "UMa",
    tradition: "IAU figure; Great Bear tradition",
    summary:
      "The Great Bear figure, including the seven stars commonly used as the Big Dipper asterism.",
    stars: URSA_MAJOR_STARS,
    figure: [
      { from: "ursa-major-dubhe", to: "ursa-major-merak" },
      { from: "ursa-major-merak", to: "ursa-major-phecda" },
      { from: "ursa-major-phecda", to: "ursa-major-megrez" },
      { from: "ursa-major-megrez", to: "ursa-major-alioth" },
      { from: "ursa-major-alioth", to: "ursa-major-mizar" },
      { from: "ursa-major-mizar", to: "ursa-major-alkaid" },
      { from: "ursa-major-megrez", to: "ursa-major-dubhe" },
    ],
  },
];

export const CONSTELLATIONS_BY_ID = new Map(
  CONSTELLATIONS.map((constellation) => [constellation.id, constellation]),
);

export function getConstellationStarPosition(
  starRecord: ConstellationStar,
  output = new Vector3(),
) {
  const catalogStar = CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.get(starRecord.catalogueId);
  if (!catalogStar) throw new Error(`Missing constellation endpoint ${starRecord.catalogueId}.`);
  return getStellarPosition(catalogStar, output);
}

export function getConstellationFigureSegments(constellation: Constellation) {
  const stars = new Map(constellation.stars.map((starRecord) => [starRecord.id, starRecord]));
  return constellation.figure.map((segment) => {
    const from = stars.get(segment.from);
    const to = stars.get(segment.to);
    if (!from || !to) throw new Error(`Unknown ${constellation.id} figure endpoint`);
    return {
      ...segment,
      fromPosition: getConstellationStarPosition(from),
      toPosition: getConstellationStarPosition(to),
    };
  });
}

export function getConstellationStars(constellationId: string) {
  return CONSTELLATIONS_BY_ID.get(constellationId)?.stars ?? [];
}

/** Ordinary stellar records so Navigator selection and CAT-003 flight stay shared. */
export const CONSTELLATION_STELLAR_OBJECTS: readonly StellarObject[] = CONSTELLATIONS.flatMap(
  (constellation) =>
    constellation.stars.map((starRecord) => {
      const catalogStar = CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.get(starRecord.catalogueId);
      if (!catalogStar)
        throw new Error(`Missing constellation endpoint ${starRecord.catalogueId}.`);
      return {
        ...catalogStar,
        id: starRecord.id,
        aliases: [
          ...catalogStar.aliases,
          constellation.name,
          `${catalogStar.name} in ${constellation.name}`,
        ],
        summary: `${catalogStar.name} is a measured catalogue star used by the ${constellation.name} line figure; the drawn connection is not a physical bond.`,
      };
    }),
);

export const CONSTELLATION_STELLAR_OBJECTS_BY_ID = new Map(
  CONSTELLATION_STELLAR_OBJECTS.map((starRecord) => [starRecord.id, starRecord]),
);

export function areConstellationLayersAvailable(level: AtlasLevel, host: AtlasHostChain) {
  return !isLocalSolarLevel(level) || (host.stellarSystemId === "sun" && !host.localStructureId);
}

export function getConstellationFiguresVisible(
  level: AtlasLevel,
  host: AtlasHostChain,
  figuresEnabled: boolean,
) {
  return figuresEnabled && level !== "local-group" && areConstellationLayersAvailable(level, host);
}
