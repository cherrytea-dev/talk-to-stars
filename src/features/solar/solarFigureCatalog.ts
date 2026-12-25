import type { CatalogObject } from "../../catalog/types";
import {
  resolveCelestialFigure,
  type CelestialFigureDefinition,
} from "../celestial/celestialFigure";

const NASA_PLANETARY_FACT_SHEETS = "https://nssdc.gsfc.nasa.gov/planetary/planetfact.html";
const HAUMEA_OCCULTATION_PAPER = "https://doi.org/10.1038/nature24051";

const PLANET_FIGURE_EVIDENCE = {
  status: "Observed",
  basis: "NASA planetary fact-sheet equatorial, polar and volumetric-mean radii.",
  sourceUrl: NASA_PLANETARY_FACT_SHEETS,
} as const;

export const SOLAR_FIGURES: Readonly<Record<string, CelestialFigureDefinition>> = {
  earth: {
    kind: "oblate-spheroid",
    unit: "km",
    equatorialRadius: 6_378.1,
    polarRadius: 6_356.8,
    evidence: PLANET_FIGURE_EVIDENCE,
  },
  mars: {
    kind: "oblate-spheroid",
    unit: "km",
    equatorialRadius: 3_396.2,
    polarRadius: 3_376.2,
    evidence: PLANET_FIGURE_EVIDENCE,
  },
  jupiter: {
    kind: "oblate-spheroid",
    unit: "km",
    equatorialRadius: 71_492,
    polarRadius: 66_854,
    evidence: PLANET_FIGURE_EVIDENCE,
  },
  saturn: {
    kind: "oblate-spheroid",
    unit: "km",
    equatorialRadius: 60_268,
    polarRadius: 54_364,
    evidence: PLANET_FIGURE_EVIDENCE,
  },
  uranus: {
    kind: "oblate-spheroid",
    unit: "km",
    equatorialRadius: 25_559,
    polarRadius: 24_973,
    evidence: PLANET_FIGURE_EVIDENCE,
  },
  neptune: {
    kind: "oblate-spheroid",
    unit: "km",
    equatorialRadius: 24_764,
    polarRadius: 24_341,
    evidence: PLANET_FIGURE_EVIDENCE,
  },
  haumea: {
    kind: "triaxial-ellipsoid",
    unit: "km",
    semiAxes: {
      equatorialMajor: 1_161,
      polar: 513,
      equatorialMinor: 852,
    },
    evidence: {
      status: "Derived",
      basis:
        "Triaxial ellipsoid constrained from the 2017 multi-chord occultation and rotational light curve.",
      sourceUrl: HAUMEA_OCCULTATION_PAPER,
    },
  },
};

export function resolveSolarFigure(object: CatalogObject, displayRadius: number) {
  return resolveCelestialFigure(SOLAR_FIGURES[object.id], object.physicalRadiusKm, displayRadius);
}

export function getSolarFigureBoundingRadius(object: CatalogObject, displayRadius: number) {
  return resolveSolarFigure(object, displayRadius).boundingRadius;
}

export function getSolarFigureEquatorialRadius(object: CatalogObject, displayRadius: number) {
  const axes = resolveSolarFigure(object, displayRadius).displaySemiAxes;
  return Math.max(axes.equatorialMajor, axes.equatorialMinor);
}
