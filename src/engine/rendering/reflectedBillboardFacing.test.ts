import { describe, expect, it } from "vitest";
import { Euler, Matrix4, Quaternion, Vector3 } from "three/webgpu";

import { ReflectedBillboardFacing } from "./reflectedBillboardFacing";

function expectDirection(actual: Vector3, expected: Vector3) {
  expect(actual.normalize().dot(expected.normalize())).toBeGreaterThan(0.999_999);
}

describe("ReflectedBillboardFacing", () => {
  it("keeps both plane axes camera-facing through a reflected parent", () => {
    const parentRotation = new Quaternion().setFromEuler(new Euler(0.42, -0.73, 0.18));
    const parentMatrix = new Matrix4().compose(
      new Vector3(17, -4, 9),
      parentRotation,
      new Vector3(5, -5, 5),
    );
    const cameraRotation = new Quaternion().setFromEuler(new Euler(-0.31, 0.94, -0.22));
    const localRotation = new ReflectedBillboardFacing().getLocalQuaternion(
      parentMatrix,
      cameraRotation,
      new Quaternion(),
    );
    const worldRight = new Vector3(1, 0, 0)
      .applyQuaternion(localRotation)
      .transformDirection(parentMatrix);
    const worldUp = new Vector3(0, 1, 0)
      .applyQuaternion(localRotation)
      .transformDirection(parentMatrix);

    expectDirection(worldRight, new Vector3(1, 0, 0).applyQuaternion(cameraRotation));
    expectDirection(worldUp, new Vector3(0, 1, 0).applyQuaternion(cameraRotation));
  });

  it("changes continuously across nearby camera angles", () => {
    const parentMatrix = new Matrix4().compose(
      new Vector3(),
      new Quaternion().setFromEuler(new Euler(0.2, 1.1, -0.4)),
      new Vector3(3, -3, 3),
    );
    const transform = new ReflectedBillboardFacing();
    const before = transform.getLocalQuaternion(
      parentMatrix,
      new Quaternion().setFromEuler(new Euler(0.1, Math.PI - 1e-4, 0.3)),
      new Quaternion(),
    );
    const after = transform.getLocalQuaternion(
      parentMatrix,
      new Quaternion().setFromEuler(new Euler(0.1, Math.PI + 1e-4, 0.3)),
      new Quaternion(),
    );

    expect(Math.abs(before.dot(after))).toBeGreaterThan(0.999_999);
  });
});
