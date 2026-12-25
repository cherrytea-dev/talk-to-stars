import { describe, expect, it } from "vitest";
import { Color, PerspectiveCamera, Vector3 } from "three/webgpu";
import { materializeCompactBinarySystem } from "../../features/compact-objects/compactBinarySystems";
import { evaluateCataloguedTopologyOffsets } from "../../features/stellar/cataloguedTopologyMotion";
import { AU_DISPLAY_UNITS } from "../../features/solar/solarUnits";
import {
  createProjectedSeparationGuide,
  updateProjectedSeparationGuide,
} from "./projectedSeparationGuide";

const width = 1100,
  height = 760;
const cameraFor = (centre: Vector3, companion: Vector3, origin: Vector3) => {
  const camera = new PerspectiveCamera(60, width / height, 0.00001, 1e15);
  const middle = centre.clone().add(companion).multiplyScalar(0.5).sub(origin);
  const span = centre.distanceTo(companion);
  camera.position.copy(middle).add(new Vector3(0, span * 1.4, span * 1.8));
  camera.lookAt(middle);
  camera.updateMatrixWorld();
  return camera;
};

describe("projected separation guides", () => {
  it("connects V404's actual evaluated tertiary instead of independently choosing a zero-degree ray", () => {
    const system = materializeCompactBinarySystem("v404-cygni-system")!;
    const relation = system.topology.orbits.find(
      (o) => o.geometry.kind === "projected-separation",
    )!;
    const offsets = evaluateCataloguedTopologyOffsets(system.topology, Date.UTC(2026, 10, 27));
    const origin = new Vector3(6e10, -2e10, 3e10);
    const world = (id: string) => {
      const o = offsets.get(id)!;
      return new Vector3(o.xAu, o.yAu, o.zAu).multiplyScalar(AU_DISPLAY_UNITS).add(origin);
    };
    const centre = world(relation.centreId),
      companion = world(relation.orbiterId);
    expect(Math.abs(companion.z - centre.z)).toBeGreaterThan(100); // catches the original zero-angle discrepancy
    const guide = createProjectedSeparationGuide(new Color("white"));
    const camera = cameraFor(centre, companion, origin);
    expect(
      updateProjectedSeparationGuide(guide, centre, companion, origin, camera, width, height),
    ).toBe(true);
    guide.updateMatrixWorld();
    const from = new Vector3()
      .fromBufferAttribute(guide.geometry.getAttribute("position"), 0)
      .applyMatrix4(guide.matrixWorld);
    const to = new Vector3()
      .fromBufferAttribute(guide.geometry.getAttribute("position"), 1)
      .applyMatrix4(guide.matrixWorld);
    expect(from.distanceTo(centre.clone().sub(origin))).toBeLessThan(1e-8);
    const expected = companion.clone().sub(origin).project(camera),
      actual = to.project(camera);
    expect(
      Math.hypot(((actual.x - expected.x) * width) / 2, ((actual.y - expected.y) * height) / 2),
    ).toBeLessThan(0.01);
    expect(guide.material.isLineDashedNodeMaterial).toBe(true);
  });
  it("follows custom three-dimensional display positions after rebasing without applying Visual scale twice", () => {
    const guide = createProjectedSeparationGuide(new Color("white"));
    const centre = new Vector3(1e11, -3e10, 4e10),
      origin = centre.clone();
    for (const factor of [1, 12]) {
      const companion = centre.clone().add(new Vector3(100, 300, -700).multiplyScalar(factor));
      guide.scale.setScalar(factor);
      updateProjectedSeparationGuide(
        guide,
        centre,
        companion,
        origin,
        cameraFor(centre, companion, origin),
        width,
        height,
      );
      guide.updateMatrixWorld();
      const end = new Vector3()
        .fromBufferAttribute(guide.geometry.getAttribute("position"), 1)
        .applyMatrix4(guide.matrixWorld);
      expect(end.distanceTo(companion.clone().sub(origin))).toBeLessThan(1e-6);
      expect(guide.scale.toArray()).toEqual([1, 1, 1]);
    }
  });
  it("suppresses an off-screen connection in a close-up, avoiding an unexplained ray", () => {
    const guide = createProjectedSeparationGuide(new Color("white"));
    const centre = new Vector3(),
      companion = new Vector3(1000, 0, 0),
      origin = new Vector3();
    const camera = new PerspectiveCamera(60, width / height, 0.01, 1e8);
    camera.position.set(0, 0, 10);
    camera.lookAt(centre);
    camera.updateMatrixWorld();
    expect(
      updateProjectedSeparationGuide(guide, centre, companion, origin, camera, width, height),
    ).toBe(false);
    expect(
      updateProjectedSeparationGuide(
        guide,
        centre,
        companion,
        origin,
        cameraFor(centre, companion, origin),
        width,
        height,
      ),
    ).toBe(true);
  });
});
