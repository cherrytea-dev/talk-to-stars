import {
  AdditiveBlending,
  Color,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  NormalBlending,
  SphereGeometry,
  type Texture,
  type Vector3,
} from "three/webgpu";
import {
  color as colorNode,
  float,
  normalView,
  normalWorld,
  positionViewDirection,
  positionWorld,
  smoothstep,
  texture as textureNode,
  uniform,
} from "three/tsl";

export interface AtmosphereVisual {
  mesh: Mesh<SphereGeometry, MeshBasicNodeMaterial>;
  lightPosition: Vector3;
  setOpacityScale(scale: number): void;
}

export interface NightSurfaceVisual {
  mesh: Mesh<SphereGeometry, MeshBasicNodeMaterial>;
  lightPosition: Vector3;
  setTexture(texture: Texture): void;
}

export interface CloudLayerVisual {
  root: Group;
  cloudMesh: Mesh<SphereGeometry, MeshBasicNodeMaterial>;
  shadowMesh: Mesh<SphereGeometry, MeshBasicNodeMaterial>;
  lightPosition: Vector3;
  setScale(scale: number): void;
  setTexture(texture: Texture): void;
}

interface AtmosphereVisualOptions {
  color: string;
  opacity: number;
  lightPosition: Vector3;
  widthSegments?: number;
  heightSegments?: number;
}

interface NightSurfaceVisualOptions {
  texture: Texture;
  lightPosition: Vector3;
  widthSegments?: number;
  heightSegments?: number;
}

interface CloudLayerVisualOptions {
  texture: Texture;
  lightPosition: Vector3;
  scale: number;
  widthSegments?: number;
  heightSegments?: number;
}

/**
 * A view- and light-dependent approximation of single-scattering in a thin
 * atmosphere. It keeps the disc almost clear, concentrates optical depth at
 * the limb and fades the shell across the stellar terminator.
 */
export function createAtmosphereVisual({
  color,
  opacity,
  lightPosition,
  widthSegments = 64,
  heightSegments = 40,
}: AtmosphereVisualOptions): AtmosphereVisual {
  const lightPositionUniform = uniform(lightPosition);
  const tintUniform = uniform(new Color(color));
  const opacityUniform = uniform(opacity);
  const lightDirection = lightPositionUniform.sub(positionWorld).normalize();
  const solarCosine = normalWorld.dot(lightDirection);
  const dayWeight = smoothstep(-0.18, 0.3, solarCosine);
  const terminatorWeight = float(1).sub(smoothstep(0.02, 0.34, solarCosine.abs()));

  // The perspective ray becomes tangent at the apparent limb, even at wide FOV.
  const horizon = float(1).sub(normalView.dot(positionViewDirection).clamp(0, 1));
  const opticalDepth = float(0.004).add(horizon.pow(2).mul(0.18)).add(horizon.pow(8).mul(1.82));
  const stellarScattering = float(0.045).add(dayWeight.mul(1.08)).add(terminatorWeight.mul(0.86));
  const brightRim = horizon.pow(4.5).mul(dayWeight.add(terminatorWeight.mul(0.82)).clamp(0, 1));

  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  material.colorNode = tintUniform
    .mul(dayWeight.mul(0.14).add(0.9))
    .add(colorNode("#e3f7ff").mul(brightRim).mul(0.58));
  material.opacityNode = opacityUniform.mul(opticalDepth).mul(stellarScattering).clamp(0, 1);

  const mesh = new Mesh(new SphereGeometry(1, widthSegments, heightSegments), material);
  mesh.renderOrder = 5;

  return {
    mesh,
    lightPosition,
    setOpacityScale(scale) { opacityUniform.value = opacity * scale; },
  };
}

/**
 * A separate observed cloud deck sits above the terrain. The same density map
 * drives a very soft surface shadow below it and a lit white/dark cloud layer
 * above it. On the night side the clouds remain dark and partially occlude
 * city lights instead of glowing by themselves.
 */
export function createCloudLayerVisual({
  texture,
  lightPosition,
  scale,
  widthSegments = 96,
  heightSegments = 64,
}: CloudLayerVisualOptions): CloudLayerVisual {
  const lightPositionUniform = uniform(lightPosition);
  const cloudTextureNode = textureNode(texture);
  const lightDirection = lightPositionUniform.sub(positionWorld).normalize();
  const solarCosine = normalWorld.dot(lightDirection);
  const dayWeight = smoothstep(-0.18, 0.3, solarCosine);
  const cloudDensity = smoothstep(0.025, 0.72, cloudTextureNode.r).pow(0.82);

  const shadowMaterial = new MeshBasicNodeMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: NormalBlending,
    toneMapped: false,
  });
  shadowMaterial.colorNode = colorNode("#02070d");
  shadowMaterial.opacityNode = cloudDensity.mul(dayWeight).mul(0.16);

  const cloudMaterial = new MeshBasicNodeMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: NormalBlending,
    toneMapped: false,
  });
  const nightCloudColor = colorNode("#101b28");
  const dayCloudColor = colorNode("#f7fbff");
  cloudMaterial.colorNode = nightCloudColor
    .mul(float(1).sub(dayWeight))
    .add(dayCloudColor.mul(dayWeight));
  cloudMaterial.opacityNode = cloudDensity.mul(float(0.34).add(dayWeight.mul(0.6))).clamp(0, 1);

  const shadowMesh = new Mesh(new SphereGeometry(1, widthSegments, heightSegments), shadowMaterial);
  shadowMesh.renderOrder = 3;
  const cloudMesh = new Mesh(new SphereGeometry(1, widthSegments, heightSegments), cloudMaterial);
  cloudMesh.renderOrder = 4;

  const root = new Group();
  root.add(shadowMesh, cloudMesh);

  const setScale = (nextScale: number) => {
    const resolvedScale = Math.max(1.0001, nextScale);
    cloudMesh.scale.setScalar(resolvedScale);
    shadowMesh.scale.setScalar(1 + (resolvedScale - 1) * 0.32);
  };
  setScale(scale);

  return {
    root,
    cloudMesh,
    shadowMesh,
    lightPosition,
    setScale,
    setTexture(nextTexture) {
      cloudTextureNode.value = nextTexture;
    },
  };
}

/**
 * A slightly raised overlay blends an observed night map over the physically
 * shaded daytime surface. The broad transition avoids a hard terminator seam.
 */
export function createNightSurfaceVisual({
  texture,
  lightPosition,
  widthSegments = 96,
  heightSegments = 64,
}: NightSurfaceVisualOptions): NightSurfaceVisual {
  const lightPositionUniform = uniform(lightPosition);
  const surfaceTextureNode = textureNode(texture);
  const lightDirection = lightPositionUniform.sub(positionWorld).normalize();
  const solarCosine = normalWorld.dot(lightDirection);
  const nightWeight = float(1).sub(smoothstep(-0.18, 0.16, solarCosine));

  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: NormalBlending,
    toneMapped: false,
  });
  material.colorNode = surfaceTextureNode.rgb.mul(1.08);
  material.opacityNode = nightWeight;

  const mesh = new Mesh(new SphereGeometry(1, widthSegments, heightSegments), material);
  mesh.scale.setScalar(1.0008);
  mesh.renderOrder = 2;

  return {
    mesh,
    lightPosition,
    setTexture(nextTexture) {
      surfaceTextureNode.value = nextTexture;
    },
  };
}
