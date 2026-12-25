import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  DynamicDrawUsage,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  SpriteNodeMaterial,
  type Vector3,
  type BufferGeometry,
  type DataTexture,
  type Node,
  type ShaderMaterial,
} from "three/webgpu";
import {
  asin,
  atan,
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  dot,
  float,
  Fn,
  ivec2,
  mat3,
  mix,
  modelViewMatrix,
  modelWorldMatrix,
  normalGeometry,
  positionGeometry,
  positionWorld,
  screenCoordinate,
  screenSize,
  select,
  smoothstep,
  texture,
  textureLoad,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";

type ImpactNode = Node<"vec3">;

export interface AtlasImpactLighting {
  sunDirection: Vector3;
  shadows: boolean;
  venusTurn: number;
  debrisVisibility: number;
  planetBlend: number;
  remnantBlend: number;
  solverOpacity: number;
  crustGrowth: number;
  coreLock: number;
  densityBlend: number;
  venusDrift: Vector3;
  mercuryDrift: Vector3;
}

export interface AtlasImpactDensityPose {
  timeOffset: number;
  venusSample: Vector3;
  mercurySample: Vector3;
  venusCorrection: Vector3;
  mercuryCorrection: Vector3;
}

function solarIllumination(
  normal: ImpactNode,
  lighting: AtlasImpactLighting,
  occlusion: Node<"float"> = float(1),
) {
  const daylight = dot(normal.normalize(), uniform(lighting.sunDirection)).max(0).mul(occlusion);
  const shadows = uniform(Number(lighting.shadows)).onRenderUpdate(() => Number(lighting.shadows));
  return mix(1, daylight, shadows);
}

function sphericalUv(direction: ImpactNode) {
  const d = direction.normalize();
  return vec2(
    atan(d.z, d.x)
      .div(2 * Math.PI)
      .add(0.5),
    asin(d.y.clamp(-1, 1)).div(Math.PI).add(0.5),
  );
}

function turnSurface(direction: ImpactNode, turn: Node<"float">) {
  const c = turn.cos();
  const s = turn.sin();
  return vec3(
    c.mul(direction.x).sub(s.mul(direction.z)),
    direction.y,
    s.mul(direction.x).add(c.mul(direction.z)),
  );
}

function venusTurn(lighting: AtlasImpactLighting) {
  return uniform(lighting.venusTurn).onRenderUpdate(() => lighting.venusTurn);
}

function numeric(source: ShaderMaterial, name: string) {
  return uniform(Number(source.uniforms[name].value)).onRenderUpdate(
    () => source.uniforms[name].value,
  );
}

// Same value noise and octave transforms as the original three-layer Visual Lab shader.
const terrainHash = Fn(([point]: [ImpactNode]) => {
  const p = point
    .mul(0.3183099)
    .add(vec3(0.13, 0.37, 0.71))
    .fract()
    .mul(17)
    .toVar();
  return p.x.mul(p.y).mul(p.z).mul(p.x.add(p.y).add(p.z)).fract();
}).setLayout({ name: "impact_terrain_hash", type: "float", inputs: [{ name: "p", type: "vec3" }] });

const terrainNoise = Fn(([point]: [ImpactNode]) => {
  const cell = point.floor().toVar();
  const f = point.fract().toVar();
  const w = f
    .mul(f)
    .mul(float(3).sub(f.mul(2)))
    .toVar();
  const hash = (x: number, y: number, z: number) => terrainHash(cell.add(vec3(x, y, z)));
  return mix(
    mix(mix(hash(0, 0, 0), hash(1, 0, 0), w.x), mix(hash(0, 1, 0), hash(1, 1, 0), w.x), w.y),
    mix(mix(hash(0, 0, 1), hash(1, 0, 1), w.x), mix(hash(0, 1, 1), hash(1, 1, 1), w.x), w.y),
    w.z,
  );
}).setLayout({
  name: "impact_terrain_noise",
  type: "float",
  inputs: [{ name: "p", type: "vec3" }],
});

const terrain = Fn(([point]: [ImpactNode]) => {
  const turn = mat3(0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64);
  const octave2 = turn.mul(point).mul(2.03).add(9).toVar();
  const octave3 = turn.mul(octave2).mul(2.01).add(5).toVar();
  return terrainNoise(point)
    .mul(0.54)
    .add(terrainNoise(octave2).mul(0.27))
    .add(terrainNoise(octave3).mul(0.13))
    .add(terrainNoise(turn.mul(octave3).mul(2.02)).mul(0.06));
}).setLayout({ name: "impact_terrain", type: "float", inputs: [{ name: "p", type: "vec3" }] });

function encounterViewDirection() {
  const eye = cameraPosition.sub(positionWorld).normalize();
  return vec3(eye.x, eye.z.negate(), eye.y);
}

function surfaceDither() {
  return dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))
    .fract()
    .mul(52.9829189)
    .fract();
}

function moltenGlow(heat: Node<"float">, grain: Node<"float">, patch: Node<"float">) {
  const fire = mix(
    vec3(0.73, 0.035, 0.005),
    vec3(1.48, 0.46, 0.087),
    smoothstep(0.54, 0.96, heat),
  );
  return fire
    .mul(smoothstep(0.21, 0.84, heat))
    .mul(grain.mul(0.68).add(0.47))
    .mul(patch.mul(0.44).add(0.72));
}

function filmic(radiance: ImpactNode) {
  return radiance.div(radiance.add(0.77));
}

export function atlasImpactDensityMaterial(
  source: ShaderMaterial,
  lighting: AtlasImpactLighting,
  pose: AtlasImpactDensityPose,
  particleMotion: DataTexture,
  previous = false,
) {
  const material = new MeshBasicNodeMaterial({ toneMapped: false, transparent: true });
  const opacity = uniform(1).onRenderUpdate(() => lighting.solverOpacity);
  const remnantBlend = uniform(0).onRenderUpdate(() => lighting.remnantBlend);
  material.opacityNode = opacity;
  material.alphaTestNode = float(0.001);
  const pixel = surfaceDither();
  const densityBlend = uniform(1).onRenderUpdate(() => lighting.densityBlend);
  const densityVisible = previous ? pixel.greaterThanEqual(densityBlend) : pixel.lessThan(densityBlend);
  material.maskNode = pixel.greaterThanEqual(remnantBlend).and(densityVisible);
  // The atlas uses node materials on both WebGPU and its WebGL backend.
  const coat = numeric(source, "approachCoat");
  const venus = uniform(source.uniforms.approachVenus.value, "vec4");
  const mercury = uniform(source.uniforms.approachMercury.value, "vec4");
  const venusSample = uniform(pose.venusSample);
  const mercurySample = uniform(pose.mercurySample);
  const fromSampledVenus = positionGeometry.sub(venusSample).div(venus.w);
  const fromSampledMercury = positionGeometry.sub(mercurySample).div(mercury.w);
  const venusDistance = dot(fromSampledVenus, fromSampledVenus);
  const mercuryDistance = dot(fromSampledMercury, fromSampledMercury);
  const sampledMercury = mercuryDistance.lessThan(venusDistance);
  const attached = smoothstep(1.44, 4, venusDistance.min(mercuryDistance)).oneMinus();
  const coreLock = uniform(0).onRenderUpdate(() => lighting.coreLock);
  const correction = select(sampledMercury, uniform(pose.mercuryCorrection), uniform(pose.venusCorrection));
  const binding = attribute("surfaceMotionBinding", "vec3");
  const particlePosition = (id: Node<"float">) => textureLoad(particleMotion, ivec2(
    id.mod(particleMotion.image.width).toInt(),
    id.div(particleMotion.image.width).floor().toInt(),
  )).rgb;
  const motion = mix(particlePosition(binding.x), particlePosition(binding.y), binding.z)
    .sub(attribute("surfaceMotionOrigin", "vec3"));
  // Follow the live SPH coordinates of detached material while the worker
  // rebuilds its contour. Close to a remnant, retain the core-locked deformation.
  const localMotion = attribute("surfaceVelocity", "vec3")
    .mul(uniform(0).onRenderUpdate(() => pose.timeOffset))
    .add(correction.mul(attached).mul(coreLock));
  const advected = positionGeometry.add(mix(localMotion, motion, attached.oneMinus().mul(coreLock)));
  const relativeVenus = advected.sub(venus.xyz).div(venus.w);
  const relativeMercury = advected.sub(mercury.xyz).div(mercury.w);
  const isMercury = dot(relativeMercury, relativeMercury).lessThan(
    dot(relativeVenus, relativeVenus),
  );
  const body = select(isMercury, mercury, venus);
  const radial = advected.sub(body.xyz).normalize();
  const surface = mix(advected, body.xyz.add(radial.mul(body.w.add(opacity.oneMinus().mul(0.012)))), coat);
  material.positionNode = surface.add(
    select(isMercury, uniform(lighting.mercuryDrift), uniform(lighting.venusDrift)).mul(attached),
  );

  const state = attribute("surfaceState", "vec3");
  const skin = attribute("crustSkin", "vec4");
  const venusMap = texture(source.uniforms.venusCrustMap.value);
  const mercuryMap = texture(source.uniforms.mercuryCrustMap.value);
  const venusReady = numeric(source, "venusCrustReady");
  const mercuryReady = numeric(source, "mercuryCrustReady");
  const intactUV = sphericalUv(varying(radial));
  const spin = venusTurn(lighting);
  const intactVenusUV = sphericalUv(turnSurface(varying(radial), spin));
  const intact = select(
    varying(isMercury.toFloat()).greaterThan(0.5),
    mix(vec3(0.19), mercuryMap.sample(intactUV).rgb, mercuryReady),
    mix(vec3(0.37, 0.28, 0.17), venusMap.sample(intactVenusUV).rgb, venusReady),
  );
  const skinDirection = skin.xyz.add(vec3(1e-5));
  const skinUV = sphericalUv(skinDirection);
  const venusSkinUV = sphericalUv(turnSurface(skinDirection, spin));
  const sampledCore = select(sampledMercury, mercurySample, venusSample);
  const point = varying(positionGeometry.sub(sampledCore.mul(attached)));
  const grain = terrain(point.mul(37));
  const patch = terrain(point.mul(11).add(vec3(5.1, 2.1, 7.3)));
  const rock = mix(vec3(0.048, 0.026, 0.018), vec3(0.196, 0.127, 0.087), patch);
  const iron = mix(vec3(0.03, 0.033, 0.037), vec3(0.144, 0.154, 0.16), patch);
  const crustExists = skin.xyz.length().greaterThan(0.01).toFloat();
  const cool = smoothstep(0.29, 0.78, state.x).oneMinus().mul(crustExists);
  const venusCrust = smoothstep(0.06, 0.43, state.z)
    .mul(cool)
    .mul(skin.w.oneMinus())
    .mul(venusReady);
  const mercuryCrust = smoothstep(0.025, 0.25, state.z).mul(cool).mul(skin.w).mul(mercuryReady);
  const interior = mix(rock, iron, smoothstep(0.12, 0.83, state.y));
  const base = mix(
    mix(interior, venusMap.sample(venusSkinUV).rgb.mul(0.66), venusCrust),
    mercuryMap.sample(skinUV).rgb,
    mercuryCrust,
  );
  const surfaceGrain = mix(grain.mul(0.56).add(0.65), 0.98, mercuryCrust);
  const mercurySide = varying(isMercury.toFloat());
  const neighbor = select(mercurySide.greaterThan(0.5), venus, mercury);
  const toNeighbor = neighbor.xyz.sub(varying(surface));
  const sunward = dot(toNeighbor, uniform(lighting.sunDirection));
  const missSquared = dot(toNeighbor, toNeighbor).sub(sunward.mul(sunward));
  const radiusSquared = neighbor.w.mul(neighbor.w);
  // The other intact protoplanet can eclipse a surface point. Ease out the
  // sphere approximation as the SPH surface ceases to be spherical.
  const eclipse = smoothstep(radiusSquared.mul(0.78), radiusSquared, missSquared)
    .oneMinus()
    .mul(sunward.greaterThan(0).toFloat())
    .mul(coat);
  const normal = varying(mix(normalGeometry, radial, coat)).normalize();
  const daylight = solarIllumination(normal, lighting, eclipse.oneMinus());
  const eye = encounterViewDirection();
  const rim = dot(normal, eye).clamp().oneMinus().pow(3);
  const sheen = dot(normal, eye.add(uniform(lighting.sunDirection)).normalize())
    .max(0)
    .pow(16);
  const radiance = base
    .mul(daylight.mul(1.06).add(0.13))
    .mul(surfaceGrain)
    .add(
      vec3(0.104, 0.072, 0.054).mul(
        sheen
          .mul(0.68)
          .mul(mix(1, 0.18, mercuryCrust))
          .add(rim.mul(0.18)),
      ),
    )
    .add(moltenGlow(state.x, grain, patch));
  // Match the native Atlas Sun and ambient colors on the overlapping intact spheres.
  const shadows = uniform(1).onRenderUpdate(() => Number(lighting.shadows));
  const reflected = intact.mul(daylight.mul(vec3(1.01, 0.88, 0.68)).add(vec3(0.02, 0.026, 0.035)));
  material.colorNode = mix(filmic(radiance), mix(intact, reflected, shadows), coat);
  return material;
}

export function atlasImpactRemnantMaterial(
  source: ShaderMaterial,
  density: boolean,
  lighting: AtlasImpactLighting,
  mercury: boolean,
  fragment: boolean,
) {
  const sphere = !density && !fragment;
  const material = new MeshBasicNodeMaterial({
    toneMapped: false,
    transparent: sphere || fragment,
    depthWrite: !fragment,
  });
  const reveal = uniform(0).onRenderUpdate(() => lighting.remnantBlend);
  if (sphere) {
    material.opacityNode = uniform(1).onRenderUpdate(() => 1 - lighting.planetBlend);
  } else if (fragment) {
    // A moving fragment only covers a few pixels. A screen-door mask on that
    // silhouette alternately cuts and restores most of its visible area.
    material.opacityNode = reveal.mul(
      uniform(1).onRenderUpdate(() => lighting.debrisVisibility),
    );
  }
  const direction = positionGeometry.normalize();
  const rounding = fragment ? float(0) : numeric(source, "rounding");
  const mapMix = numeric(source, "mapMix");
  const mapReady = numeric(source, "mapReady");
  const pixel = surfaceDither();
  const usesSphere = pixel.lessThan(numeric(source, "sphereMix"));
  if (density) {
    material.positionNode = mix(
      positionGeometry,
      direction.mul(numeric(source, "initialRadius")),
      rounding,
    );
  }
  if (!fragment) {
    const visibleSurface = density ? usesSphere.not() : usesSphere;
    material.maskNode = visibleSurface.and(pixel.lessThan(reveal));
  }
  const local = varying(direction).normalize();
  const normal = varying(
    density ? mix(normalGeometry, direction, rounding) : normalGeometry,
  ).normalize();
  const sunlight = solarIllumination(normal, lighting);
  const turn = numeric(source, "turnAngle");
  const mapDirection = turnSurface(local, mercury ? turn : turn.add(venusTurn(lighting)));
  const map = texture(source.uniforms.modernMap.value, sphericalUv(mapDirection)).rgb;
  const broad = terrain(local.mul(5));
  const detail = terrain(local.mul(36).add(broad.mul(1.6)));
  const crustFront = mix(0.06, 0.78, broad);
  const crustGrowth = uniform(0).onRenderUpdate(() => lighting.crustGrowth);
  const solid = smoothstep(crustFront, crustFront.add(0.19), crustGrowth);
  const rift = smoothstep(
    0.006,
    0.051,
    terrain(local.mul(8.5).add(broad.mul(2.4)))
      .sub(0.5)
      .abs(),
  ).oneMinus();
  const melt = smoothstep(0.35, 0.68, terrain(local.mul(3.35).add(vec3(4.2, 1.8, 7.3))));
  const warmth = density ? attribute("surfaceState", "vec3").x : numeric(source, "sourceWarmth");
  const cooling = numeric(source, "crust");
  const coldStone = mix(vec3(0.077, 0.07, 0.064), vec3(0.24, 0.22, 0.2), broad);
  const hotStone = mix(vec3(0.046, 0.032, 0.025), vec3(0.19, 0.155, 0.123), broad);
  const cloudBand = mercury
    ? float(0)
    : terrain(mapDirection.mul(vec3(3.2, 9.0, 3.2)).add(vec3(1.7, -2.1, 0.8))).mul(0.68);
  const mapAmount = (mercury ? mapMix : smoothstep(cloudBand, cloudBand.add(0.25), mapMix)).mul(
    mapReady,
  );
  const mapped = mercury
    ? vec3(0.91, 0.88, 0.84).mul(dot(map, vec3(0.2126, 0.7152, 0.0722)))
    : map.mul(vec3(0.87, 0.82, 0.72));
  const halo = mercury
    ? vec3(0)
    : vec3(0.26, 0.15, 0.071)
        .mul(dot(normal, encounterViewDirection()).clamp().oneMinus().pow(3.8))
        .mul(mapAmount)
        .mul(sunlight.mul(0.82).add(0.18));
  const surface = mix(
    mix(hotStone, coldStone, solid.mul(0.67).add(cooling.mul(0.33)))
      .mul(detail.mul(0.74).add(0.66)),
    mapped,
    mapAmount,
  );
  const cracks = mix(vec3(0.54, 0.019, 0.004), vec3(1.65, 0.28, 0.035), rift)
    .mul(melt.mul(0.12).add(melt.mul(1.35).add(0.32).mul(rift)))
    .mul(warmth.sub(0.08).max(0));
  const fire = mix(moltenGlow(warmth, detail, broad), cracks, solid).mul(numeric(source, "heat"));
  material.colorNode = filmic(surface.mul(sunlight.add(0.12)).add(fire).add(halo));
  return material;
}

/** The solver's particles remain instanced billboards in either Atlas backend. */
export class AtlasImpactDebris {
  private readonly geometry = new InstancedBufferGeometry();
  private readonly quad = new PlaneGeometry(1, 1);
  private readonly material = new SpriteNodeMaterial({
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  private readonly opacity = uniform(1);
  private readonly hideEscaping = uniform(0);
  readonly mesh = new Mesh(this.geometry, this.material);
  private source?: BufferGeometry;

  constructor(fate?: Uint8Array) {
    this.geometry.setIndex(this.quad.index);
    for (const name of ["position", "uv", "normal"]) {
      this.geometry.setAttribute(name, this.quad.getAttribute(name));
    }
    this.geometry.instanceCount = 0;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    const center = attribute("debrisPosition", "vec3");
    this.material.positionNode = center;
    const warmth = smoothstep(0.14, 0.95, attribute("particleHeat", "float"));
    const diameter = attribute("particleScale", "float").mul(0.031).mul(warmth.add(0.58));
    const depth = modelViewMatrix.mul(vec4(center, 1)).z.negate().max(0.00001);
    const worldScale = modelWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz.length();
    const projectionScale = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y;
    const pixelsPerUnit = screenSize.y.mul(projectionScale)
      .mul(worldScale).div(depth.mul(2));
    const pixelDiameter = diameter.mul(pixelsPerUnit);
    const minimumPixels = 2.5;
    this.material.scaleNode = vec2(diameter.max(float(minimumPixels).div(pixelsPerUnit)));
    // Spread subpixel droplets over a few samples while preserving their integrated opacity.
    const coverage = varying(pixelDiameter.div(minimumPixels).min(1).pow(2));
    const shape = uv().sub(0.5).length();
    const rock = attribute("particleColor", "vec3");
    const heatColor = mix(vec3(0.65, 0.069, 0.007), vec3(1.35, 0.44, 0.106), warmth);
    this.material.colorNode = vec4(mix(rock, heatColor, warmth), 1);
    const opacity = smoothstep(0.07, 0.5, shape)
      .oneMinus()
      .mul(attribute("particleActivity", "float"))
      .mul(attribute("particleOpacity", "float"))
      .mul(coverage)
      .mul(this.opacity);
    if (fate) {
      this.geometry.setAttribute("escaping", new InstancedBufferAttribute(
        Float32Array.from(fate, (value) => Number(value === 2)), 1,
      ));
      this.material.opacityNode = opacity.mul(
        attribute("escaping", "float").mul(this.hideEscaping).oneMinus(),
      );
    } else this.material.opacityNode = opacity;
  }

  setBallisticHandoff(active: boolean) {
    this.hideEscaping.value = Number(active);
  }

  update(source: BufferGeometry, visible: boolean, opacity = 1) {
    const positions = source.getAttribute("position");
    this.opacity.value = opacity;
    this.mesh.visible = visible && Boolean(positions);
    if (!this.mesh.visible) return;
    if (source !== this.source) {
      this.source = source;
      for (const name of [
        "position",
        "particleHeat",
        "particleScale",
        "particleColor",
        "particleActivity",
        "particleOpacity",
      ]) {
        const input = source.getAttribute(name);
        this.geometry.setAttribute(
          name === "position" ? "debrisPosition" : name,
          new InstancedBufferAttribute(input.array, input.itemSize).setUsage(DynamicDrawUsage),
        );
      }
      this.geometry.instanceCount = positions.count;
    }
    for (const name of ["debrisPosition", "particleActivity", "particleHeat"]) {
      this.geometry.getAttribute(name).needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.quad.dispose();
    this.material.dispose();
  }
}
