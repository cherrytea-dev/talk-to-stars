import { Matrix4, Quaternion, Vector3 } from "three/webgpu";

const EPSILON = 1e-10;

interface EarthPointingOrientationOptions {
  modelAntennaAxis: readonly [number, number, number];
  modelReferenceAxis: readonly [number, number, number];
  earthDirection: Vector3;
  celestialNorth: Vector3;
}

export function getEarthPointingOrientation({
  modelAntennaAxis,
  modelReferenceAxis,
  earthDirection,
  celestialNorth,
}: EarthPointingOrientationOptions) {
  const targetAntenna = earthDirection.clone();
  if (targetAntenna.lengthSq() < EPSILON) return new Quaternion();
  targetAntenna.normalize();

  const localAntenna = new Vector3().fromArray(modelAntennaAxis).normalize();
  const localReference = orthogonalReference(
    new Vector3().fromArray(modelReferenceAxis),
    localAntenna,
  );
  const targetReference = orthogonalReference(celestialNorth, targetAntenna);

  const localFrame = makeAntennaFrame(localAntenna, localReference);
  const targetFrame = makeAntennaFrame(targetAntenna, targetReference);
  return targetFrame.multiply(localFrame.invert()).normalize();
}

function orthogonalReference(reference: Vector3, antenna: Vector3) {
  const projected = reference.clone().addScaledVector(antenna, -reference.dot(antenna));
  if (projected.lengthSq() >= EPSILON) return projected.normalize();

  const fallback = Math.abs(antenna.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
  return fallback.addScaledVector(antenna, -fallback.dot(antenna)).normalize();
}

function makeAntennaFrame(antenna: Vector3, reference: Vector3) {
  const side = new Vector3().crossVectors(antenna, reference).normalize();
  const correctedReference = new Vector3().crossVectors(side, antenna).normalize();
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(correctedReference, side, antenna),
  );
}
