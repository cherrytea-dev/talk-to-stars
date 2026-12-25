import { constellationSearchAliases } from "./constellationNames";
import { Vector3 } from "three/webgpu";

import { icrsDistanceToDisplayPosition } from "../stellar/coordinates";
import { getStellarPosition } from "../stellar/stellarCatalog";
import { CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID } from "./constellationFigureStars.generated";

export {
  CONSTELLATION_FIGURE_STAR_RECORDS,
  CONSTELLATION_FIGURE_STAR_RECORDS_BY_ID,
  CONSTELLATION_FIGURE_STELLAR_OBJECTS,
  CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID,
  type ConstellationDistanceSource,
  type ConstellationFigureStarRecord,
} from "./constellationFigureStars.generated";

export {
  CONSTELLATION_SKY_FIGURES,
  CONSTELLATION_SKY_STARS,
  type ConstellationSkyFigure,
  type ConstellationSkyStar,
} from "./constellationSkyFigures.generated";
import {
  CONSTELLATION_SKY_FIGURES,
  CONSTELLATION_SKY_STARS,
  type ConstellationSkyStar,
} from "./constellationSkyFigures.generated";

export interface ConstellationNavigationTarget {
  id: string;
  targetType: "constellation";
  figureId: string;
  name: string;
  abbreviation: string;
  aliases: readonly string[];
  direction: readonly [number, number, number];
}

export const CONSTELLATION_SKY_STARS_BY_ID = new Map(
  CONSTELLATION_SKY_STARS.map((star) => [star.id, star]),
);

export const CONSTELLATION_NAVIGATION_TARGETS: readonly ConstellationNavigationTarget[] =
  CONSTELLATION_SKY_FIGURES.map((figure) => {
    const endpointIds = new Set(figure.segments.flat());
    const centre = [...endpointIds].reduce((sum, id) => {
      const star = CONSTELLATION_SKY_STARS_BY_ID.get(id);
      return star
        ? sum.add(icrsDistanceToDisplayPosition(star.raDegrees, star.decDegrees, 1))
        : sum;
    }, new Vector3());
    if (centre.lengthSq() > 0) centre.normalize();
    return {
      id: `constellation-${figure.id.toLocaleLowerCase()}`,
      targetType: "constellation",
      figureId: figure.id,
      name: figure.name,
      abbreviation: figure.abbreviation,
      aliases: constellationSearchAliases(figure.id),
      direction: centre.toArray(),
    };
  });

export const CONSTELLATION_NAVIGATION_TARGETS_BY_ID = new Map(
  CONSTELLATION_NAVIGATION_TARGETS.map((target) => [target.id, target]),
);

export const CONSTELLATION_LINE_FIGURES_SOURCE = {
  label: "Stellarium Western sky culture · HIP constellation line figures",
  url: "https://github.com/Stellarium/stellarium-skycultures/tree/master/western",
};

export const CONSTELLATION_STAR_DISTANCES_SOURCE = {
  label: "Exact HIP identity with quality-controlled Gaia DR3, Bailer-Jones or Hipparcos distance",
  url: "https://gea.esac.esa.int/archive/",
};

export const CURATED_CONSTELLATION_FIGURE_IDS = new Set(["Ori", "Sgr", "UMa"]);

export function getConstellationFigureMarkerStyle(apparentMagnitude: number, visualMode: boolean) {
  const magnitude = Math.max(-1.5, Math.min(7, apparentMagnitude));
  if (visualMode) {
    return {
      diameterPixels: Math.max(2.5, Math.min(4.2, 4 - (magnitude - 1) * 0.18)),
      opacity: Math.max(0.85, Math.min(1, 1.08 - (magnitude - 1) * 0.035)),
    };
  }
  return {
    diameterPixels: Math.max(0.7, Math.min(3.5, 3 - (magnitude - 1) * 0.32)),
    opacity: Math.max(0.2, Math.min(1, 1 - (magnitude - 1) * 0.11)),
  };
}

export function getConstellationSkyStarPosition(
  star: ConstellationSkyStar,
  output = new Vector3(),
) {
  const catalogStar = CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.get(star.id);
  if (!catalogStar) throw new Error(`Missing quality-controlled star record for ${star.id}.`);
  return getStellarPosition(catalogStar, output);
}

export function getConstellationSkyLabelDirection(
  raDegrees: number,
  decDegrees: number,
  output = new Vector3(),
) {
  return icrsDistanceToDisplayPosition(raDegrees, decDegrees, 1, output);
}
