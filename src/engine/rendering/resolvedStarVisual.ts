import { createPhotospherePalette } from "./stellarSurfaceStudy";
import { createStellarFlameCorona } from "./stellarLabCorona";
import { applyLocalObjectPrecision } from "./localObjectPrecision";
import type { StellarSurfaceDetail } from "../../features/stellar/stellarVisualPolicy";
import {
  type Node,
  type Object3D,
  AdditiveBlending,
  CanvasTexture,
  Color,
  ConeGeometry,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  Quaternion,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Texture,
  Vector3,
} from "three/webgpu";
import {
  atan,
  color,
  float,
  mix,
  mx_noise_float,
  normalLocal,
  normalView,
  normalWorld,
  smoothstep,
  positionGeometry,
  texture,
  time,
  uniform,
  vec2,
  vec3,
} from "three/tsl";

import {
  DEFAULT_RESOLVED_STAR_EFFECTS,
  getSpiculeHeightFactor,
  getResolvedStarShaderProfile,
  normalizeResolvedStarEffects,
  shouldResolvedStarUseTransparentPass,
  type ResolvedStarEffectSettings,
} from "../../features/stellar/stellarVisualPolicy";
import { isStellarPointInFront } from "../../features/stellar/stellarLod";
import type { CelestialSemiAxes } from "../../features/celestial/celestialFigure";
import type { StellarGravityDarkeningProfile } from "../../features/stellar/stellarFigureCatalog";
import { XRAY_BEAM_HALF_ANGLE } from "./xrayBeamVisual";

export interface ResolvedStarVisualOptions {
  surfaceRadiusFactor?: (x: number, y: number, z: number) => number;
  surface: Texture | StellarSurfaceDetail;
  tint: Color | string;
  radius: number;
  seed: string;
  temperatureKelvin?: number;
  segments?: number;
  effects?: Partial<ResolvedStarEffectSettings>;
  appearance?: Partial<ResolvedStarAppearanceSettings>;
  axisRatios?: CelestialSemiAxes;
  gravityDarkening?: StellarGravityDarkeningProfile;
  irradiated?: boolean;
}

export interface ResolvedStarAppearanceSettings {
  emissionScale: number;
  highlightWhiteningScale: number;
  centerIntensityScale: number;
  limbWhiteMix: number;
  spiculeWhiteMix: number;
  coronaWhiteMix: number;
  distantGlowWhiteMix: number;
}

export const DEFAULT_RESOLVED_STAR_APPEARANCE: Readonly<ResolvedStarAppearanceSettings> = {
  emissionScale: 1,
  highlightWhiteningScale: 1,
  centerIntensityScale: 1,
  limbWhiteMix: 0.52,
  spiculeWhiteMix: 0.42,
  coronaWhiteMix: 0.38,
  distantGlowWhiteMix: 0.7,
};

export function normalizeResolvedStarAppearance(
  settings: Partial<ResolvedStarAppearanceSettings> = {},
): ResolvedStarAppearanceSettings {
  return {
    emissionScale: clampValue(
      settings.emissionScale ?? DEFAULT_RESOLVED_STAR_APPEARANCE.emissionScale,
      0.5,
      2,
    ),
    highlightWhiteningScale: clampValue(
      settings.highlightWhiteningScale ?? DEFAULT_RESOLVED_STAR_APPEARANCE.highlightWhiteningScale,
      0,
      2,
    ),
    centerIntensityScale: clampValue(
      settings.centerIntensityScale ?? DEFAULT_RESOLVED_STAR_APPEARANCE.centerIntensityScale,
      0,
      2,
    ),
    limbWhiteMix: clampValue(
      settings.limbWhiteMix ?? DEFAULT_RESOLVED_STAR_APPEARANCE.limbWhiteMix,
      0,
      1,
    ),
    spiculeWhiteMix: clampValue(
      settings.spiculeWhiteMix ?? DEFAULT_RESOLVED_STAR_APPEARANCE.spiculeWhiteMix,
      0,
      1,
    ),
    coronaWhiteMix: clampValue(
      settings.coronaWhiteMix ?? DEFAULT_RESOLVED_STAR_APPEARANCE.coronaWhiteMix,
      0,
      1,
    ),
    distantGlowWhiteMix: clampValue(
      settings.distantGlowWhiteMix ?? DEFAULT_RESOLVED_STAR_APPEARANCE.distantGlowWhiteMix,
      0,
      1,
    ),
  };
}

/**
 * One parameterised resolved-star renderer shared by the atlas and Visual Lab.
 * Distant catalogue stars deliberately stay in the cheaper point renderer.
 */
export interface ResolvedStarVisual {
  photosphere: Mesh<SphereGeometry, MeshBasicNodeMaterial>;
  photosphereMaterials: {
    fade: MeshBasicNodeMaterial;
    opaque: MeshBasicNodeMaterial;
  };
  samplePhotosphere?: (
    radial: Node<"vec3">,
    normal: Node<"vec3">,
    facing: Node<"float">,
  ) => Node<"vec3">;
  corona: Sprite;
  spicules: InstancedMesh<ConeGeometry, MeshBasicNodeMaterial>;
  distantGlow: Sprite;
  setIncidentLight?(
    toSource: Vector3,
    intensity: number,
    distanceInRadii: number,
    beamDirection: Vector3,
    spotGain: number,
    visiblePulse: number,
  ): void;
  setTint(tint: Color | string, solarPalette?: boolean): void;
  setSurface(surface: Texture): void;
  setOpacity(opacity: number): void;
  setEffects(effects: Partial<ResolvedStarEffectSettings>): void;
  setDistantGlow(
    opacity: number,
    worldSize: number,
    cameraDepth?: number,
    nearPlane?: number,
  ): void;
  disposeDetachedPhotosphereMaterial(): void;
}

/** Keep the pole fixed in the sky while the surface turns about its local Y axis. */
export function bindStellarFigureMotion(surface: Object3D, axis: Object3D, periodHours?: number) {
  const poleOrientation = surface.quaternion.clone();
  surface.add(axis);
  return (elapsedHours: number, axesVisible: boolean) => {
    axis.visible = axesVisible;
    if (periodHours === undefined) return;
    const phase = ((elapsedHours % periodHours) / periodHours) * 2 * Math.PI;
    surface.quaternion.copy(poleOrientation);
    surface.rotateY(phase);
  };
}

export function createResolvedStarVisual(options: ResolvedStarVisualOptions): ResolvedStarVisual {
  const profile = getResolvedStarShaderProfile(options.temperatureKelvin);
  const appearance = normalizeResolvedStarAppearance(options.appearance);
  let effects = normalizeResolvedStarEffects(options.effects ?? DEFAULT_RESOLVED_STAR_EFFECTS);
  let visualOpacity = 1;
  const tint = new Color(options.tint);
  const tintUniform = uniform(tint.clone());
  const seed = stringSeed(options.seed);
  const axisRatios = normalizeStellarAxisRatios(options.axisRatios);
  const gravityDarkening = normalizeStellarGravityDarkening(options.gravityDarkening);
  const boundingRadiusScale = Math.max(
    axisRatios.equatorialMajor,
    axisRatios.polar,
    axisRatios.equatorialMinor,
  );

  const surfaceNode = typeof options.surface === "string" ? undefined : texture(options.surface);
  const solar = options.seed === "sun";
  const palette = surfaceNode ? undefined : createPhotospherePalette(solar ? undefined : tint);
  const geometry = new SphereGeometry(1, options.segments ?? 64, Math.round((options.segments ?? 64) * 0.625));
  if (options.surfaceRadiusFactor) {
    const vertices = geometry.getAttribute("position");
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i),
        y = vertices.getY(i),
        z = vertices.getZ(i);
      const k = options.surfaceRadiusFactor(x, y, z);
      vertices.setXYZ(i, x * k, y * k, z * k);
    }
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }
  const limb = palette
    ? createStellarFlameCorona(solar ? undefined : tint, options.surfaceRadiusFactor ? geometry : undefined)
    : undefined;
  function sampleConvection(radial: Node<"vec3">) {
    const latitude = mix(
      gravityDarkening.equatorIntensity,
      1,
      radial.y.abs().pow(gravityDarkening.latitudeExponent),
    );
    return palette!.sample(radial).mul(latitude).mul(appearance.emissionScale);
  }
  function radiance(
    surfaceSample: Node<"float">,
    direction: Node<"vec3">,
    centreFacing: Node<"float">,
  ) {
    const animation = time.mul(profile.animationSpeed);
    const phase = vec3(animation.add(seed * 0.017), seed * 0.031, seed * 0.047);
    const broadNoise = mx_noise_float(direction.mul(5.2).add(phase)).mul(0.5).add(0.5);
    const cellularNoise = mx_noise_float(
      direction.mul(17.5).add(phase.mul(vec3(0.37, -0.21, 0.29))),
    )
      .mul(0.5)
      .add(0.5);
    const fineNoise = mx_noise_float(direction.mul(58).add(phase.mul(vec3(-0.13, 0.17, 0.11))))
      .mul(0.5)
      .add(0.5);

    const detail = surfaceSample
      .mul(0.72)
      .add(broadNoise.mul(0.14))
      .add(cellularNoise.mul(0.1))
      .add(fineNoise.mul(0.04))
      .clamp(0.08, 1)
      .pow(profile.surfaceContrast);
    const shadowColor = tintUniform.mul(profile.shadowBrightness);
    const highlightColor = mix(
      tintUniform,
      color("#fffdf4"),
      Math.min(1, profile.highlightWhitening * appearance.highlightWhiteningScale),
    );
    const poleWeight = direction.y.abs().pow(gravityDarkening.latitudeExponent);
    const latitudeIntensity = float(gravityDarkening.equatorIntensity).add(
      poleWeight.mul(1 - gravityDarkening.equatorIntensity),
    );
    const surfaceColor = mix(shadowColor, highlightColor, detail)
      .mul(profile.emissionStrength * appearance.emissionScale)
      .mul(latitudeIntensity);

    const limbDarkening = float(profile.limbDarkeningFloor).add(
      centreFacing.mul(1 - profile.limbDarkeningFloor),
    );
    const centreGlow = centreFacing
      .pow(profile.centerFalloff)
      .mul(profile.centerIntensity * appearance.centerIntensityScale);
    const limbGlow = float(1)
      .sub(centreFacing)
      .pow(profile.limbFresnelPower)
      .mul(profile.limbIntensity);
    return surfaceColor
      .mul(limbDarkening)
      .add(highlightColor.mul(centreGlow))
      .add(mix(tintUniform, color("#ffffff"), appearance.limbWhiteMix).mul(limbGlow));
  }

  const finalColor = surfaceNode
    ? radiance(surfaceNode.r, normalLocal.normalize(), normalView.z.clamp(0, 1))
    : sampleConvection(positionGeometry.normalize());
  const heating = options.irradiated
    ? {
        source: uniform(new Vector3(2, 0, 0)),
        incident: uniform(0),
        axis: uniform(new Vector3()),
        gain: uniform(0),
      }
    : undefined;
  let photosphereColor = finalColor;
  if (heating) {
    const ray = normalWorld.sub(heating.source).normalize();
    const facing = normalWorld.dot(ray.negate()).max(0);
    const footprint = smoothstep(
      Math.cos(XRAY_BEAM_HALF_ANGLE),
      Math.cos(XRAY_BEAM_HALF_ANGLE * 0.35),
      ray.dot(heating.axis).abs(),
    );
    const excess = finalColor
      .mul(heating.incident)
      .add(vec3(1, 0.72, 0.38).mul(footprint).mul(heating.gain));
    photosphereColor = finalColor.add(excess.mul(facing));
  }

  const fadeMaterial = new MeshBasicNodeMaterial({
    transparent: true,
    opacity: 1,
    depthTest: true,
    depthWrite: true,
    toneMapped: false,
  });
  fadeMaterial.colorNode = photosphereColor;
  const opaqueMaterial = new MeshBasicNodeMaterial({
    transparent: false,
    opacity: 1,
    depthTest: true,
    depthWrite: true,
    toneMapped: false,
  });
  opaqueMaterial.colorNode = photosphereColor;

  const photosphere = new Mesh(
    geometry,
    fadeMaterial,
  );
  if (limb) {
    photosphere.add(limb.mesh);
    applyLocalObjectPrecision(fadeMaterial);
    applyLocalObjectPrecision(opaqueMaterial);
  }
  photosphere.scale.set(
    options.radius * axisRatios.equatorialMajor,
    options.radius * axisRatios.polar,
    options.radius * axisRatios.equatorialMinor,
  );
  photosphere.renderOrder = 2;

  const spiculeGeometry = new ConeGeometry(1, 1, 5, 1, false);
  // A translated cone starts at the stellar surface and points away from it.
  spiculeGeometry.translate(0, 0.5, 0);
  const spiculeTintUniform = uniform(
    tint.clone().lerp(new Color("#ffffff"), appearance.spiculeWhiteMix),
  );
  const spiculeBaseOpacityUniform = uniform(effects.spiculeOpacity);
  const spiculeTipOpacityUniform = uniform(effects.spiculeTipOpacity);
  const spiculeMaterial = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false,
  });
  spiculeMaterial.colorNode = spiculeTintUniform;
  spiculeMaterial.opacityNode = mix(
    spiculeBaseOpacityUniform,
    spiculeTipOpacityUniform,
    // `positionLocal` already contains the InstancedMesh transform, so its Y
    // component produces a north-to-south gradient across the whole star.
    // The source cone is translated to Y=0..1; `positionGeometry` therefore
    // keeps the opacity gradient local to every individual cone.
    positionGeometry.y.clamp(0, 1),
  );
  const spicules = new InstancedMesh(spiculeGeometry, spiculeMaterial, limb ? 0 : 1_600);
  spicules.frustumCulled = false;
  spicules.renderOrder = 3;
  photosphere.add(spicules);
  spicules.visible = !limb;
  const spiculeSamples = createSpiculeSamples(options.seed, spicules.count);
  if (options.surfaceRadiusFactor) {
    for (const sample of spiculeSamples) {
      const { x, y, z } = sample.direction;
      sample.radius = options.surfaceRadiusFactor(x, y, z);
    }
  }
  updateSpicules(spicules, spiculeSamples, effects);

  const coronaTexture = limb
    ? null
    : createCoronaTexture(tint, effects.coronaScale, appearance.coronaWhiteMix);
  const corona = new Sprite(
    new SpriteMaterial({
      map: coronaTexture,
      visible: !limb,
      color: "#ffffff",
      transparent: true,
      opacity: effects.coronaOpacity,
      depthWrite: false,
      depthTest: true,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
  corona.scale.setScalar(options.radius * boundingRadiusScale * effects.coronaScale);
  corona.renderOrder = 1;

  const distantGlow = createStellarSystemGlowSprite(tint, appearance.distantGlowWhiteMix);
  distantGlow.visible = false;

  return {
    photosphere,
    photosphereMaterials: { fade: fadeMaterial, opaque: opaqueMaterial },
    samplePhotosphere(radial, normal, facing) {
      if (!surfaceNode) return sampleConvection(radial);
      const uv = vec2(
        atan(radial.z, radial.x.negate())
          .div(2 * Math.PI)
          .fract(),
        radial.y.clamp(-1, 1).asin().div(Math.PI).add(0.5),
      );
      return radiance(surfaceNode.sample(uv).level(float(0)).r, normal, facing.clamp(0, 1));
    },
    corona,
    spicules,
    distantGlow,
    setIncidentLight: heating
      ? (direction, intensity, distanceInRadii, beamDirection, spotGain, visiblePulse) => {
          heating.source.value.copy(direction).multiplyScalar(distanceInRadii);
          heating.incident.value = intensity;
          heating.axis.value.copy(beamDirection);
          heating.gain.value = spotGain;
          if (limb) limb.pulse.value = 1 + 2 * visiblePulse;
          corona.scale.setScalar(
            options.radius * boundingRadiusScale * effects.coronaScale * (1 + 0.65 * visiblePulse),
          );
          corona.material.color.setScalar(1 + 2 * visiblePulse);
        }
      : undefined,
    setTint(nextTint, solarPalette = solar) {
      tintUniform.value.set(nextTint);
      const next = new Color(nextTint);
      spiculeTintUniform.value.copy(next).lerp(new Color("#ffffff"), appearance.spiculeWhiteMix);
      palette?.setTint(solarPalette ? undefined : next);
      limb?.setTint(solarPalette ? undefined : next);
      if (!limb) {
        corona.material.map?.dispose();
        corona.material.map = createCoronaTexture(
          next,
          effects.coronaScale,
          appearance.coronaWhiteMix,
        );
        corona.material.needsUpdate = true;
      }
      distantGlow.material.map?.dispose();
      distantGlow.material.map = createStellarSystemGlowTexture(
        next,
        appearance.distantGlowWhiteMix,
      );
      distantGlow.material.needsUpdate = true;
    },
    setSurface(surface) {
      if (surfaceNode) surfaceNode.value = surface;
    },
    setOpacity(opacity) {
      const value = Math.min(1, Math.max(0, opacity));
      visualOpacity = value;
      // Once a disk is substantially resolved, render it in the opaque pass so
      // planets can occlude a star that is physically behind them. The lower
      // opacity range remains transparent for the point-to-disk LOD crossfade.
      const transparent = shouldResolvedStarUseTransparentPass(value);
      photosphere.material = transparent ? fadeMaterial : opaqueMaterial;
      fadeMaterial.opacity = value;
      if (limb) limb.mesh.material.opacity = value;
      corona.material.opacity = value * effects.coronaOpacity;
      spiculeBaseOpacityUniform.value = value * effects.spiculeOpacity;
      spiculeTipOpacityUniform.value = value * effects.spiculeTipOpacity;
    },
    setEffects(nextEffects) {
      effects = normalizeResolvedStarEffects({ ...effects, ...nextEffects });
      updateSpicules(spicules, spiculeSamples, effects);
      spiculeBaseOpacityUniform.value = visualOpacity * effects.spiculeOpacity;
      spiculeTipOpacityUniform.value = visualOpacity * effects.spiculeTipOpacity;
      corona.scale.setScalar(options.radius * boundingRadiusScale * effects.coronaScale);
      corona.material.opacity = visualOpacity * effects.coronaOpacity;
    },
    setDistantGlow(opacity, worldSize, cameraDepth, nearPlane) {
      setStellarSystemGlow(
        distantGlow,
        opacity * effects.systemGlowOpacity,
        worldSize,
        cameraDepth,
        nearPlane,
      );
    },
    disposeDetachedPhotosphereMaterial() {
      (photosphere.material === fadeMaterial ? opaqueMaterial : fadeMaterial).dispose();
    },
  };
}

export function normalizeStellarAxisRatios(axes: CelestialSemiAxes | undefined): CelestialSemiAxes {
  const normalized = axes ?? { equatorialMajor: 1, polar: 1, equatorialMinor: 1 };
  for (const value of [normalized.equatorialMajor, normalized.polar, normalized.equatorialMinor]) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error("Resolved-star axis ratios must be positive finite numbers.");
    }
  }
  return normalized;
}

export function normalizeStellarGravityDarkening(
  profile: StellarGravityDarkeningProfile | undefined,
) {
  return {
    equatorIntensity: clampValue(profile?.equatorIntensity ?? 1, 0.2, 1),
    latitudeExponent: clampValue(profile?.latitudeExponent ?? 1, 0.25, 6),
  };
}

function createCoronaTexture(tint: Color, coronaScale: number, whiteMix: number) {
  const size = 512;
  const centre = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const textureValue = new CanvasTexture(canvas);
  textureValue.colorSpace = SRGBColorSpace;
  if (!context) return textureValue;

  const glowColor = tint.clone().lerp(new Color("#ffffff"), whiteMix);
  const rgb = `${Math.round(glowColor.r * 255)},${Math.round(glowColor.g * 255)},${Math.round(glowColor.b * 255)}`;
  const diskRadius = centre / (coronaScale * 0.5);

  const halo = context.createRadialGradient(
    centre,
    centre,
    diskRadius * 0.78,
    centre,
    centre,
    centre,
  );
  halo.addColorStop(0, `rgba(${rgb},0.18)`);
  halo.addColorStop(0.44, `rgba(${rgb},0.11)`);
  halo.addColorStop(0.72, `rgba(${rgb},0.035)`);
  halo.addColorStop(1, `rgba(${rgb},0)`);
  context.fillStyle = halo;
  context.fillRect(0, 0, size, size);

  textureValue.needsUpdate = true;
  return textureValue;
}

interface SpiculeSample {
  direction: Vector3;
  radius: number;
  heightRandom: number;
  widthFactor: number;
}

function createSpiculeSamples(seedValue: string, count: number): SpiculeSample[] {
  const random = seededRandom(`${seedValue}:3d-spicules`);
  return Array.from({ length: count }, () => {
    const z = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const radial = Math.sqrt(Math.max(0, 1 - z * z));
    return {
      direction: new Vector3(radial * Math.cos(angle), z, radial * Math.sin(angle)),
      radius: 1,
      heightRandom: random(),
      widthFactor: 0.72 + random() * 0.56,
    };
  });
}

function updateSpicules(
  spicules: InstancedMesh<ConeGeometry, MeshBasicNodeMaterial>,
  samples: readonly SpiculeSample[],
  effects: ResolvedStarEffectSettings,
) {
  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const scale = new Vector3();
  const up = new Vector3(0, 1, 0);
  spicules.count = Math.min(samples.length, effects.spiculeCount);
  for (let index = 0; index < spicules.count; index += 1) {
    const sample = samples[index];
    const heightFactor = getSpiculeHeightFactor(
      sample.heightRandom,
      effects.spiculeHeightUniformity,
    );
    rotation.setFromUnitVectors(up, sample.direction);
    scale.set(
      effects.spiculeBaseRadius * sample.widthFactor,
      effects.spiculeLength * heightFactor,
      effects.spiculeBaseRadius * sample.widthFactor,
    );
    matrix.compose(sample.direction.clone().multiplyScalar(1.002 * sample.radius), rotation, scale);
    spicules.setMatrixAt(index, matrix);
  }
  spicules.instanceMatrix.needsUpdate = true;
}

export function createStellarSystemGlowSprite(
  tint: Color | string,
  whiteMix = DEFAULT_RESOLVED_STAR_APPEARANCE.distantGlowWhiteMix,
) {
  const sprite = new Sprite(
    new SpriteMaterial({
      map: createStellarSystemGlowTexture(new Color(tint), whiteMix),
      color: "#ffffff",
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: true,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
  sprite.renderOrder = 4;
  sprite.visible = false;
  return sprite;
}

export function setStellarSystemGlow(
  sprite: Sprite,
  opacity: number,
  worldSize: number,
  cameraDepth = Number.POSITIVE_INFINITY,
  nearPlane = 0,
) {
  const value = Math.min(1, Math.max(0, opacity));
  sprite.material.opacity = value;
  sprite.scale.setScalar(Math.max(0, worldSize));
  sprite.visible = value > 0.002 && worldSize > 0 && isStellarPointInFront(cameraDepth, nearPlane);
}

function createStellarSystemGlowTexture(tint: Color, whiteMix: number) {
  const size = 512;
  const centre = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const textureValue = new CanvasTexture(canvas);
  textureValue.colorSpace = SRGBColorSpace;
  if (!context) return textureValue;

  const glow = tint.clone().lerp(new Color("#ffffff"), whiteMix);
  const rgb = `${Math.round(glow.r * 255)},${Math.round(glow.g * 255)},${Math.round(glow.b * 255)}`;
  const halo = context.createRadialGradient(centre, centre, 0, centre, centre, centre);
  halo.addColorStop(0, `rgba(${rgb},1)`);
  halo.addColorStop(0.035, `rgba(${rgb},0.95)`);
  halo.addColorStop(0.15, `rgba(${rgb},0.5)`);
  halo.addColorStop(0.46, `rgba(${rgb},0.12)`);
  halo.addColorStop(1, `rgba(${rgb},0)`);
  context.fillStyle = halo;
  context.fillRect(0, 0, size, size);

  const drawSpike = (horizontal: boolean) => {
    const gradient = horizontal
      ? context.createLinearGradient(0, centre, size, centre)
      : context.createLinearGradient(centre, 0, centre, size);
    gradient.addColorStop(0, `rgba(${rgb},0)`);
    gradient.addColorStop(0.43, `rgba(${rgb},0.02)`);
    gradient.addColorStop(0.495, `rgba(${rgb},0.46)`);
    gradient.addColorStop(0.505, `rgba(${rgb},0.46)`);
    gradient.addColorStop(0.57, `rgba(${rgb},0.02)`);
    gradient.addColorStop(1, `rgba(${rgb},0)`);
    context.fillStyle = gradient;
    if (horizontal) context.fillRect(0, centre - 4, size, 8);
    else context.fillRect(centre - 4, 0, 8, size);
  };
  drawSpike(true);
  drawSpike(false);
  textureValue.needsUpdate = true;
  return textureValue;
}

function stringSeed(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 0xffffffff;
}

function seededRandom(seedValue: string) {
  let state = Math.floor(stringSeed(seedValue) * 0xffffffff) || 0x6d2b79f5;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function clampValue(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}
