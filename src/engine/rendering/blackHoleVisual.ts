import type { BinaryDiskFrame } from "./binaryFlowSurface";
import type { Node, PerspectiveCamera, Texture, Vector3 } from "three/webgpu";
import {
  abs,
  atan,
  clamp,
  cos,
  exp,
  float,
  Fn,
  If,
  length,
  max,
  mix,
  normalize,
  pow,
  sin,
  smoothstep,
  sqrt,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import {
  SGR_A_BLACK_HOLE_MODEL,
  DEFAULT_BLACK_HOLE_SETTINGS,
  type BlackHoleSettings,
} from "./blackHolePhysics";
import { createSchwarzschildLens, type SchwarzschildWorldFrame } from "./schwarzschildLens";
export type { BlackHoleSettings } from "./blackHolePhysics";
export interface BlackHoleWorldFrame extends SchwarzschildWorldFrame {
  gravitationalTimeSeconds?: number;
  luminousFlow?: boolean;
  binaryDisk?: BinaryDiskFrame;
}

export function createBlackHoleVisual(sky: Texture, world?: BlackHoleWorldFrame) {
  const clock = uniform(0);
  const thickness = uniform(DEFAULT_BLACK_HOLE_SETTINGS.flow === "thin" ? 0.035 : 0.28);
  const exposure = uniform(DEFAULT_BLACK_HOLE_SETTINGS.exposure);
  const lensing = uniform(1);
  const background = uniform(1);
  const flowDensity = uniform(world?.luminousFlow === false ? 0 : 1);
  let settings = { ...DEFAULT_BLACK_HOLE_SETTINGS };

  const noise2d = Fn(([point]: [Node<"vec2">]) => {
    const cell = point.floor();
    const f = point.fract();
    const weight = f.mul(f).mul(float(3).sub(f.mul(2)));
    const hash = (offset: Node<"vec2">) =>
      sin(cell.add(offset).dot(vec2(127.1, 311.7)))
        .mul(43758.5453)
        .fract();
    return mix(
      mix(hash(vec2(0, 0)), hash(vec2(1, 0)), weight.x),
      mix(hash(vec2(0, 1)), hash(vec2(1, 1)), weight.x),
      weight.y,
    );
  });
  const lens = createSchwarzschildLens(sky, world, {
    boundaryRs: 1 / 0.999,
    occludeCapturedRays: true,
    diskNormal: world?.binaryDisk?.y,
    medium: world?.binaryDisk?.medium,
    lensing,
    background,
    exposure,
    integrate({ p, er, et, u, v, r0 }, lastPosition, emitted, transmission) {
      const disk = world?.binaryDisk;
      if (disk) {
        // The solver lands on the midplane before testing ray escape. Positions
        // and velocities here are evaluated at that same photospheric crossing.
        const point = vec3(p.dot(disk.x), 0, p.dot(disk.z));
        const radius = float(1).div(u);
        If(radius.greaterThanEqual(disk.innerRs).and(radius.lessThanEqual(disk.outerRs)), () => {
          const ray = normalize(er.mul(v.negate().div(sqrt(float(1).sub(u)))).add(et.mul(u)));
          const velocity = disk.x.mul(point.z).sub(disk.z.mul(point.x)).normalize();
          const beta = float(1).div(radius.sub(1).mul(2)).sqrt();
          const shift = float(1)
            .sub(u)
            .div(float(1).sub(float(1).div(r0)))
            .sqrt()
            .mul(float(1).sub(beta.mul(beta)).sqrt())
            .div(float(1).add(beta.mul(velocity.dot(ray))));
          const coverage = disk.coverage(radius.div(disk.outerRs));
          emitted.addAssign(
            disk.sample(point.div(disk.outerRs)).mul(shift.pow(3)).mul(coverage).mul(transmission),
          );
          transmission.mulAssign(float(1).sub(coverage));
        });
        return;
      }
      const distance = length(p.sub(lastPosition)).toVar();
      // Segment midpoint for the radial and azimuthal emissivity.
      const midpoint = p.add(lastPosition).mul(0.5).toVar();
      const cylindrical = max(length(midpoint.xz), 0.001).toVar();
      const height = max(cylindrical.mul(thickness), 0.025).toVar();
      const radialWindow = smoothstep(2.7, 3.3, cylindrical).mul(
        float(1).sub(smoothstep(7, 10, cylindrical)),
      );
      If(radialWindow.greaterThan(0.0001), () => {
        // Integrate vertical Gaussian density over the segment; avoids thin-disk aliasing.
        const vertical = exp(pow(midpoint.y.div(height), 2).mul(-0.5)).toVar();
        const dy = p.y.sub(lastPosition.y);
        If(abs(dy).greaterThan(0.0001), () => {
          // Logistic approximation to the Gaussian CDF, integrated over the segment.
          const cdf0 = float(1).div(float(1).add(exp(lastPosition.y.div(height).mul(-1.7))));
          const cdf1 = float(1).div(float(1).add(exp(p.y.div(height).mul(-1.7))));
          vertical.assign(abs(cdf1.sub(cdf0)).mul(height).mul(2.5066).div(abs(dy)));
        });
        const azimuth = atan(midpoint.z, midpoint.x);
        // Keplerian shear in physical time: t_g = GM/c³ ≈ 21.18 s for 4.3e6 M☉.
        const phase = azimuth.sub(clock.div(pow(cylindrical.mul(2), 1.5)));
        const flowUv = vec2(cos(phase), sin(phase)).mul(cylindrical);
        const turbulence = noise2d(flowUv.mul(2.5))
          .mul(0.46)
          .add(noise2d(flowUv.mul(6).add(13.7)).mul(0.25))
          .add(noise2d(flowUv.mul(13).sub(8.2)).mul(0.12))
          .add(0.38);
        const density = radialWindow
          .mul(flowDensity)
          .mul(vertical)
          .mul(pow(cylindrical.div(3), -2.5))
          .mul(turbulence);
        // Tangent in a static local orthonormal frame (spatial radial metric included).
        const localDirection = normalize(
          er.mul(v.negate().div(sqrt(float(1).sub(u)))).add(et.mul(u)),
        );
        const velocity = normalize(vec3(midpoint.z.negate(), 0, midpoint.x));
        const beta = sqrt(float(1).div(max(cylindrical.sub(1).mul(2), 2)));
        const towardObserver = velocity.dot(localDirection.negate());
        const doppler = sqrt(float(1).sub(beta.mul(beta))).div(
          float(1).sub(beta.mul(towardObserver)),
        );
        const shift = sqrt(
          float(1)
            .sub(u)
            .div(float(1).sub(float(1).div(r0))),
        ).mul(doppler);
        // Warm false-colour transfer palette, not optical blackbody colour of Sgr A*.
        const temperature = clamp(pow(float(3).div(cylindrical), 0.65).mul(shift), 0, 1.6);
        const tint = mix(
          vec3(1, 0.16, 0.025),
          vec3(1, 0.73, 0.32),
          smoothstep(0.25, 0.9, temperature),
        );
        const hotTint = mix(tint, vec3(1, 0.94, 0.8), smoothstep(0.9, 1.5, temperature));
        // Iν/ν³ invariance. Grey absorption is deliberately a model parameter.
        const opticalDepth = density.mul(distance).mul(0.25).div(sqrt(thickness));
        const alpha = float(1).sub(exp(opticalDepth.negate()));
        emitted.addAssign(hotTint.mul(alpha).mul(transmission).mul(pow(shift, 3)).mul(2.4));
        transmission.mulAssign(float(1).sub(alpha));
      });
    },
  });
  return {
    ...lens,
    binaryDisk: world?.binaryDisk,
    setReplayFlow(phase: number, density: number) {
      clock.value = phase;
      flowDensity.value = density;
    },
    setSettings(next: Partial<BlackHoleSettings>) {
      settings = { ...settings, ...next };
      thickness.value = settings.flow === "thick" ? 0.28 : 0.035;
      exposure.value = settings.exposure;
      lensing.value = settings.lensing ? 1 : 0;
      background.value = settings.background ? 1 : 0;
    },
    update(
      camera: PerspectiveCamera,
      elapsed: number,
      rightInsetFraction: number,
      cameraOffset?: Vector3,
    ) {
      lens.update(camera, rightInsetFraction, cameraOffset);
      if (settings.animate)
        clock.value +=
          (elapsed * settings.timeScale) /
          (world?.gravitationalTimeSeconds ?? SGR_A_BLACK_HOLE_MODEL.gravitationalTimeSeconds);
    },
  };
}
export type BlackHoleVisual = ReturnType<typeof createBlackHoleVisual>;
