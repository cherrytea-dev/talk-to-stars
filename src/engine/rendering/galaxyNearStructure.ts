import {
  InstancedBufferAttribute,
  InstancedMesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  AdditiveBlending,
  type Data3DTexture,
  type Texture,
} from "three/webgpu";
import {
  cameraPosition,
  cameraProjectionMatrix,
  cameraWorldMatrix,
  exp,
  float,
  instancedBufferAttribute,
  materialColor,
  materialOpacity,
  modelWorldMatrixInverse,
  positionGeometry,
  smoothstep,
  texture3D,
  vec3,
  vec4,
  viewportSize,
} from "three/tsl";
import type { GalaxyLightSamples } from "./galaxyParticleLayer";

/** Camera-facing quads use the ordinary mesh/log-depth path. Sprite offsets
 * distort at atlas coordinates; all parcel placement stays host-local here.
 */
export function createGalaxyNearStructureLayer(
  samples: GalaxyLightSamples,
  texture: Texture,
  dustTexture: Data3DTexture,
  depthRatio: number,
  hii: boolean,
  extinction = 24,
) {
  const position = instancedBufferAttribute<"vec3">(
    new InstancedBufferAttribute(samples.positions, 3),
    "vec3",
  );
  const cameraLocal = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
  const offset = cameraLocal.sub(position);
  const distance = offset.length().max(0.002);
  const focalPixels = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(viewportSize.y.mul(0.5));
  const pixels = float(hii ? 0.0014 : 0.0009)
    .mul(focalPixels)
    .div(distance)
    .clamp(hii ? 1.5 : 1.25, hii ? 7 : 5);
  const size = pixels.mul(distance).div(focalPixels);
  const right = modelWorldMatrixInverse
    .mul(cameraWorldMatrix.mul(vec4(1, 0, 0, 0)))
    .xyz.normalize();
  const up = modelWorldMatrixInverse.mul(cameraWorldMatrix.mul(vec4(0, 1, 0, 0))).xyz.normalize();
  const material = new MeshBasicNodeMaterial({
    map: texture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  material.positionNode = position.add(
    right.mul(positionGeometry.x).add(up.mul(positionGeometry.y)).mul(size),
  );
  const spectralColor = materialColor.mul(
    instancedBufferAttribute<"vec3">(new InstancedBufferAttribute(samples.colors, 3), "vec3"),
  );
  material.colorNode = spectralColor;
  // Attenuate the light through the same dust medium as the integrated volume.
  // The finite segment ends at the camera, including when it enters the disc.
  let transmission = float(1).add(0);
  const ray = offset.div(distance);
  const segment = distance.min(0.35);
  for (let step = 0; step < 8; step++) {
    const point = position.add(ray.mul(segment.mul((step + 0.5) / 8)));
    const uvw = point.div(vec3(1, 1, depthRatio)).add(0.5);
    const dust = texture3D(dustTexture).sample(uvw.clamp(0, 1)).a;
    transmission = transmission.mul(exp(dust.mul(segment).mul(-extinction / 8)));
  }
  // These are local light parcels. Distant parts of the host belong to the
  // integrated volume, even when another part of its disc is near the camera.
  // A minimum screen footprint must never turn the whole host into grain.
  const proximity = smoothstep(0.035, 0.16, distance).oneMinus();
  material.opacityNode = transmission.mul(materialOpacity).mul(proximity);
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), material, samples.positions.length / 3);
  mesh.name = hii ? "galaxy-near-hii-light" : "galaxy-near-stellar-light";
  mesh.frustumCulled = false;
  mesh.renderOrder = hii ? 6 : 5;
  return {
    mesh,
    material,
    spectralColor,
    dispose: () => {
      mesh.removeFromParent();
      mesh.dispose();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
