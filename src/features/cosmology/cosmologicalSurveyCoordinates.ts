import { Vector3 } from "three/webgpu";

import {
  icrsDistanceToDisplayPosition,
  PARSEC_DISPLAY_UNITS,
  PARSEC_LIGHT_YEARS,
} from "../stellar/coordinates";
import {
  PLANCK_2018_BASE_LCDM,
  SPEED_OF_LIGHT_KM_PER_SECOND,
  type FlatLambdaCdmCosmology,
} from "./nearbyCosmicWebCoordinates";
import type { DesiEdrBinaryTracer } from "./desiEdrBinaryPack";

const SECONDS_PER_GIGAYEAR = 31_556_952_000_000_000;
const MEGAPARSEC_KM = 3.085677581491367e19;

export const DESI_EDR_ATLAS_FRAME = Object.freeze({
  id: "desi-edr-epoviz-to-eclipj2000-v1",
  angularInput: "ICRS/J2000",
  radialInput: "DESI-fiducial present-day comoving XYZ",
  rendererOutput: "observer-centred-eclipj2000",
  lookbackCosmologyId: PLANCK_2018_BASE_LCDM.id,
  sourceCartesianUnits: "Glyr",
  sourceCartesianIsObserved: false,
} as const);

export interface CosmologicalSurveyAtlasPosition {
  position: Vector3;
  redshift: number;
  comovingDistanceMpc: number;
  lookbackTimeGyr: number;
  lookbackCosmologyId: typeof PLANCK_2018_BASE_LCDM.id;
}

export function desiEdrTracerToAtlasPosition(
  tracer: Pick<
    DesiEdrBinaryTracer,
    "raDegrees" | "decDegrees" | "redshift" | "xGlyr" | "yGlyr" | "zGlyr"
  > & { lookbackTimeGyr?: number },
  output = new Vector3(),
): CosmologicalSurveyAtlasPosition {
  const values = [
    tracer.raDegrees,
    tracer.decDegrees,
    tracer.redshift,
    tracer.xGlyr,
    tracer.yGlyr,
    tracer.zGlyr,
  ];
  if (!values.every(Number.isFinite) || tracer.redshift < 0) {
    throw new RangeError("DESI EDR tracer coordinates must be finite and redshift non-negative");
  }
  const distanceParsecs =
    desiEdrTracerToDisplayPosition(tracer, output).length() / PARSEC_DISPLAY_UNITS;
  return {
    position: output,
    redshift: tracer.redshift,
    comovingDistanceMpc: distanceParsecs / 1_000_000,
    lookbackTimeGyr: tracer.lookbackTimeGyr ?? redshiftToLookbackTimeGyr(tracer.redshift),
    lookbackCosmologyId: PLANCK_2018_BASE_LCDM.id,
  };
}

export function desiEdrTracerToDisplayPosition(
  tracer: Pick<DesiEdrBinaryTracer, "raDegrees" | "decDegrees" | "xGlyr" | "yGlyr" | "zGlyr">,
  output = new Vector3(),
) {
  const values = [tracer.raDegrees, tracer.decDegrees, tracer.xGlyr, tracer.yGlyr, tracer.zGlyr];
  if (!values.every(Number.isFinite)) {
    throw new RangeError("DESI EDR tracer coordinates must be finite");
  }
  const distanceGlyr = Math.hypot(tracer.xGlyr, tracer.yGlyr, tracer.zGlyr);
  const distanceParsecs = (distanceGlyr * 1_000_000_000) / PARSEC_LIGHT_YEARS;
  return icrsDistanceToDisplayPosition(
    tracer.raDegrees,
    tracer.decDegrees,
    distanceParsecs,
    output,
  );
}

export function redshiftToLookbackTimeGyr(
  redshift: number,
  cosmology: Readonly<FlatLambdaCdmCosmology> = PLANCK_2018_BASE_LCDM,
) {
  if (!Number.isFinite(redshift) || redshift < 0) {
    throw new RangeError("Redshift must be a non-negative finite value");
  }
  if (redshift === 0) return 0;
  const intervals = 512;
  const step = redshift / intervals;
  let weightedSum = lookbackIntegrand(0, cosmology) + lookbackIntegrand(redshift, cosmology);
  for (let index = 1; index < intervals; index += 1) {
    weightedSum += (index % 2 === 0 ? 2 : 4) * lookbackIntegrand(index * step, cosmology);
  }
  const dimensionlessIntegral = (weightedSum * step) / 3;
  const hubbleTimeSeconds = MEGAPARSEC_KM / cosmology.hubbleConstantKmPerSecondPerMpc;
  return (dimensionlessIntegral * hubbleTimeSeconds) / SECONDS_PER_GIGAYEAR;
}

function lookbackIntegrand(redshift: number, cosmology: Readonly<FlatLambdaCdmCosmology>) {
  const expansion = Math.sqrt(
    cosmology.matterDensityParameter * (1 + redshift) ** 3 + cosmology.darkEnergyDensityParameter,
  );
  return 1 / ((1 + redshift) * expansion);
}

export function redshiftToRecessionVelocityKmPerSecond(redshift: number) {
  if (!Number.isFinite(redshift) || redshift < 0) {
    throw new RangeError("Redshift must be a non-negative finite value");
  }
  return SPEED_OF_LIGHT_KM_PER_SECOND * redshift;
}
