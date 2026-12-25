import { AdditiveBlending, ShaderMaterial } from "three";

const debrisVertex = /* glsl */ `
  uniform float size;
  uniform float natural;
  attribute vec3 particleColor;
  attribute float particleOpacity;
  attribute float particleScale;
  attribute float particleActivity;
  attribute float particleHeat;
  varying vec3 tint;
  varying float opacity;
  varying float heat;
  varying float seed;
  void main() {
    tint = particleColor;
    opacity = particleOpacity * particleActivity;
    heat = particleHeat * natural;
    seed = fract(particleScale * 23.07);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
    gl_PointSize = size * particleScale;
  }
`;

const hotPalette = /* glsl */ `
  vec3 incandescence(float heat) {
    vec3 dull = vec3(0.51, 0.026, 0.003);
    vec3 orange = vec3(1.0, 0.185, 0.024);
    vec3 whiteHot = vec3(1.0, 0.73, 0.43);
    return mix(mix(dull, orange, smoothstep(0.30, 0.69, heat)), whiteHot, smoothstep(0.68, 0.98, heat));
  }
`;

export function createImpactDebrisMaterial() {
  return new ShaderMaterial({
    uniforms: { size: { value: 2 }, natural: { value: 1 } },
    vertexShader: debrisVertex,
    fragmentShader: /* glsl */ `
      uniform float natural;
      varying vec3 tint;
      varying float opacity;
      varying float heat;
      varying float seed;
      ${hotPalette}
      void main() {
        vec2 point = 2.0 * gl_PointCoord - 1.0;
        float angle = atan(point.y, point.x) + 6.283185 * seed;
        float facets = cos(5.0 * angle) * 0.12 + cos(3.0 * angle + 1.9) * 0.11;
        float radius = length(point) / (1.0 + natural * facets);
        if (radius > 1.0 || opacity < 0.01) discard;
        float z = sqrt(max(0.0, 1.0 - radius * radius));
        float illumination = 0.26 + 0.74 * max(0.0, dot(vec3(point.x,-point.y,z),vec3(-0.49,0.55,0.60)));
        float facetShade = 0.75 + 0.25 * sin(3.0 * floor(angle * 2.1) + seed * 8.0);
        float ember = smoothstep(0.16, 0.67, heat);
        vec3 rock = tint * illumination * mix(1.0, facetShade, natural);
        vec3 radiance = rock + incandescence(heat) * ember * (0.28 + 0.63 * z);
        float alpha = (1.0 - smoothstep(0.48,1.0,radius)) * opacity;
        gl_FragColor = vec4(radiance, alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: true,
  });
}

export function createImpactDustMaterial() {
  return new ShaderMaterial({
    uniforms: { size: { value: 5 }, natural: { value: 1 } },
    vertexShader: debrisVertex,
    fragmentShader: /* glsl */ `
      varying vec3 tint;
      varying float opacity;
      varying float heat;
      varying float seed;
      ${hotPalette}
      void main() {
        float warmth = smoothstep(0.18, 0.75, heat);
        if (opacity < 0.03 || warmth < 0.02) discard;
        float radius = length(2.0 * gl_PointCoord - 1.0);
        float gaussian = exp(-6.7 * radius * radius) * (1.0 - smoothstep(0.61, 1.0, radius));
        float alpha = opacity * gaussian * warmth * (0.04 + 0.09 * seed);
        gl_FragColor = vec4(incandescence(heat) * 0.52, alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
}

export function createImpactCaptureTrailMaterial() {
  return new ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float brightness;
      varying float glow;
      void main() {
        glow = brightness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float glow;
      void main() {
        gl_FragColor = vec4(vec3(0.82,0.25,0.056), pow(glow, 1.65));
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
}
