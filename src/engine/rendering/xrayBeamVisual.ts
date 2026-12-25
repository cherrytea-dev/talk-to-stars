import { createPulsarReceiverGlare } from "./pulsarReceiverGlare";
import {
  AdditiveBlending,
  BackSide,
  ConeGeometry,
  MathUtils,
  type Texture,
  type PerspectiveCamera,
  Mesh,
  MeshBasicNodeMaterial,
  Quaternion,
  Vector3,
} from "three/webgpu";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { float, positionGeometry, smoothstep, uniform } from "three/tsl";
import { pulsarBeamColumn, pulsarBeamColor } from "./pulsarBeamVolume";
import { applyLocalObjectPrecision } from "./localObjectPrecision";

// Illustrative opening angle in the display orbit plane. The X-rays are drawn in false colour.
export const XRAY_BEAM_HALF_ANGLE = Math.PI / 50;
const up = new Vector3(0, 1, 0);

export function xraySweepDirection(toSource: Vector3, phase: number) {
  return toSource.clone().negate().applyAxisAngle(up, phase);
}

export function createXrayBeamVisual(beamMap: Texture) {
  const target = uniform(new Vector3());
  const targetRadius = uniform(0);
  const worldLength = uniform(1);
  const visual = uniform(true);
  const slope = Math.tan(XRAY_BEAM_HALF_ANGLE);
  const opacity = uniform(0);
  const material = applyLocalObjectPrecision(
    new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: AdditiveBlending,
      side: BackSide,
    }),
  );
  material.colorNode = pulsarBeamColor();
  const column = pulsarBeamColumn({
    farWall: positionGeometry,
    worldLength,
    slope,
    beamMap,
    visual,
    poleSign: positionGeometry.y.greaterThan(0).select(float(1), float(-1)),
    axialFade: (along) => smoothstep(0.15, 1, along).oneMinus().pow(2),
    transmission(point) {
      // Each emitting ray ends at its first intersection with the companion.
      const distance = point.length().toVar();
      const ray = point.div(distance.max(0.00001));
      const closest = target.dot(ray);
      const perpendicular = target.sub(ray.mul(closest));
      const discriminant = targetRadius.mul(targetRadius).sub(perpendicular.dot(perpendicular));
      const firstHit = closest.sub(discriminant.max(0).sqrt());
      return discriminant
        .greaterThan(0)
        .and(closest.greaterThan(0))
        .and(distance.greaterThan(firstHit))
        .select(float(0), float(1));
    },
  });
  // The system-scale cone has a smaller opening angle than the close-up preview.
  material.opacityNode = column.div(slope).mul(opacity).clamp(0, 0.65);
  // The back cap is also a ray-march entry surface when seen nearly end-on.
  // It contributes no surface emission; the volume inside fades to zero at the rim.
  const south = new ConeGeometry(slope, 1, 64);
  south.translate(0, -0.5, 0);
  const north = south.clone().rotateZ(Math.PI);
  const geometry = mergeGeometries([north, south]);
  north.dispose();
  south.dispose();
  const mesh = new Mesh(geometry, material);
  mesh.name = "Pulsed irradiation · opposing X-ray beams";
  mesh.renderOrder = 4;
  const receiver = createPulsarReceiverGlare();
  const inverse = new Quaternion();
  const toEye = new Vector3();
  const donorToRay = new Vector3();
  return {
    mesh,
    resetGlare: receiver.reset,
    update(
      sourceLocal: Vector3,
      toSource: Vector3,
      direction: Vector3,
      camera: PerspectiveCamera,
      separation: number,
      radius: number,
      weight: number,
      visualMode: boolean,
      rendererSeconds: number,
    ) {
      const length = 3.5 * separation;
      worldLength.value = length;
      visual.value = visualMode;
      mesh.position.copy(sourceLocal);
      mesh.quaternion.setFromUnitVectors(up, direction);
      mesh.scale.setScalar(length);
      target.value
        .copy(toSource)
        .multiplyScalar(-separation / length)
        .applyQuaternion(inverse.copy(mesh.quaternion).invert());
      targetRadius.value = radius / length;
      toEye.subVectors(camera.position, sourceLocal);
      const distance = toEye.length();
      const axialView = toEye.dot(direction) / (distance || 1);
      // The longer emitting column seen end-on needs the same exposure
      // correction for either pole, including just before the beam reaches the eye.
      const projectedWidth = Math.sqrt(Math.max(0, 1 - axialView * axialView));
      const columnExposure = Math.hypot(projectedWidth, slope) / Math.hypot(1, slope);
      opacity.value = 0.52 * weight * columnExposure;
      mesh.visible = weight > 0;
      // Test the source-to-eye segment against the donor, including a camera
      // between the two stars. All vectors are relative to the pulsar.
      const nearest = MathUtils.clamp(
        (-separation * toSource.dot(toEye)) / (distance * distance || 1),
        0,
        1,
      );
      const occulted =
        donorToRay
          .copy(toSource)
          .multiplyScalar(separation)
          .addScaledVector(toEye, nearest)
          .lengthSq() <=
        radius * radius;
      if (visualMode && mesh.visible && !occulted) {
        // The tail length bounds the drawn volume. The radiation continues beyond it.
        return receiver.update(rendererSeconds, camera, toEye, direction, Infinity, XRAY_BEAM_HALF_ANGLE);
      }
      receiver.reset();
      return 0;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
