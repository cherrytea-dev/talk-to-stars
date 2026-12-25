import {
  AdditiveBlending,
  BackSide,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three/webgpu";
import {
  cameraPosition,
  exp,
  Fn,
  instancedBufferAttribute,
  positionGeometry,
  positionWorld,
  varying,
  vec3,
  vec4,
} from "three/tsl";

import type { GalaxyReconstructionProfile } from "../../features/extragalactic/galaxyReconstruction";

/** Analytic, soft 3D light ellipsoids. All distant hosts share one draw and no
 * per-host textures, sampled populations, raymarch loops or persistent cache.
 * The inverse host axes give a view-correct Gaussian projection from any side;
 * the geometry never turns to face the camera.
 */
export class GalaxyFarLayer {
  readonly root: InstancedMesh<SphereGeometry, MeshBasicNodeMaterial>;
  private readonly light: InstancedBufferAttribute;
  private readonly axes: InstancedBufferAttribute[];
  private readonly matrix = new Matrix4();
  private readonly scale = new Vector3();
  private readonly axis = new Vector3();
  private readonly tint = new Color();
  private count = 0;
  hostCount = 0;

  constructor(readonly capacity: number) {
    const instances = capacity * 2;
    this.light = new InstancedBufferAttribute(new Float32Array(instances * 4), 4);
    this.axes = Array.from(
      { length: 3 },
      () => new InstancedBufferAttribute(new Float32Array(instances * 3), 3),
    );
    for (const attribute of [this.light, ...this.axes]) attribute.setUsage(DynamicDrawUsage);
    const light = instancedBufferAttribute<"vec4">(this.light, "vec4");
    const [x, y, z] = this.axes.map((attribute) =>
      instancedBufferAttribute<"vec3">(attribute, "vec3"),
    );
    const localPoint = varying(positionGeometry);
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      premultipliedAlpha: true,
      toneMapped: false,
      side: BackSide,
    });
    material.outputNode = Fn(() => {
      const ray = cameraPosition.sub(positionWorld).normalize();
      const localRay = vec3(ray.dot(x), ray.dot(y), ray.dot(z)).normalize();
      const closest = localPoint.sub(localRay.mul(localPoint.dot(localRay)));
      // Zero at the physical silhouette; bright centre, never a luminous rim.
      const density = exp(closest.dot(closest).mul(-24)).sub(Math.exp(-6)).max(0);
      const alpha = density.mul(light.a);
      return vec4(light.rgb.mul(alpha), alpha);
    })();
    this.root = new InstancedMesh(new SphereGeometry(0.5, 12, 8), material, instances);
    this.root.name = "distant-galaxy-light";
    this.root.instanceMatrix.setUsage(DynamicDrawUsage);
    this.root.frustumCulled = false; // Host bounds are tested before submission.
    this.root.renderOrder = 2;
    this.root.count = 0;
    this.root.visible = false;
  }

  beginFrame() {
    this.count = 0;
    this.hostCount = 0;
  }

  add(
    profile: GalaxyReconstructionProfile,
    position: Vector3,
    orientation: Quaternion,
    diameter: number,
    opacity: number,
    provenanceColor?: Color,
  ) {
    if (opacity <= 0 || this.hostCount >= this.capacity) return;
    this.hostCount++;
    const elliptical = profile.morphology === "elliptical";
    const irregular = profile.morphology === "irregular";
    const minor = profile.minorAxisRatio ?? 1;
    const depth = elliptical
      ? (profile.depthAxisRatio ?? 0.65)
      : irregular
        ? 0.64 * (profile.depthAxisRatio ?? 1)
        : 0.12;
    const bulge = elliptical ? 0 : profile.bulgeFraction;
    this.tint.set(elliptical ? "#edc8a0" : "#d9dfff");
    if (provenanceColor) this.tint.copy(provenanceColor);
    this.write(
      position,
      orientation,
      diameter,
      minor,
      depth,
      opacity * profile.lightScale * (1 - bulge) * 0.9,
    );
    if (bulge >= 0.08) {
      this.tint.copy(provenanceColor ?? WARM);
      const size = (profile.bulgeRadius ?? 0.065) / Math.sqrt(1 / 48);
      this.write(
        position,
        orientation,
        diameter * size,
        1,
        0.65,
        opacity * profile.lightScale * bulge * 2,
      );
    }
  }

  private write(
    position: Vector3,
    orientation: Quaternion,
    diameter: number,
    minor: number,
    depth: number,
    opacity: number,
  ) {
    const index = this.count++;
    this.scale.set(diameter, diameter * minor, diameter * depth);
    this.matrix.compose(position, orientation, this.scale);
    this.root.setMatrixAt(index, this.matrix);
    this.light.setXYZW(index, this.tint.r, this.tint.g, this.tint.b, opacity);
    for (let i = 0; i < 3; i++) {
      this.axis.set(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0);
      this.axis.applyQuaternion(orientation).divideScalar(i === 0 ? 1 : i === 1 ? minor : depth);
      this.axes[i].setXYZ(index, this.axis.x, this.axis.y, this.axis.z);
    }
  }

  endFrame() {
    this.root.count = this.count;
    this.root.visible = this.count > 0;
    if (!this.count) return;
    this.root.instanceMatrix.needsUpdate = true;
    for (const attribute of [this.light, ...this.axes]) attribute.needsUpdate = true;
  }

  dispose() {
    this.root.removeFromParent();
    this.root.dispose();
    this.root.geometry.dispose();
    this.root.material.dispose();
  }
}

const WARM = new Color("#edc8a0");
