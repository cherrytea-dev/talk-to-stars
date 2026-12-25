import { describe, expect, it } from "vitest";
import { Mesh, PerspectiveCamera, Raycaster, SphereGeometry, Sprite, Vector3 } from "three";

import { getGalacticCentrePosition } from "../../features/cosmos/galacticReference";
import { syncSolarSystemAnchor } from "./solarSystemAnchor";

function fixture() {
  const camera = new PerspectiveCamera(95, 16 / 9, 0.0005, 1e15);
  const marker = new Sprite();
  marker.userData.pixelSize = 9;
  const halo = new Sprite();
  halo.userData.pixelSize = 28;
  const pickProxy = new Mesh(new SphereGeometry(1, 16, 12));
  pickProxy.userData.objectId = "sun";
  const centre = getGalacticCentrePosition();
  return {
    marker,
    halo,
    pickProxy,
    camera,
    originOffset: new Vector3(centre.x, centre.y, centre.z),
    viewportHeight: 720,
    localSunActive: false,
  };
}

describe("collapsed Sun marker in an external stellar system", () => {
  it("keeps the marker and selectable Sun at heliocentric zero across a camera rebase", () => {
    const frame = fixture();
    for (const shift of [new Vector3(), new Vector3(70_000, -20_000, 50_000)]) {
      frame.originOffset.add(shift);
      // A dormant solar runtime does not refresh the proxy or marker itself.
      syncSolarSystemAnchor(frame);
      for (const object of [frame.marker, frame.halo, frame.pickProxy])
        expect(object.position.clone().add(frame.originOffset).length()).toBe(0);
      frame.pickProxy.updateMatrixWorld(true);
      const ray = new Raycaster(frame.camera.position, frame.marker.position.clone().normalize());
      const hits = ray.intersectObject(frame.pickProxy);
      expect(hits[0]?.object.userData.objectId).toBe("sun");
      expect(frame.pickProxy.visible).toBe(true);
    }
  });

  it("covers a five-pixel picking radius in both size modes and follows marker visibility", () => {
    const frame = fixture();
    for (const pixels of [9, 3.2]) {
      frame.marker.userData.pixelSize = pixels;
      syncSolarSystemAnchor(frame);
      const unitsPerPixel =
        (2 * frame.originOffset.length() * Math.tan((95 * Math.PI) / 360)) / 720;
      expect(frame.marker.scale.x / unitsPerPixel).toBeCloseTo(pixels);
      expect(frame.pickProxy.scale.x / unitsPerPixel).toBeCloseTo(5);
    }
    frame.marker.visible = false;
    syncSolarSystemAnchor(frame);
    expect(frame.pickProxy.visible).toBe(false);
  });

  it("leaves the resolved Sun's picking geometry to the active local runtime", () => {
    const frame = fixture();
    frame.localSunActive = true;
    frame.marker.visible = false;
    frame.pickProxy.position.set(1, 2, 3);
    frame.pickProxy.scale.setScalar(0.75);
    syncSolarSystemAnchor(frame);
    expect(frame.pickProxy.position.toArray()).toEqual([1, 2, 3]);
    expect(frame.pickProxy.scale.x).toBe(0.75);
    expect(frame.pickProxy.visible).toBe(true);
  });
});
