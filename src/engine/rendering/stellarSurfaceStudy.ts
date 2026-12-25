import type { StellarGravityDarkeningProfile } from "../../features/stellar/stellarFigureCatalog";
import { Color, type Node } from "three/webgpu";
import {
  color,
  float,
  Fn,
  Loop,
  mix,
  mx_fractal_noise_float,
  mx_noise_float,
  normalView,
  positionGeometry,
  positionViewDirection,
  rotate,
  smoothstep,
  time,
  uniform,
  vec3,
} from "three/tsl";

// Pavel Boytchev's Photosphere (MIT), evaluated on the unit sphere with the
// author's default scale, seed and colours. See the distributed lab notices.
const convectionPattern = Fn(([position]: [Node<"vec3">]) => {
  const sample = position.toVar();
  const scale = float(Math.exp(3)).toVar();
  Loop(6, () => {
    sample.assign(rotate(sample, position.mul(scale)));
    scale.mulAssign(1.1);
  });
  return mx_noise_float(sample).mul(0.5).add(0.5);
});

export function createPhotospherePalette(tint?: Color) {
  const low = uniform(new Color());
  const high = uniform(new Color());
  const contrast = uniform(0);
  function setTint(next?: Color) {
    if (next) {
      low.value.copy(next).multiply(next).multiplyScalar(0.24);
      high.value.copy(next).lerp(new Color("#ffffff"), 0.22);
    } else {
      low.value.set("#ff0000");
      high.value.set("#ffff00");
    }
    contrast.value = next ? 1 : 0;
  }
  setTint(tint);
  return {
    setTint,
    sample(direction: Node<"vec3">) {
      const cells = convectionPattern(direction);
      return mix(low, high, mix(cells, smoothstep(0.15, 0.85, cells), contrast));
    },
  };
}

export const photosphereStudyColor = () =>
  createPhotospherePalette().sample(positionGeometry.normalize());

export function tintedPhotosphereStudy(tint?: string, gravity?: StellarGravityDarkeningProfile) {
  const radial = positionGeometry.normalize();
  const surface = createPhotospherePalette(tint ? new Color(tint) : undefined).sample(radial);
  if (!gravity) return surface;
  return surface.mul(
    mix(gravity.equatorIntensity, 1, radial.y.abs().pow(gravity.latitudeExponent)),
  );
}

// Fish_233's Better Sun Shader 3D (CC0). The TSL adaptation uses MaterialX
// fractal noise for both domain warps and an analytic three-stop heat ramp.
export const betterSunStudyColor = Fn(() => {
  const t = time.mul(0.1);
  const d = rotate(positionGeometry.normalize(), vec3(0, time.mul(0.03), 0));
  const p = d.mul(2);
  const fbm = (point: Node<"vec3">, octaves: number) =>
    mx_fractal_noise_float(point, octaves, 2.02, 0.5, 1 / (2 * (1 - 0.5 ** octaves)));
  const warp = vec3(
    fbm(p.add(vec3(0, 0, t)), 2),
    fbm(p.add(vec3(5.2, 1.3, t.negate())), 2),
    fbm(p.add(vec3(1.7, 9.2, 0)), 2),
  )
    .mul(1.5)
    .add(p);
  const flow = vec3(
    fbm(warp.add(vec3(1.7, 9.2, 3.3)).add(t.mul(0.15)), 2),
    fbm(warp.add(vec3(8.3, 2.8, -1.1)).sub(t.mul(0.12)), 2),
    fbm(warp.add(vec3(2.9, -4.6, 6.1)).add(t.mul(0.09)), 2),
  );
  const heat = fbm(p.add(flow.mul(1.5)).add(vec3(0, 0, t.mul(0.05))), 4);
  const granules = mx_noise_float(
    d
      .mul(10)
      .add(vec3(flow.xy, heat).mul(3))
      .add(vec3(0.7, -0.5, 0.35).mul(t)),
  );
  const mu = normalView.dot(positionViewDirection).clamp(0, 1);
  const latitude = d.y.clamp(-1, 1).asin().abs();
  const band = smoothstep(0.05, 0.15, latitude).mul(smoothstep(0.4, 0.6, latitude).oneMinus());
  const spot = fbm(d.mul(1.8).add(vec3(0, 0, t.mul(0.15))), 3)
    .mul(-0.5)
    .add(0.5);
  const penumbra = smoothstep(0.2, 0.34, spot).oneMinus().mul(band);
  const umbra = smoothstep(0.13, 0.25, spot).oneMinus().mul(band);
  const cells = smoothstep(0, 0.45, granules.abs());
  const grain = mix(
    1,
    cells,
    penumbra
      .oneMinus()
      .mul(smoothstep(0, 0.3, mu))
      .mul(0.35),
  );
  const limb = mu.sqrt().mul(0.65).add(0.35);
  const h = heat
    .mul(0.5)
    .add(0.5)
    .mul(grain)
    .sub(0.45)
    .mul(1.5)
    .add(0.55)
    .mul(penumbra.mul(-0.5).add(1))
    .mul(mix(1, limb, 0.5))
    .clamp();
  const warm = mix(color("#761800"), color("#ff931f"), smoothstep(0.12, 0.53, h));
  const hot = mix(warm, color("#fff0a9"), smoothstep(0.5, 0.82, h));
  return hot.mul(limb).mul(umbra.mul(-0.85).add(1)).mul(mu.oneMinus().pow(2).mul(1.5).add(1));
});
