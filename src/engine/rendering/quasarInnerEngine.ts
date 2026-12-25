import {
  AdditiveBlending, CylinderGeometry, DoubleSide, Group, MathUtils, Mesh,
  MeshBasicNodeMaterial, RingGeometry, Vector3,
} from "three/webgpu";
import {
  abs, atan, cos, exp, float, fwidth, length, log, mix, mx_noise_float, normalView, positionLocal,
  sin, smoothstep, uniform, vec3,
} from "three/tsl";

/** Local, illustrative scale. The disk normal is +Y, also the approaching jet axis. */
export function createQuasarInnerEngine() {
  const root = new Group();
  const clock = uniform(0);
  const diskRotation = uniform(0);
  const eddyPhase = uniform(0);
  const visibility = uniform(1);
  const jetVisibility = uniform(1);
  const disk = new MeshBasicNodeMaterial({
    side: DoubleSide, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const p = positionLocal.xy;
  const r = length(p).max(0.035);
  const phi = atan(p.y, p.x);
  // A travelling deformation keeps the apparent pitch bounded. Advecting one
  // texture by time * orbitalSpeed(r) winds it below pixel scale as the view ages.
  const logRadius = log(r);
  const twist = sin(logRadius.mul(1.5).add(eddyPhase)).mul(0.65);
  const shear = phi.add(logRadius.mul(2.8)).add(twist).sub(diskRotation);
  const sample = vec3(cos(shear).mul(2.2), sin(shear).mul(2.2), r.mul(9.5));
  const eddy = mx_noise_float(sample);
  const filaments = mx_noise_float(sample.mul(3.3).add(eddy.mul(1.8)));
  const grain = mx_noise_float(sample.mul(9.2).add(filaments));
  // Drop subpixel structure as the source resolves. Its mean emissivity still contributes.
  const detail = float(1).sub(smoothstep(0.0015, 0.014, fwidth(r)));
  const fineLight = grain.mul(0.10).add(filaments.mul(0.18)).mul(detail);
  const heat = exp(r.mul(-3.3)).mul(eddy.mul(0.53).add(fineLight).add(1.14));
  const ember = mix(vec3(0.019, 0.003, 0.003), vec3(0.55, 0.09, 0.012), smoothstep(0.02, 0.39, heat));
  const amber = mix(ember, vec3(1, 0.51, 0.12), smoothstep(0.21, 0.71, heat));
  disk.colorNode = mix(amber, vec3(1, 0.95, 0.82), smoothstep(0.56, 1.1, heat));
  disk.opacityNode = float(1).sub(smoothstep(0.68, 1.2, r.add(eddy.mul(0.055))))
    .mul(smoothstep(0.047, 0.066, r)).mul(visibility);
  const surface = new Mesh(new RingGeometry(0.047, 1.28, 192), disk);
  surface.rotation.x = -Math.PI / 2;
  surface.renderOrder = 1;
  root.add(surface);

  // A bright spine inside an optically thin, expanding sheath. Both lobes start outside the centre.
  const jetGeometry = new CylinderGeometry(0.062, 0.009, 2, 48, 1, true);
  const jets = [1, -1].map((sign) => {
    const material = new MeshBasicNodeMaterial({
      transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const farLobe = uniform(0);
    const h = positionLocal.y.add(1);
    const centre = abs(normalView.z);
    const spine = centre.pow(7);
    const knots = mx_noise_float(vec3(h.mul(8).sub(clock.mul(0.55)), 0.7, 2.1)).mul(0.28).add(0.74);
    material.colorNode = mix(vec3(0.32, 0.35, 0.95), vec3(1, 0.97, 1), smoothstep(0.08, 0.44, spine));
    const transmission = mix(float(1), smoothstep(0.25, 1.2, h), farLobe);
    material.opacityNode = centre.pow(2).mul(0.23).add(spine.mul(2.7)).mul(knots)
      .mul(float(1).sub(smoothstep(0.25, 2, h))).mul(jetVisibility).mul(transmission)
      .mul(sign > 0 ? 1 : 0.42);
    const jet = new Mesh(jetGeometry, material);
    jet.rotation.z = sign > 0 ? 0 : Math.PI;
    jet.position.y = sign * 1.045;
    jet.renderOrder = 2;
    root.add(jet);
    return { farLobe, material, sign };
  });

  const up = new Vector3(0, 1, 0);
  return {
    root,
    align(axis: Vector3) { root.quaternion.setFromUnitVectors(up, axis); },
    update(time: number, opacity: number, viewingSide: number, diskPixels: number) {
      clock.value = time * 0.001;
      diskRotation.value = ((time % 80_000) / 80_000) * 2 * Math.PI;
      eddyPhase.value = ((time % 48_000) / 48_000) * 2 * Math.PI;
      visibility.value = opacity;
      root.visible = opacity > 0.001;
      jetVisibility.value = opacity * MathUtils.smoothstep(diskPixels, 30, 130);
      for (const { farLobe, sign } of jets) farLobe.value = sign * viewingSide < 0 ? 1 : 0;
    },
    dispose() {
      surface.geometry.dispose();
      disk.dispose();
      jetGeometry.dispose();
      jets.forEach(({ material }) => material.dispose());
    },
  };
}
