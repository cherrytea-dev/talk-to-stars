import { Matrix4, Quaternion, Vector3 } from "three/webgpu";

/**
 * Computes a plane rotation that remains camera-facing below a parent with
 * uniform scale even when one axis is reflected. Matrix decomposition cannot
 * represent that reflection as a quaternion and produces view-dependent flips.
 */
export class ReflectedBillboardFacing {
  private readonly inverseParent = new Matrix4();
  private readonly localBasis = new Matrix4();
  private readonly localRight = new Vector3();
  private readonly localUp = new Vector3();
  private readonly localNormal = new Vector3();

  getLocalQuaternion(
    parentWorldMatrix: Matrix4,
    cameraWorldQuaternion: Quaternion,
    output: Quaternion,
  ) {
    this.inverseParent.copy(parentWorldMatrix).invert();
    this.localRight
      .set(1, 0, 0)
      .applyQuaternion(cameraWorldQuaternion)
      .transformDirection(this.inverseParent);
    this.localUp
      .set(0, 1, 0)
      .applyQuaternion(cameraWorldQuaternion)
      .transformDirection(this.inverseParent);
    this.localNormal.crossVectors(this.localRight, this.localUp).normalize();
    this.localBasis.makeBasis(this.localRight, this.localUp, this.localNormal);
    return output.setFromRotationMatrix(this.localBasis).normalize();
  }
}
