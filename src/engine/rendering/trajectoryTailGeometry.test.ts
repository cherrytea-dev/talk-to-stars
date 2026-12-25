import { Color, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";

import { DEFAULT_ATLAS_VISUAL_SETTINGS } from "../../features/atlas/atlasVisualPreferences";
import {
  createTrajectoryTailGeometry,
  updateTrajectoryTailGeometry,
} from "./trajectoryTailGeometry";

describe("trajectory tail geometry", () => {
  it("builds a tapered ribbon whose head follows the latest state", () => {
    const path = [new Vector3(0, 0, 0), new Vector3(1, 0.2, 0), new Vector3(2, 0.5, 0)];
    const geometry = createTrajectoryTailGeometry(
      path,
      new Color("#ffffff"),
      { ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit, trailEnabled: true, trailTaper: 1 },
      0.4,
      new Vector3(2, 0, 5),
    );
    const positions = geometry.getAttribute("position");
    const head = new Vector3()
      .fromBufferAttribute(positions, positions.count - 1)
      .add(new Vector3().fromBufferAttribute(positions, positions.count - 2))
      .multiplyScalar(0.5);

    expect(positions.count).toBe(12);
    expect(head.distanceTo(path.at(-1)!)).toBeLessThan(1e-6);
  });

  it("reuses persistent attributes while the spacecraft and camera move", () => {
    const path = Array.from(
      { length: 24 },
      (_, index) => new Vector3(index * 0.5, Math.sin(index * 0.2), index * 0.04),
    );
    const settings = {
      ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit,
      trailEnabled: true,
    };
    const geometry = createTrajectoryTailGeometry(
      path,
      new Color("#ffffff"),
      settings,
      0.2,
      new Vector3(2, 3, 4),
    );
    const position = geometry.getAttribute("position");
    const color = geometry.getAttribute("color");

    const update = updateTrajectoryTailGeometry(
      geometry,
      path.map((point) => point.clone().addScalar(0.1)),
      new Color("#ffcc88"),
      settings,
      0.2,
      new Vector3(4, 3, 2),
    );

    expect(update.reallocated).toBe(false);
    expect(geometry.getAttribute("position")).toBe(position);
    expect(geometry.getAttribute("color")).toBe(color);
    expect(geometry.drawRange.count).toBe(update.vertexCount);
  });
});
