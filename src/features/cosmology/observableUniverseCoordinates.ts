import { SPEED_OF_LIGHT_KM_PER_SECOND } from "./nearbyCosmicWebCoordinates";

const MEGAPARSEC_KM = 3.085677581491367e19;
const SECONDS_PER_GIGAYEAR = 31_556_952_000_000_000;
const PLANCK_2018_EQUALITY_REDSHIFT = 3402;
const PLANCK_2018_MATTER_DENSITY = 0.3153;
const PLANCK_2018_RADIATION_DENSITY =
  PLANCK_2018_MATTER_DENSITY / (1 + PLANCK_2018_EQUALITY_REDSHIFT);

export type ObservableUniverseRadialMode = "redshift" | "lookback-time" | "comoving-distance";

export interface ObservableUniverseCosmology {
  id: string;
  parentCosmologyId: "planck-2018-base-lcdm-v1";
  model: "flat-lambda-cdm-with-radiation";
  hubbleConstantKmPerSecondPerMpc: number;
  radiationDensityParameter: number;
  matterDensityParameter: number;
  darkEnergyDensityParameter: number;
  matterRadiationEqualityRedshift: number;
  sourceDoi: string;
}

export const PLANCK_2018_L11_COSMOLOGY: Readonly<ObservableUniverseCosmology> = Object.freeze({
  id: "planck-2018-base-lcdm-radiation-v1",
  parentCosmologyId: "planck-2018-base-lcdm-v1",
  model: "flat-lambda-cdm-with-radiation",
  hubbleConstantKmPerSecondPerMpc: 67.36,
  radiationDensityParameter: PLANCK_2018_RADIATION_DENSITY,
  matterDensityParameter: PLANCK_2018_MATTER_DENSITY,
  darkEnergyDensityParameter: 1 - PLANCK_2018_MATTER_DENSITY - PLANCK_2018_RADIATION_DENSITY,
  matterRadiationEqualityRedshift: PLANCK_2018_EQUALITY_REDSHIFT,
  sourceDoi: "10.1051/0004-6361/201833910",
});

export const L11_OBSERVER_EVENT = Object.freeze({
  id: "atlas-observer-event-a1-v1",
  frame: "observer-centred-past-light-cone",
  spatialOrigin: "Solar System barycentre",
  scaleFactor: 1,
  redshift: 0,
  cosmicAgeGyr: 13.797,
  cosmologyId: PLANCK_2018_L11_COSMOLOGY.id,
} as const);

export const PLANCK_2018_LAST_SCATTERING_EVENT = Object.freeze({
  id: "planck-2018-photon-decoupling-v1",
  redshift: 1089.92,
  referenceComovingDistanceMpc: 13_873,
  provenance: "model-derived-from-planck-2018-base-lambda-cdm",
  sourceDoi: PLANCK_2018_L11_COSMOLOGY.sourceDoi,
} as const);

export interface ObservableUniverseRadialCoordinate {
  observerEventId: typeof L11_OBSERVER_EVENT.id;
  cosmologyId: string;
  mode: ObservableUniverseRadialMode;
  redshift: number;
  lookbackTimeGyr: number;
  comovingDistanceMpc: number;
  displayValue: number;
  displayUnit: "z" | "Gyr" | "Mpc";
}

export function redshiftToComovingDistanceMpc(
  redshift: number,
  cosmology: Readonly<ObservableUniverseCosmology> = PLANCK_2018_L11_COSMOLOGY,
) {
  validateRedshift(redshift);
  validateCosmology(cosmology);
  if (redshift === 0) return 0;
  const scaleFactor = 1 / (1 + redshift);
  return hubbleDistanceMpc(cosmology) * integrateScaleFactor(scaleFactor, 1, cosmology, false);
}

export function redshiftToLookbackTimeGyr(
  redshift: number,
  cosmology: Readonly<ObservableUniverseCosmology> = PLANCK_2018_L11_COSMOLOGY,
) {
  validateRedshift(redshift);
  validateCosmology(cosmology);
  if (redshift === 0) return 0;
  const scaleFactor = 1 / (1 + redshift);
  return hubbleTimeGyr(cosmology) * integrateScaleFactor(scaleFactor, 1, cosmology, true);
}

export function getCosmicAgeGyr(
  cosmology: Readonly<ObservableUniverseCosmology> = PLANCK_2018_L11_COSMOLOGY,
) {
  validateCosmology(cosmology);
  return hubbleTimeGyr(cosmology) * integrateScaleFactor(0, 1, cosmology, true);
}

export function getParticleHorizonMpc(
  cosmology: Readonly<ObservableUniverseCosmology> = PLANCK_2018_L11_COSMOLOGY,
) {
  validateCosmology(cosmology);
  return hubbleDistanceMpc(cosmology) * integrateScaleFactor(0, 1, cosmology, false);
}

export function comovingDistanceMpcToRedshift(
  comovingDistanceMpc: number,
  cosmology: Readonly<ObservableUniverseCosmology> = PLANCK_2018_L11_COSMOLOGY,
) {
  validateCosmology(cosmology);
  const horizon = getParticleHorizonMpc(cosmology);
  if (
    !Number.isFinite(comovingDistanceMpc) ||
    comovingDistanceMpc < 0 ||
    comovingDistanceMpc >= horizon
  ) {
    throw new RangeError("Comoving distance must be finite and inside the particle horizon");
  }
  return invertMonotonicRadialValue(comovingDistanceMpc, (redshift) =>
    redshiftToComovingDistanceMpc(redshift, cosmology),
  );
}

export function lookbackTimeGyrToRedshift(
  lookbackTimeGyr: number,
  cosmology: Readonly<ObservableUniverseCosmology> = PLANCK_2018_L11_COSMOLOGY,
) {
  validateCosmology(cosmology);
  const age = getCosmicAgeGyr(cosmology);
  if (!Number.isFinite(lookbackTimeGyr) || lookbackTimeGyr < 0 || lookbackTimeGyr >= age) {
    throw new RangeError("Lookback time must be finite and younger than the Universe");
  }
  return invertMonotonicRadialValue(lookbackTimeGyr, (redshift) =>
    redshiftToLookbackTimeGyr(redshift, cosmology),
  );
}

export function createObservableUniverseRadialCoordinate(
  redshift: number,
  mode: ObservableUniverseRadialMode,
  cosmology: Readonly<ObservableUniverseCosmology> = PLANCK_2018_L11_COSMOLOGY,
): ObservableUniverseRadialCoordinate {
  const lookbackTimeGyr = redshiftToLookbackTimeGyr(redshift, cosmology);
  const comovingDistanceMpc = redshiftToComovingDistanceMpc(redshift, cosmology);
  const display =
    mode === "redshift"
      ? { value: redshift, unit: "z" as const }
      : mode === "lookback-time"
        ? { value: lookbackTimeGyr, unit: "Gyr" as const }
        : { value: comovingDistanceMpc, unit: "Mpc" as const };
  return {
    observerEventId: L11_OBSERVER_EVENT.id,
    cosmologyId: cosmology.id,
    mode,
    redshift,
    lookbackTimeGyr,
    comovingDistanceMpc,
    displayValue: display.value,
    displayUnit: display.unit,
  };
}

function integrateScaleFactor(
  minimumScaleFactor: number,
  maximumScaleFactor: number,
  cosmology: Readonly<ObservableUniverseCosmology>,
  timeIntegral: boolean,
) {
  const integrand = (scaleFactor: number) => {
    const denominator = Math.sqrt(
      cosmology.radiationDensityParameter +
        cosmology.matterDensityParameter * scaleFactor +
        cosmology.darkEnergyDensityParameter * scaleFactor ** 4,
    );
    return (timeIntegral ? scaleFactor : 1) / denominator;
  };
  return adaptiveSimpson(integrand, minimumScaleFactor, maximumScaleFactor, 1e-11, 24);
}

function adaptiveSimpson(
  fn: (value: number) => number,
  minimum: number,
  maximum: number,
  tolerance: number,
  remainingDepth: number,
) {
  const midpoint = (minimum + maximum) / 2;
  const minimumValue = fn(minimum);
  const midpointValue = fn(midpoint);
  const maximumValue = fn(maximum);
  const whole = simpsonEstimate(minimum, maximum, minimumValue, midpointValue, maximumValue);
  return refineSimpson(
    fn,
    minimum,
    maximum,
    tolerance,
    whole,
    minimumValue,
    midpointValue,
    maximumValue,
    remainingDepth,
  );
}

function refineSimpson(
  fn: (value: number) => number,
  minimum: number,
  maximum: number,
  tolerance: number,
  whole: number,
  minimumValue: number,
  midpointValue: number,
  maximumValue: number,
  remainingDepth: number,
): number {
  const midpoint = (minimum + maximum) / 2;
  const leftMidpoint = (minimum + midpoint) / 2;
  const rightMidpoint = (midpoint + maximum) / 2;
  const leftMidpointValue = fn(leftMidpoint);
  const rightMidpointValue = fn(rightMidpoint);
  const left = simpsonEstimate(minimum, midpoint, minimumValue, leftMidpointValue, midpointValue);
  const right = simpsonEstimate(midpoint, maximum, midpointValue, rightMidpointValue, maximumValue);
  const error = left + right - whole;
  if (remainingDepth <= 0 || Math.abs(error) <= 15 * tolerance) {
    return left + right + error / 15;
  }
  return (
    refineSimpson(
      fn,
      minimum,
      midpoint,
      tolerance / 2,
      left,
      minimumValue,
      leftMidpointValue,
      midpointValue,
      remainingDepth - 1,
    ) +
    refineSimpson(
      fn,
      midpoint,
      maximum,
      tolerance / 2,
      right,
      midpointValue,
      rightMidpointValue,
      maximumValue,
      remainingDepth - 1,
    )
  );
}

function simpsonEstimate(
  minimum: number,
  maximum: number,
  minimumValue: number,
  midpointValue: number,
  maximumValue: number,
) {
  return ((maximum - minimum) * (minimumValue + 4 * midpointValue + maximumValue)) / 6;
}

function invertMonotonicRadialValue(target: number, evaluate: (redshift: number) => number) {
  if (target === 0) return 0;
  let lowerRedshift = 0;
  let upperRedshift = 1;
  while (evaluate(upperRedshift) < target) {
    upperRedshift *= 2;
    if (!Number.isFinite(upperRedshift))
      throw new RangeError("Radial value has no finite redshift");
  }
  for (let iteration = 0; iteration < 64; iteration += 1) {
    const midpoint = (lowerRedshift + upperRedshift) / 2;
    if (evaluate(midpoint) < target) lowerRedshift = midpoint;
    else upperRedshift = midpoint;
  }
  return (lowerRedshift + upperRedshift) / 2;
}

function hubbleDistanceMpc(cosmology: Readonly<ObservableUniverseCosmology>) {
  return SPEED_OF_LIGHT_KM_PER_SECOND / cosmology.hubbleConstantKmPerSecondPerMpc;
}

function hubbleTimeGyr(cosmology: Readonly<ObservableUniverseCosmology>) {
  return MEGAPARSEC_KM / cosmology.hubbleConstantKmPerSecondPerMpc / SECONDS_PER_GIGAYEAR;
}

function validateRedshift(redshift: number) {
  if (!Number.isFinite(redshift) || redshift < 0) {
    throw new RangeError("Redshift must be a non-negative finite value");
  }
}

function validateCosmology(cosmology: Readonly<ObservableUniverseCosmology>) {
  const values = [
    cosmology.hubbleConstantKmPerSecondPerMpc,
    cosmology.radiationDensityParameter,
    cosmology.matterDensityParameter,
    cosmology.darkEnergyDensityParameter,
    cosmology.matterRadiationEqualityRedshift,
  ];
  if (!values.every(Number.isFinite)) throw new RangeError("Cosmology parameters must be finite");
  if (cosmology.hubbleConstantKmPerSecondPerMpc <= 0) {
    throw new RangeError("Hubble constant must be positive");
  }
  if (
    cosmology.radiationDensityParameter < 0 ||
    cosmology.matterDensityParameter < 0 ||
    cosmology.darkEnergyDensityParameter < 0 ||
    Math.abs(
      cosmology.radiationDensityParameter +
        cosmology.matterDensityParameter +
        cosmology.darkEnergyDensityParameter -
        1,
    ) > 1e-9
  ) {
    throw new RangeError("L11 cosmology must have non-negative densities and be spatially flat");
  }
}
