import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  Data3DTexture,
  LinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  NormalBlending,
  RGBAFormat,
  UnsignedByteType,
  type Side,
} from "three/webgpu";
import {
  cameraPosition,
  exp,
  float,
  Fn,
  modelWorldMatrixInverse,
  screenCoordinate,
  texture3D,
  uniform,
  vec3,
  vec4,
} from "three/tsl";
import { RaymarchingBox } from "three/addons/tsl/utils/Raymarching.js";

export interface GalaxyVolumeOptions {
  diameter: number;
  depthRatio: number;
  steps: number;
  emissionGain: number;
  dustGlow: number;
  extinction?: number;
  exposure?: "linear" | "exponential";
  jitter?: boolean;
  premultipliedAlpha?: boolean;
  depthTest?: boolean;
  side?: Side;
  textureAxes?: "xyz" | "x-z-negative-y" | "negative-y-z-x";
  /** Composite model dust in front of the distant sky, as well as its own light. */
  occludeBackground?: boolean;
}

/** Shared emission/absorption renderer for imported and generated galaxy media.
 * Imported Gaia Sky adapters retain their axes, gains and sampling unchanged.
 */
export function createGalaxyVolume(
  emissiveTexture: Data3DTexture,
  occlusiveTexture: Data3DTexture,
  options: GalaxyVolumeOptions,
) {
  if (
    ![
      options.diameter,
      options.depthRatio,
      options.emissionGain,
      options.dustGlow,
      options.extinction ?? 1000,
    ].every(Number.isFinite) ||
    options.diameter <= 0 ||
    options.depthRatio <= 0 ||
    options.emissionGain < 0 ||
    options.dustGlow < 0 ||
    (options.extinction ?? 1000) < 0 ||
    !Number.isInteger(options.steps) ||
    options.steps < 1 ||
    options.steps > 512
  )
    throw new RangeError("Invalid galaxy optical settings");
  const displayOpacity = uniform(1);
  const emissionScale = uniform(1);
  const displayTint = uniform(new Color("#ffffff"));
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthTest: options.depthTest ?? true,
    depthWrite: false,
    blending: options.occludeBackground ? NormalBlending : AdditiveBlending,
    premultipliedAlpha: options.premultipliedAlpha ?? false,
    toneMapped: false,
    ...(options.side != null ? { side: options.side } : {}),
  });
  material.outputNode = Fn(() => {
    const emitted = vec3(0).toVar();
    const transmittance = float(1).toVar();
    const alpha = float(0).toVar();
    const cameraLocal = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
    const jitterSeed = vec3(screenCoordinate.x, screenCoordinate.y, screenCoordinate.x)
      .mul(0.1031)
      .fract()
      .toVar();
    jitterSeed.addAssign(jitterSeed.dot(jitterSeed.yzx.add(33.33)));
    const jitter = options.jitter
      ? jitterSeed.x.add(jitterSeed.y).mul(jitterSeed.z).fract()
      : float(0);

    RaymarchingBox(options.steps, ({ positionRay, stepSize }) => {
      const rayDirection = positionRay.sub(cameraLocal).normalize();
      const samplePosition = positionRay.add(rayDirection.mul(stepSize).mul(jitter));
      // Gaia Sky describes the physical axes as (X, Z, -Y), but its generated
      // raw medium volume is C-ordered, so -Y is the fastest texture axis and
      // X is the slowest. The older square volume is kept on its legacy path.
      const uvw =
        options.textureAxes === "xyz"
          ? samplePosition.add(0.5)
          : options.textureAxes === "negative-y-z-x"
            ? vec3(
                float(0.5).sub(samplePosition.y),
                samplePosition.z.add(0.5),
                samplePosition.x.add(0.5),
              )
            : vec3(
                samplePosition.x.add(0.5),
                samplePosition.z.add(0.5),
                float(0.5).sub(samplePosition.y),
              );
      const emissive = texture3D(emissiveTexture).sample(uvw);
      const dust = texture3D(occlusiveTexture).sample(uvw);
      const emissionStep = emissive.rgb.mul(emissive.a).mul(stepSize).mul(transmittance);
      emitted.addAssign(emissionStep);
      alpha.addAssign(emissive.a.mul(stepSize).mul(alpha.oneMinus()));
      emitted.addAssign(dust.rgb.mul(dust.a).mul(stepSize).mul(options.dustGlow));
      transmittance.mulAssign(exp(dust.a.mul(stepSize).mul(-(options.extinction ?? 1_000))));
    });

    // Gaia Sky's volume is composited through an HDR pipeline. This isolated
    // lab renderer has no equivalent exposure pass, so apply a display gain
    // here while leaving the density/extinction relationship untouched.
    const light = emitted.mul(options.emissionGain);
    return vec4(
      (options.exposure === "exponential" ? exp(light.negate()).oneMinus() : light)
        .mul(displayOpacity)
        .mul(emissionScale)
        .mul(displayTint),
      (options.occludeBackground ? alpha.max(transmittance.oneMinus()) : alpha)
        .clamp(0, 1)
        .mul(displayOpacity),
    );
  })();

  const volume = new Mesh(new BoxGeometry(1, 1, 1), material);
  volume.scale.set(options.diameter, options.diameter, options.diameter * options.depthRatio);
  volume.userData.renderer = "galaxy-emission-absorption";
  volume.userData.setTint = (color?: Color) => {
    displayTint.value.copy(color ?? WHITE);
  };
  volume.userData.setOpacity = (opacity: number) => {
    displayOpacity.value = opacity;
  };
  volume.userData.setEmissionScale = (scale: number) => {
    emissionScale.value = scale;
  };
  return volume;
}

/** RGBA8 optical medium; colours are linear light, alpha is model density. */
export function createGalaxyVolumeTexture(
  data: Uint8Array,
  width: number,
  height: number,
  depth: number,
) {
  if (
    ![width, height, depth].every((value) => Number.isInteger(value) && value > 0) ||
    data.byteLength !== width * height * depth * 4
  )
    throw new RangeError("Galaxy medium dimensions do not match RGBA data");
  const texture = new Data3DTexture(data, width, height, depth);
  texture.format = RGBAFormat;
  texture.type = UnsignedByteType;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

const WHITE = new Color("#ffffff");
