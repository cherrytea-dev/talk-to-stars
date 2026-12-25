import {
  Color,
  Data3DTexture,
  DoubleSide,
  LinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  RedFormat,
  RepeatWrapping,
  SphereGeometry,
  type Node,
} from "three/webgpu";
import {
  cameraPosition,
  Discard,
  float,
  Fn,
  frontFacing,
  Loop,
  mix,
  modelWorldMatrixInverse,
  positionGeometry,
  select,
  smoothstep,
  texture3D,
  time,
  uniform,
  vec3,
  vec4,
  xor,
} from "three/tsl";

// A small wrapping noise lattice is shared by all stars in one lab. Sampling
// two frequency bands in hardware keeps the cost of marching the shell bounded.
export function createCoronaNoise() {
  const size = 32;
  const bytes = new Uint8Array(size ** 3);
  let seed = 0x94a73;
  for (let i = 0; i < bytes.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    bytes[i] = seed >>> 24;
  }
  const noise = new Data3DTexture(bytes, size, size, size);
  noise.format = RedFormat;
  noise.minFilter = noise.magFilter = LinearFilter;
  noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping;
  noise.needsUpdate = true;
  return noise;
}

export function createLabCoronaVolume(noise: Data3DTexture, tint?: string, seed = 0) {
  const radius = 1.2;
  const samples = 28;
  const map = texture3D(noise);
  const sampleNoise = (uvw: Node<"vec3">) => map.sample(uvw).level(float(0)).r;
  const hot = uniform(
    tint ? new Color(tint).lerp(new Color("#ffffff"), 0.18) : new Color("#ff9820"),
  );
  const baseGlow = uniform(
    tint ? new Color(tint).lerp(new Color("#ffffff"), 0.64) : new Color("#fff396"),
  );
  const cool = uniform(
    tint ? new Color(tint).multiply(new Color(tint)).multiplyScalar(0.24) : new Color("#a32602"),
  );
  const offset = uniform(seed * 0.137);

  const material = new MeshBasicNodeMaterial({
    side: DoubleSide,
    forceSinglePass: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  material.fragmentNode = Fn(() => {
    const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
    const ray = positionGeometry.sub(eye).normalize();
    Discard(xor(frontFacing, eye.length().greaterThan(radius)));
    const centerDepth = eye.dot(ray).negate();
    const impact2 = eye.cross(ray).dot(eye.cross(ray));
    const halfChord = float(radius ** 2)
      .sub(impact2)
      .max(0)
      .sqrt();
    const start = centerDepth.sub(halfChord).max(0);
    const end = centerDepth.add(halfChord);
    const diskHit = centerDepth.sub(float(1).sub(impact2).max(0).sqrt());
    // Only the near atmosphere contributes in front of the opaque photosphere.
    const stop = select(impact2.lessThan(1).and(diskHit.greaterThan(0)), diskHit, end);
    const step = stop.sub(start).max(0).div(samples);
    const samplePoint = eye.add(ray.mul(start.add(step.mul(0.5)))).toVar();
    const light = vec3(0).toVar();
    const transmission = float(1).toVar();
    const drift = time.mul(0.065);
    Loop(samples, () => {
      const r = samplePoint.length();
      const h = r
        .sub(1)
        .div(radius - 1)
        .clamp();
      const foot = samplePoint.div(r).add(offset);
      // Fixed active regions give the plumes persistent roots as the camera
      // moves. Bent streamlines carry smaller knots out through those regions.
      const region = sampleNoise(foot.mul(0.22));
      const bend = sampleNoise(
        foot.mul(0.46).add(vec3(0, h.mul(0.12).sub(drift.sin().mul(h).mul(0.025)), 0)),
      ).sub(0.5);
      const stream = foot.mul(1.05).add(vec3(0.14, -0.08, 0.1).mul(h).mul(bend.mul(3).add(0.5)));
      const root = sampleNoise(stream);
      const knots = sampleNoise(stream.mul(2.6).add(vec3(0, 0, h.mul(0.22).sub(drift))));
      const reach = region.mul(0.49).add(root.mul(0.52)).add(knots.mul(0.16));
      const plume = smoothstep(h.add(0.19), h.add(0.41), reach).mul(
        smoothstep(0.48, 0.82, root.add(knots.mul(0.2))),
      );
      const skin = h.mul(-57).exp().mul(34);
      const plumeDensity = plume.mul(h.oneMinus().pow(1.2)).mul(9);
      const density = plumeDensity.add(skin);
      const opacity = density.mul(step).negate().exp().oneMinus();
      const plasma = mix(cool, hot, smoothstep(0.28, 0.76, knots));
      const spectrum = mix(plasma, baseGlow, skin.div(density.max(0.0001)));
      light.addAssign(spectrum.mul(opacity).mul(transmission));
      transmission.mulAssign(opacity.oneMinus());
      samplePoint.addAssign(ray.mul(step));
    });
    const alpha = transmission.oneMinus();
    return vec4(light.div(alpha.max(0.0001)), alpha);
  })();
  const mesh = new Mesh(new SphereGeometry(radius, 80, 48), material);
  mesh.renderOrder = 4;
  return mesh;
}
