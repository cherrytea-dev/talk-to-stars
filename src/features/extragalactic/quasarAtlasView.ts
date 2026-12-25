import { Matrix4, Quaternion, Vector3 } from "three/webgpu";
import type { FlightSnapshot } from "../../engine/state/urlState";
import { getGalaxyPosition } from "../cosmos/localGroupCatalog";
import { icrsSkyOffsetToWorld, PARSEC_DISPLAY_UNITS, PARSEC_LIGHT_YEARS } from "../stellar/coordinates";
import { QUASAR_HOST, QUASAR_JET } from "./quasarHost";

// Illustrative radial unit for the optical disk. Reverberation lags constrain a
// wavelength-dependent emitting region, not a sharp outer edge.
const diskUnitParsecs = 12 / (365.25 * PARSEC_LIGHT_YEARS);
export const QUASAR_DISK_UNIT = diskUnitParsecs * PARSEC_DISPLAY_UNITS * (1 + QUASAR_HOST.redshift);

const pa = (QUASAR_JET.positionAngleDegrees * Math.PI) / 180;
const projected = icrsSkyOffsetToWorld(Math.sin(pa), Math.cos(pa), 0, QUASAR_HOST.raDegrees, QUASAR_HOST.decDegrees);
export const QUASAR_JET_DIRECTION = new Vector3(projected.xAu, projected.yAu, projected.zAu).normalize();

// VLBI-based illustrative inner inclination. The outer optical knots constrain
// a sky projection and do not determine the inclination of the inner flow.
const earthDirection = getGalaxyPosition(QUASAR_HOST).normalize().negate();
const innerAngle = 6 * Math.PI / 180;
export const QUASAR_INNER_AXIS = earthDirection.clone().multiplyScalar(Math.cos(innerAngle))
  .addScaledVector(QUASAR_JET_DIRECTION, Math.sin(innerAngle)).normalize();
export const QUASAR_CLOSE_DIRECTION = earthDirection.clone()
  .addScaledVector(QUASAR_INNER_AXIS, -earthDirection.dot(QUASAR_INNER_AXIS)).normalize()
  .addScaledVector(QUASAR_INNER_AXIS, 0.48).normalize();

export function quasarAtlasView(nuclear: boolean): FlightSnapshot {
  const centre = getGalaxyPosition(QUASAR_HOST);
  const direction = centre.clone().normalize().negate();
  const north = icrsSkyOffsetToWorld(0, 1, 0, QUASAR_HOST.raDegrees, QUASAR_HOST.decDegrees);
  const up = new Vector3(north.xAu, north.yAu, north.zAu);
  if (nuclear) {
    direction.copy(QUASAR_CLOSE_DIRECTION);
    up.copy(QUASAR_INNER_AXIS).applyAxisAngle(direction, -0.25);
  }
  const distance = nuclear ? 1.95 * QUASAR_DISK_UNIT :
    QUASAR_HOST.majorDiameterParsecs * PARSEC_DISPLAY_UNITS * (1 + QUASAR_HOST.redshift) * 1.6;
  const orientation = new Matrix4().lookAt(direction, new Vector3(), up);
  return {
    position: centre.addScaledVector(direction, distance).toArray(),
    quaternion: new Quaternion().setFromRotationMatrix(orientation).toArray(),
    speed: distance * 0.1,
    selectedId: QUASAR_HOST.id,
  };
}
