import { Vector3 } from "three/webgpu";
import { icrsSkyOffsetToWorld } from "./coordinates";
import {
  resolveCelestialFigure,
  type CelestialFigureDefinition,
} from "../celestial/celestialFigure";

export interface StellarGravityDarkeningProfile {
  model: "latitude-intensity";
  /** Relative photospheric intensity at the equator; the pole is 1. */
  equatorIntensity: number;
  latitudeExponent: number;
  basis: string;
  sourceUrl: string;
}

export interface StellarFigureOrientationProfile {
  /** Angle between the rotation axis and the observer's line of sight. */
  inclinationDegrees: number;
  /** Position angle of the visible pole, measured north through east. */
  positionAngleDegrees: number;
  basis: string;
  sourceUrl: string;
}

export interface StellarFigureProfile {
  figure: CelestialFigureDefinition;
  gravityDarkening?: StellarGravityDarkeningProfile;
  orientation?: StellarFigureOrientationProfile;
  /** Equatorial period derived from the physical figure source. */
  rotationPeriodHours?: number;
}

const ALTAIR_SOURCE = "https://doi.org/10.1051/0004-6361/201936830";
const ACHERNAR_SOURCE = "https://www.aanda.org/articles/aa/pdf/2014/09/aa24144-14.pdf";

export const STELLAR_FIGURES: Readonly<Record<string, StellarFigureProfile>> = {
  "star-altair": {
    rotationPeriodHours: 7 + 46 / 60,
    figure: {
      kind: "oblate-spheroid",
      unit: "solar-radius",
      equatorialRadius: 2.008,
      polarRadius: 1.566,
      evidence: {
        status: "Derived",
        basis: "Interferometric and asteroseismic rotating-star model.",
        sourceUrl: ALTAIR_SOURCE,
      },
    },
    gravityDarkening: {
      model: "latitude-intensity",
      equatorIntensity: 0.66,
      latitudeExponent: 1.7,
      basis: "Display approximation of Altair's interferometrically observed gravity darkening.",
      sourceUrl: ALTAIR_SOURCE,
    },
    orientation: {
      inclinationDegrees: 50.65,
      positionAngleDegrees: 301.13,
      basis: "Interferometric inclination and sky position angle of Altair's rotation axis.",
      sourceUrl: ALTAIR_SOURCE,
    },
  },
  "star-achernar": {
    // Domiciano de Souza et al. (2014), Table 6, derived equatorial period.
    rotationPeriodHours: 37.25,
    figure: {
      kind: "oblate-spheroid",
      unit: "solar-radius",
      equatorialRadius: 9.16,
      polarRadius: 6.78,
      evidence: {
        status: "Derived",
        basis: "VLTI/PIONIER rapid-rotator photosphere model.",
        sourceUrl: ACHERNAR_SOURCE,
      },
    },
    gravityDarkening: {
      model: "latitude-intensity",
      equatorIntensity: 0.7,
      latitudeExponent: 1.6,
      basis: "Display approximation driven by the published gravity-darkening model.",
      sourceUrl: ACHERNAR_SOURCE,
    },
    orientation: {
      inclinationDegrees: 60.6,
      positionAngleDegrees: 216.9,
      basis: "VLTI/PIONIER inclination and sky position angle of Achernar's visible pole.",
      sourceUrl: ACHERNAR_SOURCE,
    },
  },
};

/** Visual Lab samples and their real catalogue objects share one physical profile. */
export const STELLAR_FIGURE_PROFILE_ALIASES: Readonly<Record<string, string>> = {
  "hip-97649": "star-altair",
  "hip-7588": "star-achernar",
};

export function getStellarFigureProfile(id: string) {
  return STELLAR_FIGURES[STELLAR_FIGURE_PROFILE_ALIASES[id] ?? id];
}

export function resolveStellarFigure(id: string, radiusSolar: number, displayRadius: number) {
  return resolveCelestialFigure(getStellarFigureProfile(id)?.figure, radiusSolar, displayRadius);
}

export function getStellarGravityDarkening(id: string) {
  return getStellarFigureProfile(id)?.gravityDarkening;
}

export function getStellarFigureOrientation(id: string) {
  return getStellarFigureProfile(id)?.orientation;
}

export function getVisibleStellarPole(
  ra: number,
  dec: number,
  orientation: StellarFigureOrientationProfile,
) {
  const angle = (orientation.positionAngleDegrees * Math.PI) / 180;
  const inclination = (orientation.inclinationDegrees * Math.PI) / 180;
  const { xAu, yAu, zAu } = icrsSkyOffsetToWorld(
    Math.sin(inclination) * Math.sin(angle),
    Math.sin(inclination) * Math.cos(angle),
    -Math.cos(inclination),
    ra,
    dec,
  );
  return new Vector3(xAu, yAu, zAu).normalize();
}
