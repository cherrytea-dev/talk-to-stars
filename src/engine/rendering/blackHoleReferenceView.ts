import { Quaternion, Vector3 } from "three/webgpu";
import { galacticCartesianParsecsToDisplay } from "../../features/stellar/coordinates";
import { BLACK_HOLE_REFERENCE_INCLINATION_DEGREES } from "./blackHolePhysics";

/** Fixed world pole. Camera motion must never rotate the physical disk. */
export function getBlackHoleReferenceOrientation(
  centre: Vector3,
  inclinationDegrees = BLACK_HOLE_REFERENCE_INCLINATION_DEGREES,
) {
  const sightline = centre.clone().negate().normalize();
  const north = galacticCartesianParsecsToDisplay(0, 0, 1).normalize();
  north.addScaledVector(sightline, -north.dot(sightline)).normalize();
  const angle = (inclinationDegrees * Math.PI) / 180;
  const normal = sightline.multiplyScalar(Math.cos(angle)).addScaledVector(north, Math.sin(angle));
  return new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), normal);
}
