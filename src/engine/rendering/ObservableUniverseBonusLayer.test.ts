import { describe, expect, it } from "vitest";
import { Texture, TextureLoader, Vector3 } from "three/webgpu";

import { L11_BONUS_MAX_CAMERA_DISTANCE } from "../../features/fictional/observableUniverseBonusTransition";

import { ObservableUniverseBonusLayer } from "./ObservableUniverseBonusLayer";

function createLayer() {
  const loader = { load: () => new Texture() } as unknown as TextureLoader;
  return new ObservableUniverseBonusLayer(loader);
}

describe("L11bonus flight limit", () => {
  it("caps angled outward flight in the local frame at cosmological coordinates", () => {
    const layer = createLayer();
    const origin = new Vector3(0, 0, 4.474232375e17);
    layer.activate(origin.clone(), new Texture());
    const camera = new Vector3(30, 40, 0);
    expect(layer.constrainCameraPosition(camera, origin)).toBe(true);
    expect(layer.getDistanceToSphere(camera, origin)).toBeCloseTo(
      L11_BONUS_MAX_CAMERA_DISTANCE,
      10,
    );
    expect(camera.x / camera.y).toBeCloseTo(3 / 4, 10);
    layer.dispose();
  });

  it("allows inward and lateral travel inside the cap and flight back into the sphere", () => {
    const layer = createLayer();
    const origin = new Vector3(100, 200, 300);
    layer.activate(new Vector3(104, 202, 301), new Texture());
    for (const camera of [new Vector3(4, 2, 19), new Vector3(8, 8, 1), new Vector3(4, 2, 1)]) {
      const before = camera.clone();
      expect(layer.constrainCameraPosition(camera, origin)).toBe(false);
      expect(camera.toArray()).toEqual(before.toArray());
    }
    layer.dispose();
  });
});
