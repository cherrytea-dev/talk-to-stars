import { authorMode } from "../../app/authorMode";
import { Vector3 } from "three/webgpu";

import { MEOWSA_STAR_ID, MEOWSA_SYSTEM_ID } from "../fictional/meowsaSystem";
import { AU_DISPLAY_UNITS } from "../solar/solarUnits";
import {
  AU_MIC_STAR_ID,
  AU_MIC_SYSTEM_ID,
  EPSILON_INDI_A_STAR_ID,
  EPSILON_INDI_A_SYSTEM_ID,
  GJ_887_STAR_ID,
  GJ_887_SYSTEM_ID,
} from "./exoplanetPilotCatalog";
import {
  ALPHA_CENTAURI_A_ID,
  ALPHA_CENTAURI_B_ID,
  ALPHA_CENTAURI_SYSTEM_ID,
  KEPLER_16_A_ID,
  KEPLER_16_B_STAR_ID,
  KEPLER_16_SYSTEM_ID,
  PROXIMA_CENTAURI_ID,
  TRAPPIST_STAR_ID,
} from "./stellarSystemCatalog";

const J2000_UNIX_MS = Date.UTC(2000, 0, 1, 12);
const DAY_MS = 86_400_000;

export interface StellarSystemComponentMotion {
  id: string;
  name: string;
  massSolar: number;
  barycentricSemimajorAxisAu: number;
  phaseOffsetRadians: number;
  orbitalPeriodDays?: number;
  orbitEccentricity?: number;
  meanAnomalyAtEpochRadians?: number;
  orbitInclinationDegrees?: number;
  orbitLongitudeDegrees?: number;
  orbitArgumentDegrees?: number;
}

export interface StellarSystemMotionModel {
  systemId: string;
  components: readonly StellarSystemComponentMotion[];
  binaryPeriodDays?: number;
  binaryEccentricity?: number;
}

const KEPLER_16_PRIMARY_MASS = 0.6897;
const KEPLER_16_SECONDARY_MASS = 0.20255;
const KEPLER_16_BINARY_SEMIMAJOR_AXIS_AU = 0.22431;
const KEPLER_16_TOTAL_MASS = KEPLER_16_PRIMARY_MASS + KEPLER_16_SECONDARY_MASS;
const ALPHA_CENTAURI_A_MASS = 1.1055;
const ALPHA_CENTAURI_B_MASS = 0.9373;
const ALPHA_CENTAURI_AB_MASS = ALPHA_CENTAURI_A_MASS + ALPHA_CENTAURI_B_MASS;
const ALPHA_CENTAURI_AB_SEMIMAJOR_AXIS_AU = 23.4;
const ALPHA_CENTAURI_AB_PERIOD_DAYS = 79.91 * 365.25;
const PROXIMA_OUTER_PERIOD_DAYS = 547_000 * 365.25;
const PROXIMA_MEAN_ANOMALY_AT_EPOCH = (-2 * Math.PI * 283) / 547;

export const STELLAR_SYSTEM_MOTION_MODELS: readonly StellarSystemMotionModel[] = [
  {
    systemId: ALPHA_CENTAURI_SYSTEM_ID,
    binaryPeriodDays: ALPHA_CENTAURI_AB_PERIOD_DAYS,
    binaryEccentricity: 0.524,
    components: [
      {
        id: ALPHA_CENTAURI_A_ID,
        name: "Alpha Centauri A",
        massSolar: ALPHA_CENTAURI_A_MASS,
        barycentricSemimajorAxisAu:
          (ALPHA_CENTAURI_AB_SEMIMAJOR_AXIS_AU * ALPHA_CENTAURI_B_MASS) / ALPHA_CENTAURI_AB_MASS,
        phaseOffsetRadians: Math.PI,
        orbitInclinationDegrees: 79,
        orbitLongitudeDegrees: 205,
        orbitArgumentDegrees: 232,
      },
      {
        id: ALPHA_CENTAURI_B_ID,
        name: "Alpha Centauri B",
        massSolar: ALPHA_CENTAURI_B_MASS,
        barycentricSemimajorAxisAu:
          (ALPHA_CENTAURI_AB_SEMIMAJOR_AXIS_AU * ALPHA_CENTAURI_A_MASS) / ALPHA_CENTAURI_AB_MASS,
        phaseOffsetRadians: 0,
        orbitInclinationDegrees: 79,
        orbitLongitudeDegrees: 205,
        orbitArgumentDegrees: 232,
      },
      {
        id: PROXIMA_CENTAURI_ID,
        name: "Proxima Centauri",
        massSolar: 0.1221,
        barycentricSemimajorAxisAu: 8_700,
        phaseOffsetRadians: 0,
        orbitalPeriodDays: PROXIMA_OUTER_PERIOD_DAYS,
        orbitEccentricity: 0.5,
        meanAnomalyAtEpochRadians: PROXIMA_MEAN_ANOMALY_AT_EPOCH,
        orbitInclinationDegrees: 107.6,
        orbitLongitudeDegrees: 126,
        orbitArgumentDegrees: 72.3,
      },
    ],
  },
  {
    systemId: TRAPPIST_STAR_ID,
    components: [
      {
        id: TRAPPIST_STAR_ID,
        name: "TRAPPIST-1",
        massSolar: 0.0898,
        barycentricSemimajorAxisAu: 0,
        phaseOffsetRadians: 0,
      },
    ],
  },
  {
    systemId: KEPLER_16_SYSTEM_ID,
    binaryPeriodDays: 41.07759,
    binaryEccentricity: 0.15944,
    components: [
      {
        id: KEPLER_16_A_ID,
        name: "Kepler-16 A",
        massSolar: KEPLER_16_PRIMARY_MASS,
        barycentricSemimajorAxisAu:
          (KEPLER_16_BINARY_SEMIMAJOR_AXIS_AU * KEPLER_16_SECONDARY_MASS) / KEPLER_16_TOTAL_MASS,
        phaseOffsetRadians: Math.PI,
      },
      {
        id: KEPLER_16_B_STAR_ID,
        name: "Kepler-16 B",
        massSolar: KEPLER_16_SECONDARY_MASS,
        barycentricSemimajorAxisAu:
          (KEPLER_16_BINARY_SEMIMAJOR_AXIS_AU * KEPLER_16_PRIMARY_MASS) / KEPLER_16_TOTAL_MASS,
        phaseOffsetRadians: 0,
      },
    ],
  },
  singleStarMotionModel(GJ_887_SYSTEM_ID, GJ_887_STAR_ID, "GJ 887", 0.495),
  singleStarMotionModel(AU_MIC_SYSTEM_ID, AU_MIC_STAR_ID, "AU Mic", 0.635),
  singleStarMotionModel(EPSILON_INDI_A_SYSTEM_ID, EPSILON_INDI_A_STAR_ID, "Epsilon Indi A", 0.8),
  ...(authorMode ? [singleStarMotionModel(MEOWSA_SYSTEM_ID, MEOWSA_STAR_ID, "Мяуса", 1)] : []),
];

function singleStarMotionModel(
  systemId: string,
  id: string,
  name: string,
  massSolar: number,
): StellarSystemMotionModel {
  return {
    systemId,
    components: [
      {
        id,
        name,
        massSolar,
        barycentricSemimajorAxisAu: 0,
        phaseOffsetRadians: 0,
      },
    ],
  };
}

export const STELLAR_SYSTEM_MOTION_MODELS_BY_ID = new Map(
  STELLAR_SYSTEM_MOTION_MODELS.map((model) => [model.systemId, model]),
);

export function getStellarComponentOffset(
  model: StellarSystemMotionModel,
  component: StellarSystemComponentMotion,
  timeMs: number,
  output = new Vector3(),
) {
  const orbitalPeriodDays = component.orbitalPeriodDays ?? model.binaryPeriodDays;
  if (!orbitalPeriodDays || component.barycentricSemimajorAxisAu === 0) {
    return output.set(0, 0, 0);
  }
  const offset = getEllipticalOffset(
    component.barycentricSemimajorAxisAu,
    component.orbitEccentricity ?? model.binaryEccentricity ?? 0,
    orbitalPeriodDays,
    component.meanAnomalyAtEpochRadians ?? 0,
    timeMs,
    output,
  );
  if (
    component.meanAnomalyAtEpochRadians === undefined &&
    component.phaseOffsetRadians === Math.PI
  ) {
    offset.multiplyScalar(-1);
  }
  return applyStellarComponentOrbitOrientation(component, offset);
}

export function applyStellarComponentOrbitOrientation(
  component: StellarSystemComponentMotion,
  output: Vector3,
) {
  const radians = Math.PI / 180;
  output.applyAxisAngle(new Vector3(0, 1, 0), (component.orbitArgumentDegrees ?? 0) * radians);
  output.applyAxisAngle(new Vector3(1, 0, 0), (component.orbitInclinationDegrees ?? 0) * radians);
  output.applyAxisAngle(new Vector3(0, 1, 0), (component.orbitLongitudeDegrees ?? 0) * radians);
  return output;
}

function getEllipticalOffset(
  semimajorAxisAu: number,
  eccentricity: number,
  orbitalPeriodDays: number,
  phaseRadians: number,
  timeMs: number,
  output: Vector3,
) {
  const elapsedDays = (timeMs - J2000_UNIX_MS) / DAY_MS;
  const meanAnomaly = phaseRadians + (elapsedDays / orbitalPeriodDays) * Math.PI * 2;
  const eccentricAnomaly = solveEccentricAnomaly(meanAnomaly, eccentricity);
  const axis = semimajorAxisAu * AU_DISPLAY_UNITS;
  return output.set(
    axis * (Math.cos(eccentricAnomaly) - eccentricity),
    0,
    axis * Math.sqrt(1 - eccentricity * eccentricity) * Math.sin(eccentricAnomaly),
  );
}

function solveEccentricAnomaly(meanAnomaly: number, eccentricity: number) {
  let eccentricAnomaly = meanAnomaly;
  for (let iteration = 0; iteration < 7; iteration += 1) {
    eccentricAnomaly -=
      (eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - meanAnomaly) /
      (1 - eccentricity * Math.cos(eccentricAnomaly));
  }
  return eccentricAnomaly;
}
