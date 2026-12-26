import {
  Raycaster,
  Vector2,
  Vector3,
  type Mesh,
  type PerspectiveCamera,
  type Sprite,
} from "three/webgpu";
import type { StellarObject } from "../../features/stellar/stellarCatalog";
import { enablePickProxyRaycasting } from "./pickProxyLayers";

export interface TouchTarget {
  id: string;
  stellarPreview?: StellarObject;
}

interface Candidate {
  target: TouchTarget;
  position: Vector3;
  distance: number;
  depth: number;
}

export const TOUCH_RADIUS = 24;

// Work in CSS pixels. Never inflate physical meshes or change mouse raycasting.
export class TouchPicker {
  private readonly ray = new Raycaster();
  private readonly candidates: Candidate[] = [];
  private readonly projected = new Vector3();
  private readonly units: number;
  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly rect: Pick<DOMRect, "width" | "height">,
    private readonly x: number,
    private readonly y: number,
    private readonly radius: number,
    private readonly surfaces: Map<Mesh, string>,
  ) {
    enablePickProxyRaycasting(this.ray);
    this.units = (2 * Math.tan((camera.fov * Math.PI) / 360)) / rect.height;
    this.ray.setFromCamera(
      new Vector2((x * 2) / rect.width - 1, 1 - (y * 2) / rect.height),
      camera,
    );
  }

  private distance(position: Vector3, label?: Sprite) {
    const p = this.projected.copy(position).project(this.camera);
    if (p.z < -1 || p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return Infinity;
    const dx = Math.abs(((p.x + 1) * this.rect.width) / 2 - this.x);
    const dy = Math.abs(((1 - p.y) * this.rect.height) / 2 - this.y);
    if (!label) return Math.hypot(dx, dy);
    const depth = -p.copy(position).applyMatrix4(this.camera.matrixWorldInverse).z;
    const scale = 0.5 / (this.units * depth);
    return Math.hypot(
      Math.max(0, dx - label.scale.x * scale),
      Math.max(0, dy - label.scale.y * scale),
    );
  }

  add(target: TouchTarget, position: Vector3, distance = this.distance(position)) {
    if (distance <= this.radius)
      this.candidates.push({
        target,
        position: position.clone(),
        distance,
        depth: position.distanceTo(this.camera.position),
      });
  }

  resolve(proxies: Mesh[], labels: WeakMap<Mesh, Sprite>) {
    const surfaces = [...this.surfaces.keys()];
    const direct = this.ray.intersectObjects(surfaces, false)[0];
    const directId = direct && this.surfaces.get(direct.object as Mesh);
    const position = new Vector3();
    const labelPosition = new Vector3();
    for (const proxy of proxies) {
      const id = proxy.userData.objectId;
      if (!id || !proxy.visible) continue;
      position.setFromMatrixPosition(proxy.matrixWorld);
      let distance = this.distance(position);
      const label = labels.get(proxy);
      if (label?.visible && label.material.opacity > 0) {
        const d = this.distance(labelPosition.setFromMatrixPosition(label.matrixWorld), label);
        if (d <= 6) distance = Math.min(distance, d);
      }
      this.add({ id }, position, distance);
    }
    // Keep direct hits on extended objects whose centre is outside the aperture,
    // subject to the same visibility test as the centre and label candidates.
    if (!directId && !this.candidates.length) {
      const proxy = this.ray.intersectObjects(
        proxies.filter((p) => p.visible),
        false,
      )[0]?.object;
      if (proxy?.userData.objectId) {
        this.add(
          { id: proxy.userData.objectId },
          position.setFromMatrixPosition(proxy.matrixWorld),
          0,
        );
      }
    }
    const result = new Map<string, TouchTarget>();
    if (directId) result.set(directId, { id: directId });
    // A proxy can be larger than its body. Check each shortlisted centre against
    // the opaque surfaces along its own line of sight, not the finger's ray.
    this.candidates.sort((a, b) => a.distance - b.distance || a.depth - b.depth);
    for (const { target, position: point, depth } of this.candidates) {
      if (result.has(target.id)) continue;
      this.ray.set(
        this.camera.position,
        position.copy(point).sub(this.camera.position).normalize(),
      );
      const hit = this.ray.intersectObjects(surfaces, false)[0];
      if (hit && hit.distance < depth && this.surfaces.get(hit.object as Mesh) !== target.id)
        continue;
      result.set(target.id, target);
      if (result.size >= 6) break;
    }
    return [...result.values()];
  }
}

export function cycleTouchTarget(
  targets: TouchTarget[],
  previous: { x: number; y: number; id: string } | undefined,
  x: number,
  y: number,
) {
  const index =
    previous && Math.hypot(previous.x - x, previous.y - y) <= 12
      ? targets.findIndex((target) => target.id === previous.id)
      : -1;
  return targets[index + 1] ?? targets[0];
}
