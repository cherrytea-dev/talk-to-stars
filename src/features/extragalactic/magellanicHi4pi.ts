import { Vector3 } from "three/webgpu";

import snapshotJson from "./data/magellanicHi4pi.snapshot.json";

export type MagellanicHiComponent = "stream" | "bridge" | "smc-envelope" | "lmc-envelope";

export interface MagellanicHiSample {
  id: string;
  component: MagellanicHiComponent;
  lMsDegrees: number;
  bMsDegrees: number;
  logColumnDensityCm2: number;
  velocityGsrKmS: number;
}

interface MagellanicHiSnapshot {
  schemaVersion: 1;
  snapshotId: string;
  generatedAt: string;
  source: {
    survey: string;
    product: string;
    landingPage: string;
    publicationDoi: string;
    angularResolutionArcMinutes: number;
    sensitivity5SigmaColumnDensityCm2: number;
    columnDensitySha256: string;
    gsrVelocitySha256: string;
  };
  sampling: {
    coordinateFrame: string;
    stridePixels: number;
    angularStepDegrees: number;
    minimumLogColumnDensityCm2: number;
    components: Record<MagellanicHiComponent, string>;
    caveat: string;
  };
  summary: {
    records: number;
    components: Record<MagellanicHiComponent, number>;
    minimumVelocityGsrKmS: number;
    maximumVelocityGsrKmS: number;
    minimumLogColumnDensityCm2: number;
    maximumLogColumnDensityCm2: number;
  };
  records: MagellanicHiSample[];
}

export const MAGELLANIC_HI4PI_SNAPSHOT = snapshotJson as MagellanicHiSnapshot;
export const MAGELLANIC_HI4PI_SAMPLES: readonly MagellanicHiSample[] =
  MAGELLANIC_HI4PI_SNAPSHOT.records;

const MAGELLANIC_POLE = galacticUnitVector(188.5, -7.5);
const LMC_GALACTIC_DIRECTION = galacticUnitVector(280.4652, -32.8884);
const MAGELLANIC_ZERO = LMC_GALACTIC_DIRECTION.clone()
  .addScaledVector(MAGELLANIC_POLE, -LMC_GALACTIC_DIRECTION.dot(MAGELLANIC_POLE))
  .normalize();
const MAGELLANIC_POSITIVE_LONGITUDE = MAGELLANIC_POLE.clone().cross(MAGELLANIC_ZERO).normalize();

export function magellanicStreamToGalacticDirection(
  lMsDegrees: number,
  bMsDegrees: number,
  output = new Vector3(),
) {
  const longitude = degreesToRadians(lMsDegrees);
  const latitude = degreesToRadians(bMsDegrees);
  const cosLatitude = Math.cos(latitude);
  return output
    .copy(MAGELLANIC_ZERO)
    .multiplyScalar(cosLatitude * Math.cos(longitude))
    .addScaledVector(MAGELLANIC_POSITIVE_LONGITUDE, cosLatitude * Math.sin(longitude))
    .addScaledVector(MAGELLANIC_POLE, Math.sin(latitude))
    .normalize();
}

export function magellanicStreamToGalacticCoordinates(lMsDegrees: number, bMsDegrees: number) {
  const direction = magellanicStreamToGalacticDirection(lMsDegrees, bMsDegrees);
  return {
    longitudeDegrees: wrapDegrees(radiansToDegrees(Math.atan2(direction.y, direction.x))),
    latitudeDegrees: radiansToDegrees(Math.asin(direction.z)),
  };
}

function galacticUnitVector(longitudeDegrees: number, latitudeDegrees: number) {
  const longitude = degreesToRadians(longitudeDegrees);
  const latitude = degreesToRadians(latitudeDegrees);
  const cosLatitude = Math.cos(latitude);
  return new Vector3(
    cosLatitude * Math.cos(longitude),
    cosLatitude * Math.sin(longitude),
    Math.sin(latitude),
  );
}

function degreesToRadians(value: number) {
  return (value * Math.PI) / 180;
}

function radiansToDegrees(value: number) {
  return (value * 180) / Math.PI;
}

function wrapDegrees(value: number) {
  return ((value % 360) + 360) % 360;
}
