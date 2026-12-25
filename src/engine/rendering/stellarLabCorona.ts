import { createStellarLimbEdges } from "./stellarLimbEdges";
import { applyLocalObjectPrecision } from "./localObjectPrecision";
import {
  AdditiveBlending,
  Color,
  type BufferGeometry,
  Vector3,
  DoubleSide,
  Mesh,
  MeshBasicNodeMaterial,
  SphereGeometry,
  type Node,
} from "three/webgpu";
import {
  attribute,
  uniform,
  Discard,
  Fn,
  frontFacing,
  mix,
  mx_fractal_noise_float,
  mx_noise_float,
  positionGeometry,
  select,
  smoothstep,
  time,
  vec3,
  xor,
} from "three/tsl";

const CORONA_HEIGHT = 0.16;

// Adapted from sidigrid's CC0 "2d Sun with Bloom filter Coronal flares".
// Use its two outward-scrolling FBM fields and radial decay on the actual
// perspective silhouette. The noise direction is local to the star on orbit.
const coronalEmission = Fn(
  ([cool, hot, glow, rim, direction, altitude, seconds]: [
    Node<"color">,
    Node<"color">,
    Node<"color">,
    Node<"color">,
    Node<"vec3">,
    Node<"float">,
    Node<"float">,
  ]) => {
    const h = altitude.max(0).div(CORONA_HEIGHT);
    const t = seconds.mul(0.34);
    const rings = direction.mul(23);
    const warp = mx_noise_float(rings.mul(0.55).add(vec3(0, 0, h.mul(2.2).sub(t.mul(0.4)))));
    const bent = rings.add(vec3(1.1, -0.8, 0.3).mul(warp).mul(h.mul(3).add(0.3)));
    const fbm = (p: Node<"vec3">) => mx_fractal_noise_float(p, 4, 2.03, 0.5).mul(0.5).add(0.5);
    const broad = fbm(bent.add(vec3(0, 0, h.mul(3).sub(t))));
    const fine = fbm(bent.mul(1.7).add(vec3(0, 0, h.mul(4.5).sub(t.mul(1.4)))));
    const flare = broad.mul(fine).max(0).pow(1.5).mul(3.2);
    const fade = h.oneMinus().max(0);
    const density = smoothstep(0.04, 1.05, flare.add(fade.mul(0.72)).sub(0.4)).mul(fade.pow(1.35));
    const filaments = mix(cool, hot, density.pow(1.7)).mul(density);
    const outerGlow = h.mul(-12).exp().mul(0.44);
    const base = altitude.abs().div(0.007).negate().exp();
    return filaments
      .add(glow.mul(outerGlow))
      .mul(smoothstep(-0.024, 0, altitude))
      .add(rim.mul(base.mul(1.45)));
  },
);

export function createStellarFlameCorona(
  tint?: Color,
  surface?: BufferGeometry,
  seconds: Node<"float"> = time,
) {
  const material = new MeshBasicNodeMaterial({
    side: DoubleSide,
    forceSinglePass: true,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const cool = uniform(new Color());
  const hot = uniform(new Color());
  const glow = uniform(new Color());
  const rim = uniform(new Color());
  const pulse = uniform(1);
  function setTint(next?: Color) {
    if (next) {
      cool.value.copy(next).multiply(next).multiplyScalar(0.45);
      hot.value.copy(next);
      glow.value.copy(next).multiplyScalar(0.7);
      rim.value.copy(next).lerp(new Color("#ffffff"), 0.54);
    } else {
      cool.value.set("#c63004");
      hot.value.set("#ff981a");
      glow.value.set("#ff6a09");
      rim.value.set("#fff09a");
    }
  }
  setTint(tint);
  const eye = uniform(new Vector3());
  const geometry = surface
    ? createStellarLimbEdges(surface, CORONA_HEIGHT)
    : new SphereGeometry(1 + CORONA_HEIGHT, 96, 64);
  if (surface) {
    const altitude = attribute("limbAltitude", "float");
    const toEye = eye.sub(positionGeometry.div(altitude.add(1)));
    const silhouette = xor(
      attribute("sideA", "vec3").dot(toEye).greaterThan(0),
      attribute("sideB", "vec3").dot(toEye).greaterThan(0),
    );
    material.positionNode = select(silhouette, positionGeometry, vec3(0));
    material.colorNode = coronalEmission(
      cool,
      hot,
      glow,
      rim,
      positionGeometry.normalize(),
      altitude,
      seconds,
    ).mul(pulse);
  } else {
    material.colorNode = Fn(() => {
      const ray = positionGeometry.sub(eye).normalize();
      const tangent = positionGeometry.sub(ray.mul(positionGeometry.dot(ray)));
      const altitude = tangent.length().sub(1);
      Discard(altitude.lessThan(-0.025).or(altitude.greaterThan(CORONA_HEIGHT)));
      Discard(xor(frontFacing, eye.length().greaterThan(1 + CORONA_HEIGHT)));
      return coronalEmission(cool, hot, glow, rim, tangent.normalize(), altitude, seconds).mul(
        pulse,
      );
    })();
  }
  const mesh = new Mesh(geometry, applyLocalObjectPrecision(material));
  mesh.name = "Photosphere 2D limb";
  mesh.renderOrder = 4;
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    mesh.worldToLocal(camera.getWorldPosition(eye.value));
  };
  return { mesh, setTint, pulse };
}

export function createLabFlameCorona(tint?: string) {
  return createStellarFlameCorona(tint ? new Color(tint) : undefined).mesh;
}
