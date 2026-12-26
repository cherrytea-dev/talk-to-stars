import { describe, expect, it } from "vitest";
import { Mesh, PerspectiveCamera, SphereGeometry, Sprite, Vector3 } from "three/webgpu";
import { cycleTouchTarget, TouchPicker, TOUCH_RADIUS } from "./touchPicking";

function setup() {
  const camera = new PerspectiveCamera(90, 1, 0.1, 500);
  camera.updateMatrixWorld();
  const surfaces = new Map<Mesh, string>();
  const picker = new TouchPicker(
    camera,
    { width: 200, height: 200 },
    100,
    100,
    TOUCH_RADIUS,
    surfaces,
  );
  return { surfaces, picker };
}

describe("touch selection", () => {
  it("selects visible screen neighbours in distance order and cycles with slight drift", () => {
    const { picker } = setup();
    picker.add({ id: "outside" }, new Vector3(25, 0, -100));
    picker.add({ id: "close" }, new Vector3(4, 0, -100));
    picker.add({ id: "far" }, new Vector3(2, 0, -10));
    picker.add({ id: "close" }, new Vector3(4, 0, -100));
    picker.add({ id: "behind" }, new Vector3(0, 0, 50));
    const targets = picker.resolve([], new WeakMap());
    expect(targets.map((hit) => hit.id)).toEqual(["close", "far"]);
    expect(cycleTouchTarget(targets, { x: 100, y: 100, id: "close" }, 104, 103).id).toBe("far");
    expect(cycleTouchTarget(targets, { x: 100, y: 100, id: "close" }, 120, 100).id).toBe("close");
    expect(cycleTouchTarget(targets, { x: 100, y: 100, id: "far" }, 100, 100).id).toBe("close");
  });
  it("tests each centre against the planet, including a moon in front and one behind", () => {
    const { picker, surfaces } = setup();
    const planet = new Mesh(new SphereGeometry(1, 32, 24));
    planet.position.set(0, 0, -10);
    planet.updateMatrixWorld();
    surfaces.set(planet, "planet");
    picker.add({ id: "hidden" }, new Vector3(0.5, 0, -12));
    picker.add({ id: "transit" }, new Vector3(0.3, 0, -8));
    picker.add({ id: "beside" }, new Vector3(2, 0, -12));
    expect(picker.resolve([], new WeakMap()).map((item) => item.id)).toEqual([
      "planet",
      "transit",
      "beside",
    ]);
  });
  it("uses the displayed label bounds only when the label is visible", () => {
    const proxy = new Mesh();
    proxy.position.set(40, 0, -100);
    proxy.userData.objectId = "moon";
    proxy.updateMatrixWorld();
    const label = new Sprite();
    label.scale.set(30, 8, 1);
    label.position.set(13, 0, -100);
    label.updateMatrixWorld();
    const labels = new WeakMap([[proxy, label]]);
    expect(setup().picker.resolve([proxy], labels)[0].id).toBe("moon");
    label.visible = false;
    expect(setup().picker.resolve([proxy], labels)).toEqual([]);
  });
});
