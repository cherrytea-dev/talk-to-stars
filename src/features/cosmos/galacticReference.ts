import { Vector3 } from "three/webgpu";

import { icrsDistanceToDisplayPosition } from "../stellar/coordinates";

/** Shared measured anchor for the Milky Way centre and Sagittarius A*. */
export const GALACTIC_CENTRE_RA_DEGREES = 266.416833;
export const GALACTIC_CENTRE_DEC_DEGREES = -29.007486;
export const GALACTIC_CENTRE_DISTANCE_PARSECS = 8_275;

const GALACTIC_CENTRE_POSITION = icrsDistanceToDisplayPosition(
  GALACTIC_CENTRE_RA_DEGREES,
  GALACTIC_CENTRE_DEC_DEGREES,
  GALACTIC_CENTRE_DISTANCE_PARSECS,
);

export function getGalacticCentrePosition(output = new Vector3()) {
  return output.copy(GALACTIC_CENTRE_POSITION);
}

export function getDistanceFromGalacticCentre(position: Vector3) {
  return position.distanceTo(GALACTIC_CENTRE_POSITION);
}
