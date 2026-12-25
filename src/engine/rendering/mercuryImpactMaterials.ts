import {
  AdditiveBlending,
  Color,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type Texture,
} from "three";
import { DEEP_IMPACT_LAYER_COLORS } from "../../features/solar/mercuryImpactPhysics";

function deepLayerUniforms() {
  return {
    deepCore: { value: new Color(DEEP_IMPACT_LAYER_COLORS.core) },
    deepMantle: { value: new Color(DEEP_IMPACT_LAYER_COLORS.mantle) },
    deepCrust: { value: new Color(DEEP_IMPACT_LAYER_COLORS.crust) },
  };
}

const deepLayerSurface = /* glsl */ `
  #ifdef DEEP_IMPACT_SURFACE
    uniform vec3 deepCore;
    uniform vec3 deepMantle;
    uniform vec3 deepCrust;
    vec3 impactLayerColor(vec3 state, float grain) {
      float core = clamp(state.y,0.0,1.0);
      float crust = clamp(state.z,0.0,1.0-core);
      return (deepCore*core + deepMantle*(1.0-core-crust) + deepCrust*crust) * mix(0.52,1.16,grain);
    }
  #endif
`;

const terrainNoise = /* glsl */ `
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.13, 0.37, 0.71));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  mat3 turn = mat3(0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64);
  float fbm(vec3 p) {
    float n = 0.54 * noise(p);
    p = turn * p * 2.03 + 9.0;
    n += 0.27 * noise(p);
    p = turn * p * 2.01 + 5.0;
    n += 0.13 * noise(p);
    return n + 0.06 * noise(turn * p * 2.02);
  }
  vec3 filmic(vec3 c) { return c / (0.77 + c); }
`;

export const IMPACT_CAPTURE_SITES = 6;

const surfaceVertex = /* glsl */ `
  uniform float shock;
  uniform float bodyKind;
  uniform float breakup;
  uniform float assembly;
  uniform vec3 contactDirection;
  uniform vec2 deformation;
  varying vec3 localPoint;
  varying vec3 worldPoint;
  varying vec3 worldNormal;
  ${terrainNoise}
  void main() {
    localPoint = position;
    vec3 n = normalize(position);
    float relief = (fbm(n * (7.5 + bodyKind)) - 0.48) * 0.105;
    float shear = (fbm(n * 4.9 + 14.0) - 0.46) * (0.25 * breakup + 0.58 * (1.0 - assembly));
    float compression = exp(-24.0 * pow(length(n - vec3(0.94, -0.3, 0.0)), 2.0));
    vec3 axial = contactDirection * dot(position, contactDirection);
    vec3 shape = axial * deformation.x + (position - axial) * deformation.y;
    vec3 displaced = shape * (1.0 + relief + shear - 0.11 * shock * compression);
    worldPoint = (modelMatrix * vec4(displaced, 1.0)).xyz;
    worldNormal = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPoint, 1.0);
  }
`;

const surfaceFragment = /* glsl */ `
  uniform float pace;
  uniform float shock;
  uniform float aftermath;
  uniform float bodyKind;
  uniform float breakup;
  uniform float visibility;
  uniform float useContactDirection;
  uniform vec3 contactDirection;
  uniform vec3 surfaceTint;
  uniform float tintStrength;
  uniform float assembly;
  uniform float cooling;
  uniform float interiorMelt;
  uniform vec4 captureSites[${IMPACT_CAPTURE_SITES}];
  varying vec3 localPoint;
  varying vec3 worldPoint;
  varying vec3 worldNormal;
  ${terrainNoise}
  void main() {
    vec3 n = normalize(localPoint);
    float spin = pace * (0.33 + bodyKind * 0.76);
    mat2 rotate = mat2(cos(spin), sin(spin), -sin(spin), cos(spin));
    vec3 p = vec3(rotate * n.xz, n.y).xzy + bodyKind * vec3(6.7, 7.3, 2.2);
    vec3 q = p * 3.4;
    vec3 warp = vec3(fbm(q + 5.7), fbm(q - 7.1), fbm(q + 17.6)) - 0.5;
    q += warp * 1.8;
    float plates = fbm(q);
    float grain = fbm(q * 7.5 + 2.0);
    float field = fbm(q * 2.7 + warp * 1.5);
    float rift = 1.0 - smoothstep(0.010, 0.068, abs(field - 0.48));
    float islands = smoothstep(0.33, 0.68, plates + 0.12 * bodyKind);
    float height = plates * 0.11 + grain * 0.015 - rift * 0.024 * islands;
    vec3 bumpedPoint = worldPoint + normalize(worldNormal) * height;
    vec3 bumped = normalize(cross(dFdx(bumpedPoint), dFdy(bumpedPoint)));
    vec3 N = normalize(mix(worldNormal, bumped * sign(dot(worldNormal, bumped)), .72));
    vec3 view = normalize(cameraPosition - worldPoint);
    vec3 light = normalize(vec3(-0.73, 0.65, 0.27));
    float diffuse = max(dot(N, light), 0.0);
    float bounce = max(dot(N, normalize(vec3(0.8,-0.36,0.12))), 0.0);
    float specular = pow(max(dot(N, normalize(view + light)), 0.0), 22.0) * (1.0 - grain);
    float face = max(dot(view, N), 0.0);
    float rim = pow(1.0 - face, 3.5);
    vec3 contact = normalize(mix(
      vec3(mix(0.89,-0.93,bodyKind), mix(-0.41,0.31,bodyKind), 0.0),
      contactDirection, useContactDirection
    ));
    float towardImpact = dot(n, contact) * 0.5 + 0.5;
    float fractures = clamp(field + 0.15 * (grain - 0.5), 0.0, 1.0);
    float integrity = (1.0 - towardImpact) * 0.48 + fractures * 0.32 + plates * 0.20;
    float tear = breakup * 1.04;
    if (breakup > 0.0 && integrity < tear) discard;
    float edgeHeat = (1.0 - smoothstep(0.006,0.061,integrity-tear)) * smoothstep(0.01,0.09,breakup);
    float crustThreshold = 0.18 + 0.77 * (0.64 * field + 0.36 * plates);
    if (assembly < crustThreshold) discard;
    float joiningCrust = (1.0 - smoothstep(0.004, 0.083, assembly - crustThreshold))
      * (1.0 - smoothstep(0.78, 1.0, assembly));
    // Dither the body into independently moving particles without transparent depth sorting.
    float stipple = hash(vec3(floor(gl_FragCoord.xy),2.0));
    if (stipple > visibility) discard;
    vec3 stone = mix(vec3(0.050,0.038,0.031), vec3(0.028,0.030,0.038), bodyKind);
    vec3 minerals = mix(vec3(0.34,0.23,0.16), vec3(0.20,0.18,0.17), bodyKind);
    vec3 albedo = mix(stone, minerals, pow(clamp(plates * 0.92 + grain * 0.29,0.0,1.0), 2.3));
    float neutral = dot(albedo, vec3(0.30,0.59,0.11));
    albedo = mix(albedo, neutral * vec3(1.05,1.00,0.95), 0.66 * cooling);
    vec3 radiance = albedo * (0.065 + diffuse * 1.49) * (0.70 + grain * 0.81);
    radiance += vec3(0.12,0.086,0.071) * specular + vec3(0.034,0.013,0.007) * bounce;
    radiance += rim * vec3(0.051,0.033,0.029) * (0.34 + 0.72 * diffuse);
    float onImpactSide = pow(max(dot(n, contact),0.0), 5.0);
    float ring = 1.0 - smoothstep(0.035, 0.14,
      abs(length(n - contact) - max(0.03, (pace - 0.305) * 5.8) + (plates - 0.5) * 0.20));
    float heated = smoothstep(0.10, 0.31, shock) * (onImpactSide * 0.96 + ring * 0.38);
    float moltenSide = 0.42 + 0.58 * smoothstep(-0.6,0.65, dot(n, normalize(vec3(-0.45,-0.83,0.1))));
    float magma = smoothstep(0.41, 0.67, field + 0.24 * aftermath * moltenSide);
    float crackHeat = rift * islands * ((0.19 + 0.35 * bodyKind) * (1.0 - 0.94 * cooling)
      + 1.17 * aftermath + 1.87 * heated);
    float lava = pow(crackHeat, 2.0) + pow(heated * max(field - 0.25, 0.0), 1.8);
    lava += pow(magma, 2.8) * (0.46 * aftermath + 1.48 * heated);
    if (interiorMelt > 0.0) {
      float meltFlow = fbm(q * vec3(1.4,2.1,1.63) + vec3(3.0, -6.4, 3.1));
      lava += interiorMelt * (0.055 + 0.41 * pow(smoothstep(0.31,0.66,meltFlow), 2.1));
    }
    vec3 fire = mix(vec3(1.48,0.085,0.006), vec3(2.9,0.63,0.064), clamp(lava * 0.82, 0.0, 1.0));
    radiance += fire * (lava + 0.64 * edgeHeat + 0.51 * joiningCrust);
    float accretionHeat = 0.0;
    for (int i = 0; i < ${IMPACT_CAPTURE_SITES}; ++i) {
      vec4 site = captureSites[i];
      float distance = length(n - site.xyz);
      float hotPatch = exp(-128.0 * distance * distance) + 0.15 * exp(-28.0 * distance * distance);
      accretionHeat = max(accretionHeat, site.w * hotPatch);
    }
    radiance += vec3(2.6,0.49,0.046) * accretionHeat * (0.52 + grain);
    radiance = mix(radiance, surfaceTint * (0.19 + 0.8 * diffuse + 0.19 * rim), tintStrength);
    gl_FragColor = vec4(filmic(radiance), 1.0);
    #include <colorspace_fragment>
  }
`;

export function createImpactSurfaceMaterial(bodyKind: number) {
  return new ShaderMaterial({
    uniforms: {
      pace: { value: 0 },
      shock: { value: 0 },
      aftermath: { value: 0 },
      bodyKind: { value: bodyKind },
      breakup: { value: 0 },
      visibility: { value: 1 },
      useContactDirection: { value: 0 },
      contactDirection: { value: new Vector3(1, 0, 0) },
      surfaceTint: { value: new Color() },
      tintStrength: { value: 0 },
      assembly: { value: 1 },
      cooling: { value: 0 },
      interiorMelt: { value: 0 },
      deformation: { value: new Vector2(1, 1) },
      captureSites: { value: Array.from({ length: IMPACT_CAPTURE_SITES }, () => new Vector4()) },
    },
    vertexShader: surfaceVertex,
    fragmentShader: surfaceFragment,
  });
}

const flowVertex = /* glsl */ `
  varying vec2 streamUV;
  varying vec3 worldPoint;
  varying vec3 worldNormal;
  void main() {
    streamUV = uv;
    worldPoint = (modelMatrix * vec4(position,1.0)).xyz;
    worldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPoint,1.0);
  }
`;

const flowFragment = /* glsl */ `
  uniform float pace;
  uniform float strength;
  uniform float materialKind;
  uniform float strand;
  varying vec2 streamUV;
  varying vec3 worldPoint;
  varying vec3 worldNormal;
  ${terrainNoise}
  void main() {
    float u = streamUV.x;
    float angle = streamUV.y * 6.2831853;
    vec3 view = normalize(cameraPosition - worldPoint);
    float face = abs(dot(view, normalize(worldNormal)));
    float twist = sin(u * 7.5 - pace * 6.1 + strand) * 0.90;
    twist += u * (1.8 + strand * 0.10);
    vec3 p = vec3(u * 8.5 - pace * 7.8, cos(angle + twist) * 1.8, sin(angle + twist) * 1.8);
    vec3 warp = vec3(fbm(p + 2.2), fbm(p + 11.6), fbm(p - 3.9)) - .5;
    p += warp * 1.66;
    float smoke = fbm(p * vec3(1.03,1.54,1.54));
    float folds = fbm(p * vec3(2.9,5.7,5.7));
    float warpField = fbm(p * vec3(2.0,3.8,3.8) + warp * 1.3);
    float veins = 1.0 - smoothstep(0.010, 0.106, abs(warpField - 0.48));
    float ridges = smoothstep(0.34, 0.74, smoke * 0.82 + folds * 0.42);
    float hot = veins * ridges * (0.45 + 0.55 * smoothstep(0.34,0.68,folds));
    float iron = step(1.5, materialKind);
    float silicate = step(0.5, materialKind) * (1.0 - iron);
    vec3 ash = mix(vec3(0.24,0.019,0.008), vec3(0.30,0.064,0.012), silicate);
    ash = mix(ash, vec3(0.17,0.105,0.082), iron);
    vec3 ember = mix(vec3(2.55,0.18,0.017), vec3(2.85,0.55,0.032), silicate);
    ember = mix(ember, vec3(2.25,0.82,0.29), iron);
    vec3 incandescent = mix(ember, vec3(3.9,1.1,0.15), pow(max(0.0,hot - 0.21),1.8));
    float edges = smoothstep(0.0, 0.10, u) * (1.0 - smoothstep(0.83, 1.0, u));
    float thinning = mix(1.0 - 0.70 * smoothstep(0.35,1.0,u), 0.25 + 0.75 * smoothstep(0.12,0.70,u), silicate);
    thinning = mix(thinning, 1.0, iron);
    float plume = smoke * ridges * 0.27 + hot * 0.79;
    float lit = 0.65 + 0.35 * max(dot(normalize(worldNormal),normalize(vec3(-0.4,0.6,0.7))),0.0);
    vec3 radiance = ash * lit * (0.40 + ridges) + incandescent * pow(hot, 1.28) * (0.54 + strength);
    float fray = smoothstep(0.10, 0.68, smoke + 0.21 * folds) * pow(face, 0.64);
    float alpha = edges * strength * thinning * (0.022 + plume) * fray;
    if (alpha < 0.009) discard;
    gl_FragColor = vec4(filmic(radiance),clamp(alpha,0.0,0.94));
    #include <colorspace_fragment>
  }
`;

export function createImpactFlowMaterial(materialKind: number, strand: number) {
  return new ShaderMaterial({
    uniforms: {
      pace: { value: 0 },
      strength: { value: 0.8 },
      materialKind: { value: materialKind },
      strand: { value: strand },
    },
    vertexShader: flowVertex,
    fragmentShader: flowFragment,
    transparent: true,
    depthWrite: false,
  });
}

export function createImpactEmberMaterial() {
  return new ShaderMaterial({
    uniforms: { pixelScale: { value: 48 }, fade: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float brightness;
      attribute float scale;
      uniform float pixelScale;
      varying float heat;
      void main() {
        heat = brightness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        gl_PointSize = clamp(scale * pixelScale, 0.7, 36.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float fade;
      varying float heat;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float ember = exp(-r*r*69.0);
        float aureole = exp(-r*r*17.0) * 0.14 * heat;
        float alpha = (ember * 0.71 + aureole) * fade * heat;
        if (alpha < 0.007) discard;
        vec3 color = mix(vec3(0.59,0.091,0.019),vec3(1.0,0.64,0.35),heat);
        gl_FragColor = vec4(color, alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
}

export const IMPACT_VOLUME_KNOTS = 8;

export function createImpactVaporMaterial() {
  const createKnots = () => Array.from({ length: IMPACT_VOLUME_KNOTS }, () => new Vector4());
  return new ShaderMaterial({
    uniforms: {
      low: { value: new Vector3() },
      high: { value: new Vector3() },
      targetWake: { value: createKnots() },
      silicateWake: { value: createKnots() },
      pace: { value: 0 },
      energy: { value: 0 },
    },
    vertexShader: flowVertex,
    fragmentShader: /* glsl */ `
      #define KNOTS ${IMPACT_VOLUME_KNOTS}
      #define STEPS 20
      uniform vec3 low;
      uniform vec3 high;
      uniform vec4 targetWake[KNOTS];
      uniform vec4 silicateWake[KNOTS];
      uniform float pace;
      uniform float energy;
      varying vec3 worldPoint;
      ${terrainNoise}

      float envelope(vec3 point, vec4 wake[KNOTS], float flatten) {
        float density = 0.0;
        for (int i = 0; i < KNOTS - 1; i++) {
          vec4 a = wake[i];
          vec4 b = wake[i+1];
          vec2 axis = b.xy - a.xy;
          float mixAlong = clamp(dot(point.xy - a.xy,axis) / max(dot(axis,axis),0.00001),0.0,1.0);
          vec4 node = mix(a,b,mixAlong);
          vec3 diff = point - node.xyz;
          diff.z /= flatten;
          float unitRadius = length(diff) / max(0.012, node.w);
          float fade = 1.0 - smoothstep(0.15, 1.33, unitRadius);
          density = max(density, fade);
        }
        return density;
      }

      void main() {
        vec3 direction = -normalize(vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z));
        vec3 signDirection = step(vec3(0.0), direction) * 2.0 - 1.0;
        vec3 inverseDirection = signDirection / max(vec3(0.0001), abs(direction));
        vec3 farSide = max((low-worldPoint)*inverseDirection, (high-worldPoint)*inverseDirection);
        float lengthInside = min(farSide.x,min(farSide.y,farSide.z));
        float stepSize = lengthInside / float(STEPS);
        vec4 accum = vec4(0.0);
        for (int sampleIndex = 0; sampleIndex < STEPS; sampleIndex++) {
          float offset = (float(sampleIndex)+0.5)*stepSize;
          vec3 p = worldPoint + offset * direction;
          float venus = envelope(p,targetWake,0.84);
          float mercury = envelope(p,silicateWake,0.67);
          if (venus + mercury < 0.003) continue;

          // Advect two nested scales of billows through the traced envelope.
          vec3 q = p * 3.2 + vec3(5.2*pace,4.7*pace,-2.1*pace);
          float drift = noise(q * 0.69 + vec3(0.0,0.0,3.8));
          q += vec3(-drift,drift,0.42*drift) * 2.0;
          float eddies = noise(q) * 0.68 + 0.32 * noise(turn*q*2.7 + 7.0);
          float turbulence = smoothstep(0.28, 0.71, eddies);
          float heat = smoothstep(0.40,0.84,eddies);
          float density = (venus + mercury*0.68) * (0.10 + 0.90*turbulence);
          float alpha = 1.0 - exp(-stepSize * density * energy * 1.66);
          vec3 red = mix(vec3(0.063,0.0040,0.0025), vec3(0.65,0.088,0.012), heat);
          vec3 amber = mix(vec3(0.080,0.023,0.0070), vec3(0.48,0.16,0.034), heat);
          vec3 color = mix(red,amber,mercury / max(0.002, venus + mercury));
          accum.rgb += (1.0-accum.a) * alpha * color;
          accum.a += (1.0-accum.a) * alpha;
        }
        if (accum.a < 0.008) discard;
        gl_FragColor = vec4(filmic(accum.rgb / accum.a),accum.a);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

export function createImpactDensityMaterial(layered = false, deep = false, liveMotion = false) {
  return new ShaderMaterial({
    defines: {
      ...(layered ? { IMPACT_CRUST_MAPS: 1 } : {}),
      ...(deep ? { DEEP_IMPACT_SURFACE: 1 } : {}),
      ...(liveMotion ? { IMPACT_LIVE_MOTION: 1 } : {}),
    },
    uniforms: {
      ...deepLayerUniforms(),
      meshTimeOffset: { value: 0 },
      motionParticles: { value: null },
      motionTextureSize: { value: new Vector2() },
      liveMeshBlend: { value: 1 },
      liveMeshPrevious: { value: false },
      venusCrustMap: { value: null },
      mercuryCrustMap: { value: null },
      venusCrustReady: { value: 0 },
      mercuryCrustReady: { value: 0 },
      approachCoat: { value: 0 },
      approachVenus: { value: new Vector4(0, 0, 0, 1) },
      approachMercury: { value: new Vector4(0, 0, 0, 1) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 surfaceState;
      attribute vec3 surfaceVelocity;
      uniform float meshTimeOffset;
      #ifdef IMPACT_LIVE_MOTION
        attribute vec3 surfaceMotionBinding;
        attribute vec4 surfaceMotionOrigin;
        attribute vec4 surfaceMotionSecondary;
        uniform sampler2D motionParticles;
        uniform vec2 motionTextureSize;
        varying vec3 restPoint;
        vec4 impactParticleSample(float index) {
          vec2 uv = vec2(mod(index, motionTextureSize.x), floor(index / motionTextureSize.x));
          return texture2D(motionParticles, (uv + 0.5) / motionTextureSize);
        }
      #endif
      #ifdef IMPACT_CRUST_MAPS
        attribute vec4 crustSkin;
        #ifdef IMPACT_LIVE_MOTION
          attribute vec3 mercurySkin;
          varying vec3 mercuryDirection;
        #endif
        uniform float approachCoat;
        uniform vec4 approachVenus;
        uniform vec4 approachMercury;
        varying vec4 skin;
      #endif
      varying vec3 state;
      varying vec3 normalWorld;
      varying vec3 worldPoint;
      void main() {
        state = surfaceState;
        #ifdef IMPACT_LIVE_MOTION
          vec4 a = impactParticleSample(surfaceMotionBinding.x);
          vec4 b = impactParticleSample(surfaceMotionBinding.y);
          vec4 c = impactParticleSample(surfaceMotionSecondary.x);
          vec4 d = impactParticleSample(surfaceMotionSecondary.y);
          vec4 primary = mix(a, b, surfaceMotionBinding.z);
          vec4 secondary = mix(c, d, surfaceMotionSecondary.z);
          vec4 change = mix(primary, secondary, surfaceMotionSecondary.w) - surfaceMotionOrigin;
          worldPoint = position + change.xyz;
          // Keep the density-weighted heat at frame time and transport its change
          // with the particles, so the melt line can move between mesh builds.
          state.x = clamp(state.x + change.w, 0.0, 1.0);
          restPoint = position;
        #else
          worldPoint = position + meshTimeOffset * surfaceVelocity;
        #endif
        normalWorld = normal;
        #ifdef IMPACT_CRUST_MAPS
          skin = crustSkin;
          #ifdef IMPACT_LIVE_MOTION
            mercuryDirection = mercurySkin;
          #endif
          if (approachCoat > 0.0) {
            vec3 v = (worldPoint - approachVenus.xyz) / approachVenus.w;
            vec3 m = (worldPoint - approachMercury.xyz) / approachMercury.w;
            vec4 body = dot(m,m) < dot(v,v) ? approachMercury : approachVenus;
            vec3 radial = normalize(worldPoint - body.xyz);
            worldPoint = mix(worldPoint, body.xyz + radial * body.w, approachCoat);
            normalWorld = mix(normalWorld, radial, approachCoat);
          }
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPoint,1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 state;
      varying vec3 normalWorld;
      varying vec3 worldPoint;
      #ifdef IMPACT_LIVE_MOTION
        uniform float liveMeshBlend;
        uniform bool liveMeshPrevious;
        varying vec3 restPoint;
      #endif
      #ifdef IMPACT_CRUST_MAPS
        varying vec4 skin;
        #ifdef IMPACT_LIVE_MOTION
          varying vec3 mercuryDirection;
        #endif
        uniform sampler2D venusCrustMap;
        uniform sampler2D mercuryCrustMap;
        uniform float venusCrustReady;
        uniform float mercuryCrustReady;
        uniform float approachCoat;
        uniform vec4 approachVenus;
        uniform vec4 approachMercury;
        vec2 impactSkinUV(vec3 d) {
          return vec2(0.5 + atan(d.z,d.x) / 6.283185307, 0.5 + asin(clamp(d.y,-1.0,1.0)) / 3.141592654);
        }
      #endif
      ${terrainNoise}
      ${deepLayerSurface}
      void main() {
        vec3 N = normalize(normalWorld);
        #ifdef IMPACT_LIVE_MOTION
          vec3 restFace = cross(dFdx(restPoint), dFdy(restPoint));
          vec3 liveFace = cross(dFdx(worldPoint), dFdy(worldPoint));
          restFace /= max(1e-10, length(restFace));
          liveFace /= max(1e-10, length(liveFace));
          N = normalize(N + (liveFace - restFace) * (0.82 * (1.0 - approachCoat)));
          float pixel = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (liveMeshPrevious ? pixel < liveMeshBlend : pixel >= liveMeshBlend) discard;
        #endif
        vec3 eye = normalize(cameraPosition - worldPoint);
        vec3 light = normalize(vec3(-0.56,0.65,0.47));
        float intact = 0.0;
        vec3 catalogColor = vec3(0.0);
        #ifdef IMPACT_CRUST_MAPS
          intact = approachCoat;
          if (intact > 0.0) {
            vec3 venusLocal = (worldPoint - approachVenus.xyz) / approachVenus.w;
            vec3 mercuryLocal = (worldPoint - approachMercury.xyz) / approachMercury.w;
            bool isMercury = dot(mercuryLocal,mercuryLocal) < dot(venusLocal,venusLocal);
            vec3 direction = normalize(isMercury ? mercuryLocal : venusLocal);
            float illumination = 0.19 + 0.88 * max(dot(direction,light),0.0);
            vec2 uv = impactSkinUV(direction);
            vec3 albedo = isMercury
              ? mix(vec3(0.19),texture2D(mercuryCrustMap,uv).rgb,mercuryCrustReady)
              : mix(vec3(0.37,0.28,0.17),texture2D(venusCrustMap,uv).rgb,venusCrustReady);
            catalogColor = albedo * illumination;
          }
        #endif
        float grain = fbm(worldPoint * 37.0);
        float patches = fbm(worldPoint * 11.0 + vec3(5.1,2.1,7.3));
        vec3 stone = mix(vec3(0.048,0.026,0.018),vec3(0.196,0.127,0.087),patches);
        vec3 metal = mix(vec3(0.030,0.033,0.037),vec3(0.144,0.154,0.16),patches);
        vec3 base = mix(stone,metal,smoothstep(0.12,0.83,state.y));
        #ifdef DEEP_IMPACT_SURFACE
          base = impactLayerColor(state, patches);
        #endif
        float surfaceGrain = 0.65 + 0.56 * grain;
        float specularStrength = 1.0;
        #ifdef DEEP_IMPACT_SURFACE
          specularStrength = mix(0.25, 0.57, state.y);
        #endif
        #ifdef IMPACT_CRUST_MAPS
          #ifdef IMPACT_LIVE_MOTION
          // A thin layer sampled by particles leaves small gaps in the crust
          // fraction. Keep the parent body's colors across cool silicates.
          float cold = 1.0 - smoothstep(0.27,0.73,state.x);
          float silicate = 1.0 - smoothstep(0.12,0.59,state.y);
          float solid = cold * silicate * mix(0.94,1.0,clamp(state.z,0.0,1.0));
          float mercuryShare = smoothstep(0.02,0.98,skin.w);
          float venusWeight = solid * (1.0-mercuryShare) * venusCrustReady;
          float mercuryWeight = solid * mercuryShare * mercuryCrustReady;
          vec2 venusUv = impactSkinUV(normalize(skin.xyz + vec3(1e-8,0,0)));
          vec2 mercuryUv = impactSkinUV(normalize(mercuryDirection + vec3(1e-8,0,0)));
          vec3 venus = 0.66 * texture2D(venusCrustMap,venusUv).rgb;
          vec3 mercury = texture2D(mercuryCrustMap,mercuryUv).rgb;
          base = base*(1.0-venusWeight-mercuryWeight) + venus*venusWeight + mercury*mercuryWeight;
          surfaceGrain = mix(surfaceGrain,0.98,mercuryWeight);
          specularStrength = mix(specularStrength,0.18,venusWeight + mercuryWeight);
          #else
          float coverage = smoothstep(0.06,0.43,state.z) * (1.0 - smoothstep(0.29,0.78,state.x));
          if (coverage > 0.0 && length(skin.xyz) > 0.01) {
            vec3 d = normalize(skin.xyz);
            vec2 uv = impactSkinUV(d);
            vec3 venus = 0.66 * texture2D(venusCrustMap,uv).rgb;
            vec3 mercury = texture2D(mercuryCrustMap,uv).rgb;
            float mercuryCoat = smoothstep(0.025,0.25,state.z) * (1.0 - smoothstep(0.29,0.78,state.x));
            float mercuryWeight = skin.w * mercuryCrustReady * mercuryCoat;
            base = mix(base,venus,(1.0-skin.w)*venusCrustReady*coverage);
            base = mix(base,mercury,mercuryWeight);
            surfaceGrain = mix(surfaceGrain,0.98,mercuryWeight);
            #ifdef DEEP_IMPACT_SURFACE
              specularStrength = mix(specularStrength,0.18,max(mercuryWeight,
                (1.0-skin.w)*venusCrustReady*coverage));
            #else
              specularStrength = mix(specularStrength,0.18,mercuryWeight);
            #endif
          }
          #endif
        #endif
        float diffuse = max(dot(N, light),0.0);
        float rim = pow(1.0 - clamp(dot(N,eye),0.0,1.0),3.0);
        float sheen = pow(max(dot(N,normalize(eye + light)),0.0),16.0);
        vec3 radiance = base * (0.13 + 1.06 * diffuse) * surfaceGrain;
        radiance += vec3(0.104,0.072,0.054)*(sheen*0.68*specularStrength + rim*0.18);
        float heat = smoothstep(0.21,0.84,state.x);
        vec3 orange = mix(vec3(0.73,0.035,0.005),vec3(1.48,0.46,0.087),smoothstep(0.54,0.96,state.x));
        radiance += heat * orange * (0.47 + 0.68 * grain) * (0.72 + 0.44 * patches);
        gl_FragColor = vec4(mix(filmic(radiance),catalogColor,intact),1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createImpactEvolutionMaterial(map: Texture, venus: boolean, density: boolean, deep = false) {
  return new ShaderMaterial({
    defines: {
      ...(density ? { REMNANT_DENSITY: 1 } : {}),
      ...(venus ? { VENUS: 1 } : {}),
      ...(deep ? { DEEP_IMPACT_SURFACE: 1 } : {}),
    },
    uniforms: {
      ...deepLayerUniforms(),
      modernMap: { value: map },
      mapReady: { value: 0 },
      mapMix: { value: 0 },
      rounding: { value: 0 },
      sphereMix: { value: 0 },
      heat: { value: 1 },
      crust: { value: 0 },
      sourceWarmth: { value: 0 },
      initialRadius: { value: 1 },
      turnAngle: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float rounding;
      uniform float initialRadius;
      varying vec3 localPoint;
      varying vec3 worldPoint;
      varying vec3 normalWorld;
      varying vec3 localState;
      #ifdef REMNANT_DENSITY
        attribute vec3 surfaceState;
      #endif
      void main() {
        vec3 direction = length(position) > 0.0 ? normalize(position) : vec3(0,0,1);
        vec3 point = position;
        vec3 N = normal;
        localState = vec3(0,0,1);
        #ifdef REMNANT_DENSITY
          point = mix(position,direction*initialRadius,rounding);
          N = mix(normalize(normal),direction,rounding);
          localState = surfaceState;
        #endif
        localPoint = direction;
        worldPoint = (modelMatrix * vec4(point,1.0)).xyz;
        normalWorld = mat3(modelMatrix) * N;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPoint,1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D modernMap;
      uniform float mapReady;
      uniform float mapMix;
      uniform float sphereMix;
      uniform float heat;
      uniform float crust;
      uniform float sourceWarmth;
      uniform float turnAngle;
      varying vec3 localPoint;
      varying vec3 worldPoint;
      varying vec3 normalWorld;
      varying vec3 localState;
      ${terrainNoise}
      ${deepLayerSurface}
      void main() {
        float pixel = fract(52.9829189 * fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
        #ifdef REMNANT_DENSITY
          if (pixel < sphereMix) discard;
          float warmth = localState.x;
        #else
          if (pixel >= sphereMix) discard;
          float warmth = sourceWarmth;
        #endif
        vec3 N = normalize(normalWorld);
        vec3 eye = normalize(cameraPosition - worldPoint);
        vec3 light = normalize(vec3(-0.49,0.48,0.72));
        float daylight = max(dot(N,light),0.0);
        float edge = 1.0 - clamp(dot(N,eye),0.0,1.0);
        vec3 p = normalize(localPoint);
        float broad = fbm(p*5.0);
        float detail = fbm(p*36.0 + vec3(broad*1.6));
        float rift = 1.0 - smoothstep(0.006,0.051,abs(fbm(p*8.5 + 2.4*broad)-0.50));
        float melt = smoothstep(0.35,0.68,fbm(p*3.35 + vec3(4.2,1.8,7.3)));
        vec3 rock = mix(vec3(0.046,0.032,0.025),vec3(0.19,0.155,0.123),broad);
        rock = mix(rock,mix(vec3(0.077,0.070,0.064),vec3(0.24,0.22,0.20),broad),crust);
        #ifdef DEEP_IMPACT_SURFACE
          rock = mix(impactLayerColor(localState, broad), impactLayerColor(vec3(0,0,1), broad), crust);
        #endif
        float c = cos(turnAngle), s = sin(turnAngle);
        vec3 d = vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);
        vec2 uv = vec2(0.5 + atan(d.z,d.x)/6.283185307,0.5 + asin(clamp(d.y,-1.0,1.0))/3.141592654);
        vec3 mapped = texture2D(modernMap,uv).rgb;
        float mapAmount = mapMix;
        #ifdef VENUS
          mapped *= vec3(0.87,0.82,0.72);
          float cloudBand = 0.68 * fbm(d*vec3(3.2,9.0,3.2) + vec3(1.7,-2.1,0.8));
          mapAmount = smoothstep(cloudBand,cloudBand + 0.25,mapMix);
          vec3 halo = vec3(0.26,0.15,0.071) * pow(edge,3.8) * mapAmount * (0.18 + 0.82*daylight);
        #else
          mapped = dot(mapped,vec3(0.2126,0.7152,0.0722)) * vec3(0.91,0.88,0.84);
          vec3 halo = vec3(0.0);
        #endif
        mapAmount *= mapReady;
        vec3 base = mix(rock*(0.66+0.74*detail),mapped,mapAmount);
        float emission = heat * max(0.0, warmth - 0.08) * (0.12*melt + (0.32 + 1.35*melt)*rift);
        vec3 magma = mix(vec3(0.54,0.019,0.004),vec3(1.65,0.28,0.035),rift);
        vec3 radiance = base*(0.12+1.00*daylight) + emission*magma + halo;
        gl_FragColor = vec4(filmic(radiance),1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}
