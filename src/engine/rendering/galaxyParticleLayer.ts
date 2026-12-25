import {
  AdditiveBlending,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  InstancedBufferAttribute,
  PointsNodeMaterial,
  Sprite,
  type Texture,
} from "three/webgpu";
import { instancedBufferAttribute, materialColor, mul, uniform } from "three/tsl";

export interface GalaxyLightSamples {
  positions: Float32Array;
  colors: Float32Array;
  sizes?: Float32Array;
}

/** One instanced light channel shared by Gaia Sky billboards and generated hosts. */
export function createGalaxyParticleLayer(
  samples: GalaxyLightSamples,
  options: {
    texture: Texture;
    opacity: number;
    size?: number;
    sizeAttenuation: boolean;
    alphaTest?: number;
    depthTest?: boolean;
    renderOrder: number;
  },
) {
  const count = samples.positions.length / 3;
  if (
    !Number.isInteger(count) ||
    samples.colors.length !== count * 3 ||
    (samples.sizes && samples.sizes.length !== count)
  )
    throw new RangeError("Inconsistent galaxy light channel buffers");
  const material = new PointsNodeMaterial({
    map: options.texture,
    size: options.size ?? 1,
    sizeAttenuation: options.sizeAttenuation,
    transparent: true,
    opacity: options.opacity,
    alphaTest: options.alphaTest ?? 0,
    depthTest: options.depthTest ?? true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  const positions = new InstancedBufferAttribute(samples.positions, 3);
  const colors = new InstancedBufferAttribute(samples.colors, 3);
  material.positionNode = instancedBufferAttribute(positions, "vec3");
  const spectralColor = materialColor.mul(instancedBufferAttribute(colors, "vec3"));
  material.colorNode = spectralColor;
  const detail = uniform(1);
  if (samples.sizes)
    material.sizeNode = mul(
      instancedBufferAttribute(new InstancedBufferAttribute(samples.sizes, 1), "float"),
      detail,
    );
  const sprites = new Sprite(material);
  sprites.count = count;
  sprites.frustumCulled = false;
  sprites.renderOrder = options.renderOrder;
  sprites.userData.setDetailFactor = (factor: number) => {
    detail.value = Math.min(1, Math.max(0.01, factor));
  };
  return { sprites, material, spectralColor, positions, colors };
}

export interface GalaxyAtlasBillboardSamples extends GalaxyLightSamples {
  sizes: Float32Array;
  visibility: Float32Array;
  intensity: number;
}

/** Matrix-facing atlas quads, preserving the established Gaia Sky colour transfer. */
export function createGalaxyAtlasBillboards(
  layer: GalaxyAtlasBillboardSamples,
  spriteTexture: Texture,
  renderOrder: number,
) {
  const globalAlpha = 1.5;
  const visibleIndices = Array.from(layer.visibility.keys());
  const material = new MeshBasicMaterial({
    map: spriteTexture,
    transparent: true,
    opacity: 0.62,
    side: DoubleSide,
    depthTest: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  const planes = new InstancedMesh(new PlaneGeometry(1, 1), material, visibleIndices.length);
  const matrix = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  const appliedRotation = new Quaternion();
  const color = new Color();
  let detailFactor = 1;
  const writeMatrices = (rotation: Quaternion) => {
    appliedRotation.copy(rotation);
    let instance = 0;
    for (const index of visibleIndices) {
      const offset = index * 3;
      position.set(
        layer.positions[offset],
        layer.positions[offset + 1],
        layer.positions[offset + 2],
      );
      const size = layer.sizes[index] * detailFactor;
      scale.set(size, size, size);
      const visibility = layer.visibility[index];
      const rawRed = layer.colors[offset] * layer.intensity * globalAlpha * visibility;
      const rawGreen = layer.colors[offset + 1] * layer.intensity * globalAlpha * visibility;
      const rawBlue = layer.colors[offset + 2] * layer.intensity * globalAlpha * visibility;
      color.setRGB(rawRed / (rawRed + 1.2), rawGreen / (rawGreen + 1.2), rawBlue / (rawBlue + 1.2));
      matrix.compose(position, appliedRotation, scale);
      planes.setMatrixAt(instance, matrix);
      planes.setColorAt(instance, color);
      instance += 1;
    }
    planes.instanceMatrix.needsUpdate = true;
    if (planes.instanceColor) planes.instanceColor.needsUpdate = true;
  };
  writeMatrices(appliedRotation.identity());
  planes.instanceMatrix.setUsage(DynamicDrawUsage);
  planes.userData.setFacingQuaternion = (rotation: Quaternion) => {
    if (Math.abs(appliedRotation.dot(rotation)) > 0.999999) return;
    writeMatrices(rotation);
  };
  planes.userData.setDetailFactor = (factor: number) => {
    const nextFactor = Math.min(1, Math.max(0.01, factor));
    if (Math.abs(nextFactor - detailFactor) < 0.01) return;
    detailFactor = nextFactor;
    writeMatrices(appliedRotation);
  };
  planes.frustumCulled = false;
  planes.renderOrder = renderOrder;
  return planes;
}
