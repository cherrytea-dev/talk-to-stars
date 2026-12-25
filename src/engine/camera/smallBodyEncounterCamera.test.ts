import { describe, expect, it } from "vitest";
import { Vector3 } from "three/webgpu";

import { getSmallBodyEncounterView } from "./smallBodyEncounterCamera";

describe("small-body encounter camera", () => {
  it("keeps the camera clear of the target and frames the real parent direction", () => {
    const target = new Vector3(20, 0, 0);
    const parent = new Vector3(0, 0, 0);
    const view = getSmallBodyEncounterView({
      targetPosition: target,
      parentPosition: parent,
      targetRadius: 0.00002,
      parentRadius: 0.06,
    });

    expect(view.cameraPosition.distanceTo(target)).toBeGreaterThan(0.00002 * 3);
    expect(view.fieldOfViewDegrees).toBeGreaterThanOrEqual(0.35);
    expect(view.fieldOfViewDegrees).toBeLessThanOrEqual(40);

    const forward = view.lookTarget.clone().sub(view.cameraPosition).normalize();
    const toTarget = target.clone().sub(view.cameraPosition).normalize();
    const toParent = parent.clone().sub(view.cameraPosition).normalize();
    expect(forward.angleTo(toTarget)).toBeLessThan((view.fieldOfViewDegrees * Math.PI) / 360);
    expect(forward.angleTo(toParent)).toBeLessThan((view.fieldOfViewDegrees * Math.PI) / 360);
  });
});
