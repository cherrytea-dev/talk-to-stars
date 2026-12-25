import { Vector3 } from "three/webgpu";

import { galacticCartesianParsecsToDisplay } from "../stellar/coordinates";
import type { TwoMrsBinaryTracer } from "./twoMrsBinaryPack";

export interface FlatLambdaCdmCosmology {
  id: string;
  model: "flat-lambda-cdm";
  hubbleConstantKmPerSecondPerMpc: number;
  matterDensityParameter: number;
  darkEnergyDensityParameter: number;
  sourceDoi: string;
}

/**
 * Atlas-wide reference cosmology. The rounded late-Universe parameters are the
 * headline Planck 2018 base-Lambda-CDM values, not measurements made by 2MRS.
 */
export const PLANCK_2018_BASE_LCDM: Readonly<FlatLambdaCdmCosmology> = Object.freeze({
  id: "planck-2018-base-lcdm-v1",
  model: "flat-lambda-cdm",
  hubbleConstantKmPerSecondPerMpc: 67.4,
  matterDensityParameter: 0.315,
  darkEnergyDensityParameter: 0.685,
  sourceDoi: "10.1051/0004-6361/201833910",
});

export const SPEED_OF_LIGHT_KM_PER_SECOND = 299_792.458;

export const TWO_MRS_ATLAS_FRAME = Object.freeze({
  id: "2mrs-barycentric-cz-to-planck18-comoving-v1",
  angularInput: "galactic-longitude-latitude-derived-from-fk5-j2000",
  radialInput: "solar-system-barycentric-cz",
  redshiftConvention: "z-equals-cz-divided-by-c",
  distanceOutput: "line-of-sight-comoving-megaparsecs",
  rendererOutput: "heliocentric-eclipj2000",
  cosmologyId: PLANCK_2018_BASE_LCDM.id,
  peculiarVelocityCorrectionId: null,
  nonPositiveCzPolicy: "catalogued-but-not-spatially-positioned",
} as const);

export interface TwoMrsAtlasPosition {
  position: Vector3;
  redshift: number;
  comovingDistanceMpc: number;
  cosmologyId: typeof PLANCK_2018_BASE_LCDM.id;
  peculiarVelocityCorrectionId: null;
}

/**
 * Converts catalogue cz to a model-derived line-of-sight comoving distance.
 * Non-positive cz is intentionally left unpositioned: at 2MRS depth peculiar
 * velocity can dominate it, so a homogeneous Hubble-flow inversion is invalid.
 */
export function twoMrsCzToComovingDistanceMpc(
  czKmPerSecond: number | null,
  cosmology: Readonly<FlatLambdaCdmCosmology> = PLANCK_2018_BASE_LCDM,
) {
  if (czKmPerSecond === null || czKmPerSecond <= 0) return null;
  if (!Number.isFinite(czKmPerSecond)) throw new RangeError("2MRS cz must be finite or null");
  validateCosmology(cosmology);

  const redshift = czKmPerSecond / SPEED_OF_LIGHT_KM_PER_SECOND;
  const integral = integrateInverseExpansionRate(redshift, cosmology);
  return (SPEED_OF_LIGHT_KM_PER_SECOND / cosmology.hubbleConstantKmPerSecondPerMpc) * integral;
}

/** Maps Galactic spherical coordinates onto the renderer's ECLIPJ2000 axes. */
export function galacticComovingMpcToDisplay(
  longitudeDegrees: number,
  latitudeDegrees: number,
  comovingDistanceMpc: number,
  output = new Vector3(),
) {
  if (![longitudeDegrees, latitudeDegrees, comovingDistanceMpc].every(Number.isFinite)) {
    throw new RangeError("Galactic coordinates and comoving distance must be finite");
  }
  if (Math.abs(latitudeDegrees) > 90) {
    throw new RangeError("Galactic latitude must be between -90 and 90 degrees");
  }
  if (comovingDistanceMpc < 0) {
    throw new RangeError("Comoving distance must be non-negative");
  }

  const longitude = degreesToRadians(longitudeDegrees);
  const latitude = degreesToRadians(latitudeDegrees);
  const radiusParsecs = comovingDistanceMpc * 1_000_000;
  const cosLatitude = Math.cos(latitude);
  return galacticCartesianParsecsToDisplay(
    radiusParsecs * cosLatitude * Math.cos(longitude),
    radiusParsecs * cosLatitude * Math.sin(longitude),
    radiusParsecs * Math.sin(latitude),
    output,
  );
}

/**
 * Produces an Atlas position without mutating the observed 2MRS record. A null
 * result means that the source has no defensible radial position under v1.
 */
export function twoMrsTracerToAtlasPosition(
  tracer: Pick<
    TwoMrsBinaryTracer,
    "galacticLongitudeDegrees" | "galacticLatitudeDegrees" | "czKmPerSecond"
  >,
  output = new Vector3(),
): TwoMrsAtlasPosition | null {
  const comovingDistanceMpc = twoMrsCzToComovingDistanceMpc(tracer.czKmPerSecond);
  if (comovingDistanceMpc === null || tracer.czKmPerSecond === null) return null;

  return {
    position: galacticComovingMpcToDisplay(
      tracer.galacticLongitudeDegrees,
      tracer.galacticLatitudeDegrees,
      comovingDistanceMpc,
      output,
    ),
    redshift: tracer.czKmPerSecond / SPEED_OF_LIGHT_KM_PER_SECOND,
    comovingDistanceMpc,
    cosmologyId: PLANCK_2018_BASE_LCDM.id,
    peculiarVelocityCorrectionId: null,
  };
}

function integrateInverseExpansionRate(
  redshift: number,
  cosmology: Readonly<FlatLambdaCdmCosmology>,
) {
  // A fixed even interval count keeps the result deterministic. At the 2MRS
  // maximum z (~0.173), 256-step Simpson integration is far more precise than
  // the rounded reference cosmological parameters warrant.
  const intervals = 256;
  const step = redshift / intervals;
  let weightedSum = inverseExpansionRate(0, cosmology) + inverseExpansionRate(redshift, cosmology);
  for (let index = 1; index < intervals; index += 1) {
    weightedSum += (index % 2 === 0 ? 2 : 4) * inverseExpansionRate(index * step, cosmology);
  }
  return (weightedSum * step) / 3;
}

function inverseExpansionRate(redshift: number, cosmology: Readonly<FlatLambdaCdmCosmology>) {
  return (
    1 /
    Math.sqrt(
      cosmology.matterDensityParameter * (1 + redshift) ** 3 + cosmology.darkEnergyDensityParameter,
    )
  );
}

function validateCosmology(cosmology: Readonly<FlatLambdaCdmCosmology>) {
  const values = [
    cosmology.hubbleConstantKmPerSecondPerMpc,
    cosmology.matterDensityParameter,
    cosmology.darkEnergyDensityParameter,
  ];
  if (!values.every(Number.isFinite)) throw new RangeError("Cosmology parameters must be finite");
  if (cosmology.hubbleConstantKmPerSecondPerMpc <= 0) {
    throw new RangeError("Hubble constant must be positive");
  }
  if (
    cosmology.matterDensityParameter < 0 ||
    cosmology.darkEnergyDensityParameter < 0 ||
    Math.abs(cosmology.matterDensityParameter + cosmology.darkEnergyDensityParameter - 1) > 1e-9
  ) {
    throw new RangeError("Atlas v1 cosmology must be spatially flat");
  }
}

function degreesToRadians(value: number) {
  return (value * Math.PI) / 180;
}
