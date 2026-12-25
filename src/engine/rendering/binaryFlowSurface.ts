import { createBinarySceneTransfer } from "./binarySceneTransfer";
import type { ResolvedStarVisual } from "./resolvedStarVisual";
import { createBinaryDensityVolume } from "./binaryDensityVolume";
import {
  type Node,
  Vector3,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicNodeMaterial,
  Vector2,
} from "three/webgpu";
import {
  atan,
  color,
  cos,
  float,
  log,
  mix,
  mx_noise_float,
  normalView,
  positionGeometry,
  positionViewDirection,
  sin,
  smoothstep,
  uniform,
  vec3,
} from "three/tsl";
import { applyLocalObjectPrecision } from "./localObjectPrecision";
import type { BinaryMassTransfer } from "../../features/compact-objects/binaryMassTransfer";
import { deriveBinaryFlow } from "../../features/compact-objects/binaryFlowModel";

export function createBinaryFlowSurface(
  relation: BinaryMassTransfer,
  donorRadius: number,
  schwarzschildFraction: number,
  sampleStar?: ResolvedStarVisual["samplePhotosphere"],
) {
  const model = deriveBinaryFlow(relation, donorRadius, schwarzschildFraction);
  const group = new Group();
  const phase = uniform(0),
    opacity = uniform(1);
  const diskMaterial = new MeshBasicNodeMaterial({
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    toneMapped: false,
  });
  // The SPH sink does not resolve the inner disk. Continue the flow in its
  // orbital plane to the ISCO, using the same emissivity for the lens.
  const profile: Vector2[] = [];
  for (let i = 0; i <= 64; i++) {
    const r = Math.exp(Math.log(model.innerFraction) * (1 - i / 64));
    profile.push(new Vector2(r, 0.035 * r ** 1.25));
  }
  const underside = profile.map((p) => new Vector2(p.x, -p.y)).reverse();
  applyLocalObjectPrecision(diskMaterial);
  const disk = new Mesh(new LatheGeometry([...profile, ...underside], 192), diskMaterial);
  disk.name = "Inner disk continuation";
  disk.position.x = 1;
  disk.scale.setScalar(model.diskRadius);
  const p = positionGeometry;
  const turn = phase.mul(2 * Math.PI);
  const radiance = (point: Node<"vec3">) => {
    const r = point.xz.length().max(model.innerFraction);
    const az = atan(point.z, point.x);
    const logr = log(r);
    // Correlated azimuthal structure with radial shear; periodic advection keeps
    // time scrubbing continuous across complete binary orbits.
    const shear = az.add(logr.mul(2.1)).add(turn);
    const eddies = mx_noise_float(vec3(cos(shear).mul(3.2), sin(shear).mul(3.2), logr.mul(13)));
    const threads = mx_noise_float(
      vec3(cos(shear).mul(7), sin(shear).mul(7), logr.mul(52).add(eddies.mul(1.4))),
    );
    const grain = eddies
      .mul(0.15)
      .add(threads.mul(0.07))
      .mul(float(1).sub(smoothstep(0.12, 1, r)))
      .add(1);
    // Thin-disk temperature proxy T_eff ~ r^-3/4 outside the inner boundary layer.
    const heat = r.pow(-0.75);
    const warm = mix(color("#e4ba98"), color("#fff0d0"), smoothstep(1, 3, heat));
    const spectrum = mix(warm, color("#d7eaff"), smoothstep(4, 18, heat));

    return spectrum.mul(grain);
  };
  const inner = model.innerFraction;
  const sampleDisk = (point: Node<"vec3">) => {
    const relativeRadius = point.xz.length().max(inner);
    // Zero-torque inner boundary and display compression of the hot inner disk.
    const boundary = float(1).sub(float(inner).div(relativeRadius).sqrt()).max(0).pow(0.55);
    return radiance(point).mul(boundary);
  };
  diskMaterial.colorNode = sampleDisk(p).mul(
    normalView.dot(positionViewDirection).abs().mul(0.13).add(0.87),
  );
  // The optically thinning outer lip tapers over several local scale heights.
  const coverage = (r: Node<"float">) => float(1).sub(smoothstep(0.16, 1, r));
  diskMaterial.opacityNode = coverage(p.xz.length()).mul(opacity);
  group.add(disk);

  const volume = createBinaryDensityVolume(relation.mechanism, model.scale, opacity);
  group.add(volume.mesh);
  const axes = {
    x: uniform(new Vector3(1, 0, 0)),
    y: uniform(new Vector3(0, 1, 0)),
    z: uniform(new Vector3(0, 0, 1)),
  };
  const medium = createBinarySceneTransfer(
    volume,
    axes,
    model.scale,
    model.diskRadius,
    schwarzschildFraction,
    donorRadius,
    sampleStar,
    relation.mechanism === "roche-overflow" ? relation.donorToAccretorMassRatio : undefined,
  );
  const diskFrame = {
    ...axes,
    outerRs: model.outerRs,
    innerRs: model.innerRs,
    medium,
    coverage,
    sample: sampleDisk,
  };
  return {
    group,
    volume,
    phase,
    opacity,
    diskFrame,
    dispose() {
      disk.geometry.dispose();
      diskMaterial.dispose();
      volume.dispose();
    },
  };
}

export type BinaryDiskFrame = ReturnType<typeof createBinaryFlowSurface>["diskFrame"];
