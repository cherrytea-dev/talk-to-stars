import {
  type Node,
  BufferGeometry,
  Data3DTexture,
  DoubleSide,
  Float32BufferAttribute,
  LinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  RGFormat,
  Vector3,
} from "three/webgpu";
import {
  color,
  exp,
  float,
  mix,
  positionGeometry,
  smoothstep,
  texture3D,
  uniform,
} from "three/tsl";
import { loadBinaryDensity } from "../../features/compact-objects/binaryFlowData";
import type { MassTransferMechanism } from "../../features/compact-objects/binaryMassTransfer";
import { FLOW_REFERENCES } from "../../features/compact-objects/binaryFlowModel";
import { applyLocalObjectPrecision } from "./localObjectPrecision";

// Back-to-front volume slices use the same depth buffer as the donor and the
// inner disk. Switch the slicing axis when orbiting the volume to avoid grazing
// planes. Only the order of sample planes changes; the field stays fixed.
const SLICE_COUNT = 112;
export function createBinaryDensityVolume(
  mechanism: MassTransferMechanism,
  scale: number,
  opacity: Node<"float">,
) {
  const geometry = new BufferGeometry();
  const positions = new Float32BufferAttribute(new Float32Array(SLICE_COUNT * 4 * 3), 3);
  geometry.setAttribute("position", positions);
  const indices = [];
  for (let s = 0; s < SLICE_COUNT * 4; s += 4) indices.push(s, s + 1, s + 2, s, s + 2, s + 3);
  geometry.setIndex(indices);

  function densityTexture(data: Uint8Array, width: number, height: number, depth: number) {
    const texture = new Data3DTexture(data, width, height, depth);
    texture.format = RGFormat;
    texture.minFilter = texture.magFilter = LinearFilter;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    return texture;
  }
  // A lens can render before the snapshot arrives. Keep a valid 3D binding
  // on both backends, then replace it with an immutable, full-size texture.
  const densityMap = texture3D(densityTexture(new Uint8Array(2), 1, 1, 1));
  const extent = uniform(new Vector3(1, 1, 1)),
    center = uniform(new Vector3());
  const step = uniform(0.01);
  const grid = uniform(new Vector3(1, 1, 1));
  const ref = FLOW_REFERENCES[mechanism];
  const wind = mechanism === "focused-wind";
  const material = applyLocalObjectPrecision(
    new MeshBasicNodeMaterial({
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      forceSinglePass: true,
    }),
  );
  function field(uvw: Node<"vec3">) {
    const p = uvw.sub(0.5).mul(extent).add(center);
    const r = p.xz.length();
    const sample = densityMap.sample(uvw).level(float(0));
    const encoded = sample.r;
    const thermal = sample.g;
    const density = float(81).pow(encoded).sub(1).div(80);
    const edge = uvw.min(float(1).sub(uvw));
    const window = wind
      ? float(1).sub(smoothstep(0.68, 1, uvw.sub(0.5).length().mul(2)))
      : smoothstep(0, 0.016, edge.x.min(edge.y).min(edge.z));
    const resolved = smoothstep(ref.joinRadius * 0.16, ref.joinRadius, r);
    // Inner gas becomes optically thick. Farther out the shock and stream are
    // translucent. Preserve their measured density contrast in the transfer.
    const heating = float(1).sub(smoothstep(0, wind ? 0.16 : 0.46, r));
    const extinction = density
      .pow(wind ? 0.73 : 0.76)
      .mul(wind ? 25 : 44)
      .mul(heating.mul(wind ? 0.5 : 9).add(1));
    // Map the mass-weighted source thermal tracer and local density to radiance.
    // The transfer function is qualitative, shared across all views of a field.
    const luminous = smoothstep(0.32, 0.98, encoded);
    const gas = wind
      ? mix(color("#769db5"), color("#b8d5e2"), luminous)
      : mix(color("#bb816c"), color("#e79c67"), luminous);
    const hot = mix(color(wind ? "#96b9ce" : "#e3a578"), color("#fff0cf"), thermal);
    const spectrum = mix(gas, hot, smoothstep(0.25, 0.92, thermal));
    return {
      rgb: spectrum.mul(luminous.mul(0.64).add(0.58)),
      extinction: extinction.mul(resolved).mul(window),
    };
  }
  const medium = field(positionGeometry.add(0.5));
  material.opacityNode = float(1)
    .sub(exp(medium.extinction.mul(step).negate()))
    .mul(opacity);
  material.colorNode = medium.rgb;
  const mesh = new Mesh(geometry, material);
  mesh.name = "Simulated gas density";
  mesh.renderOrder = 4;
  mesh.visible = false;
  let disposed = false,
    loaded = false,
    lastOrder = 0;
  const eyeFromCenter = new Vector3();

  function setEye(eye: Vector3) {
    if (!loaded) return;
    eyeFromCenter.copy(eye).sub(mesh.position).normalize();
    let axis = 0,
      score = -1;
    for (let i = 0; i < 3; i++) {
      const next = Math.abs(eyeFromCenter.getComponent(i)) / extent.value.getComponent(i);
      if (next > score) {
        axis = i;
        score = next;
      }
    }
    const sign = eyeFromCenter.getComponent(axis) < 0 ? -1 : 1;
    step.value =
      extent.value.getComponent(axis) /
      (SLICE_COUNT * Math.max(0.01, Math.abs(eyeFromCenter.getComponent(axis))));
    const order = sign * (axis + 1);
    if (order === lastOrder) return;
    lastOrder = order;
    const a = (axis + 1) % 3,
      b = (axis + 2) % 3;
    for (let s = 0; s < SLICE_COUNT; s++) {
      const plane = sign * ((s + 0.5) / SLICE_COUNT - 0.5);
      for (let corner = 0; corner < 4; corner++) {
        const idx = s * 4 + corner;
        positions.setComponent(idx, axis, plane);
        positions.setComponent(idx, a, corner === 1 || corner === 2 ? 0.5 : -0.5);
        positions.setComponent(idx, b, corner >= 2 ? 0.5 : -0.5);
      }
    }
    positions.needsUpdate = true;
    mesh.visible = true;
  }
  const ready = loadBinaryDensity(mechanism).then(({ size, lower, upper, data }) => {
    if (disposed) return;
    grid.value.fromArray(size);
    const placeholder = densityMap.value;
    densityMap.value = densityTexture(data, size[0], size[1], size[2]);
    placeholder.dispose();
    center.value.fromArray(lower);
    extent.value.fromArray(upper).sub(center.value);
    center.value.addScaledVector(extent.value, 0.5);
    mesh.position.copy(center.value).multiplyScalar(scale);
    mesh.position.x += 1;
    mesh.scale.copy(extent.value).multiplyScalar(scale);
    loaded = true;
  });
  ready.catch((error) => console.error("Unable to load simulated binary gas", error));
  return {
    mesh,
    setEye,
    field,
    extent,
    center,
    grid,
    ready,
    dispose() {
      disposed = true;
      geometry.dispose();
      material.dispose();
      densityMap.value.dispose();
    },
  };
}
