import {
  AdditiveBlending,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Vector3,
} from "three/webgpu";
import { attribute, color, mix, time, uv } from "three/tsl";
import { getStellarPosition, type StellarObject } from "../../features/stellar/stellarCatalog";
import { pulsarMarkerRhythm } from "../../features/neutron-stars/pulsarMarkerPolicy";
import { isStellarPointInFront, worldSizeForScreenPixels } from "../../features/stellar/stellarLod";

export interface PulsarMarkerState {
  position?: Vector3;
  opacity: number;
}

/** One draw call for the complete catalogue; no per-object glow, label or 3D body. */
export class PulsarCatalogueLayer {
  readonly mesh: InstancedMesh<PlaneGeometry, MeshBasicNodeMaterial>;
  visibleCount = 0;
  private readonly positions: Vector3[];
  private readonly weights: Float32Array;
  private readonly weightsAttribute: InstancedBufferAttribute;
  private readonly screenX: Float32Array;
  private readonly screenY: Float32Array;
  private readonly depths: Float64Array;

  constructor(readonly objects: readonly StellarObject[]) {
    this.positions = objects.map((o) => getStellarPosition(o));
    this.weights = new Float32Array(objects.length);
    this.weightsAttribute = new InstancedBufferAttribute(this.weights, 1);
    this.screenX = new Float32Array(objects.length);
    this.screenY = new Float32Array(objects.length);
    this.depths = new Float64Array(objects.length);
    const geometry = new PlaneGeometry(1, 1);
    const phase = new Float32Array(objects.length);
    const rate = new Float32Array(objects.length);
    const pulsed = new Float32Array(objects.length);
    objects.forEach((object, i) => {
      const rhythm = pulsarMarkerRhythm(object.id);
      phase[i] = rhythm.phase;
      rate[i] = rhythm.hertz;
      pulsed[i] = object.neutronStar?.periodSeconds != null ? 1 : 0;
    });
    geometry.setAttribute("pulsarPhase", new InstancedBufferAttribute(phase, 1));
    geometry.setAttribute("pulsarRate", new InstancedBufferAttribute(rate, 1));
    geometry.setAttribute("pulsarPulsed", new InstancedBufferAttribute(pulsed, 1));
    geometry.setAttribute("pulsarWeight", this.weightsAttribute);
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: AdditiveBlending,
      alphaTest: 0.002,
    });
    const pulse = time
      .mul(attribute("pulsarRate", "float"))
      .mul(Math.PI * 2)
      .add(attribute("pulsarPhase", "float"))
      .sin()
      .mul(0.5)
      .add(0.5)
      .pow(4)
      .mul(0.88)
      .add(0.12);
    const brightness = mix(0.5, pulse, attribute("pulsarPulsed", "float"));
    // A sampled Gaussian point spread has no flat circular core or separate halo.
    // Pad the quad so subpixel sources remain smooth while moving between pixels.
    const pointSpread = uv().sub(0.5).length().pow(2).mul(-40).exp();
    material.colorNode = color("#c1d5df");
    material.opacityNode = pointSpread
      .mul(brightness)
      .mul(attribute("pulsarWeight", "float"))
      .mul(0.5);
    this.mesh = new InstancedMesh(geometry, material, objects.length);
    this.mesh.name = "ATNF symbolic pulsar markers";
    this.mesh.userData.atlasOverlay = true;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  update(
    camera: PerspectiveCamera,
    origin: Vector3,
    width: number,
    height: number,
    visible: boolean,
    diameterPixels: number,
    resolve: (object: StellarObject) => PulsarMarkerState,
  ) {
    this.mesh.visible = visible;
    this.visibleCount = 0;
    if (!visible) return;
    camera.updateMatrixWorld();
    const local = new Vector3(),
      offset = new Vector3(),
      projected = new Vector3();
    const forward = new Vector3();
    camera.getWorldDirection(forward);
    const matrix = new Matrix4(),
      scale = new Vector3();
    this.objects.forEach((object, i) => {
      const state = resolve(object);
      local.copy(state.position ?? this.positions[i]).sub(origin);
      offset.copy(local).sub(camera.position);
      const depth = offset.dot(forward);
      projected.copy(local).project(camera);
      const weight =
        isStellarPointInFront(depth, camera.near) &&
        depth < camera.far &&
        Math.abs(projected.x) <= 1.01 &&
        Math.abs(projected.y) <= 1.01
          ? state.opacity
          : 0;
      this.weights[i] = weight;
      this.depths[i] = depth;
      if (weight <= 0) {
        matrix.makeScale(0, 0, 0);
      } else {
        this.visibleCount++;
        const size = worldSizeForScreenPixels(depth, camera.fov, height, diameterPixels * 4);
        scale.set(size, size, size);
        matrix.compose(local, camera.quaternion, scale);
        this.screenX[i] = (projected.x * 0.5 + 0.5) * width;
        this.screenY[i] = (0.5 - projected.y * 0.5) * height;
      }
      this.mesh.setMatrixAt(i, matrix);
    });
    this.weightsAttribute.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  forEachNear(
    x: number,
    y: number,
    radius: number,
    visit: (object: StellarObject, distance: number, position: Vector3) => void,
  ) {
    if (!this.mesh.visible) return;
    this.objects.forEach((object, i) => {
      if (this.weights[i] < 0.1) return;
      const distance = Math.hypot(this.screenX[i] - x, this.screenY[i] - y);
      if (distance > radius) return;
      const matrix = new Matrix4();
      this.mesh.getMatrixAt(i, matrix);
      visit(object, distance, new Vector3().setFromMatrixPosition(matrix));
    });
  }

  pick(x: number, y: number): StellarObject | undefined {
    if (!this.mesh.visible) return undefined;
    let distance = 64,
      depth = Infinity;
    let selected: StellarObject | undefined;
    this.objects.forEach((object, i) => {
      if (this.weights[i] < 0.1) return;
      const d = (this.screenX[i] - x) ** 2 + (this.screenY[i] - y) ** 2;
      if (d < distance || (d === distance && this.depths[i] < depth)) {
        distance = d;
        depth = this.depths[i];
        selected = object;
      }
    });
    return selected;
  }
}
