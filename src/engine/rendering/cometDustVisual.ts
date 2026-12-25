import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Camera,
  CanvasTexture,
  Color,
  Group,
  Points,
  PointsMaterial,
  Vector3,
} from "three/webgpu";
import { AU_KM } from "../../features/solar/solarUnits";
import { calculateCometDust } from "../../features/solar/cometDust";
import {
  getCometEphemerisCoverage,
  getCometState,
  isCometId,
} from "../../features/solar/cometEphemeris";
import { DustInterpolation } from "../../features/solar/dustInterpolation";
import { CometDustVolume } from "./cometDustVolume";

const DAY = 86_400_000;

/** Selected-comet display. Positions are propagated; opacity and particle sizes are illustrative. */
export class CometDustVisual {
  readonly root = new Group();
  private readonly geometry = new BufferGeometry();
  private readonly texture: CanvasTexture;
  private readonly core: PointsMaterial;
  private readonly points: Points;
  private readonly volume = new CometDustVolume();
  private interpolation: DustInterpolation | null = null;
  private objectId = "";
  private lastTime = NaN;
  private positions: Float32Array | null = null;

  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const context = canvas.getContext("2d")!;
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,0.65)");
    gradient.addColorStop(0.3, "rgba(255,255,255,0.2)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
    this.texture = new CanvasTexture(canvas);
    this.core = new PointsMaterial({
      color: new Color("#e9c9a0"),
      size: 0.25,
      map: this.texture,
      transparent: true,
      opacity: 0.8,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    this.geometry.setAttribute("position", new BufferAttribute(new Float32Array(2500 * 3), 3));
    this.points = new Points(this.geometry, this.core);
    this.points.frustumCulled = false;
    this.root.add(this.points, this.volume.root);
    this.root.visible = false;
  }

  update(
    id: string,
    timeMs: number,
    position: Vector3 | null,
    camera: Camera,
    visual: boolean,
    enabled: boolean,
    replay = false,
  ) {
    if (!enabled || !position || !isCometId(id)) {
      this.root.visible = false;
      return;
    }
    const state = getCometState(id, timeMs);
    if (!state) {
      this.root.visible = false;
      return;
    }
    const distanceAu = Math.hypot(...state.positionKm) / AU_KM;
    // An explicitly illustrative distance-based visibility, not a production-rate model.
    const visibility = Math.max(0, Math.min(1, (4 - distanceAu) / 1.5));
    if (visibility <= 0) {
      this.root.visible = false;
      return;
    }
    if (id !== this.objectId) {
      this.interpolation = new DustInterpolation((time) => calculateCometDust(id, time));
      this.objectId = id;
      this.lastTime = NaN;
    }
    if (timeMs !== this.lastTime) {
      const coverage = getCometEphemerisCoverage(id);
      this.positions = this.interpolation!.at(
        timeMs,
        5 * DAY,
        coverage.startTimeMs + 80 * DAY,
        coverage.endTimeMs,
      );
      this.lastTime = timeMs;
      if (this.positions) {
        const attribute = this.geometry.getAttribute("position") as BufferAttribute;
        attribute.array.set(this.positions);
        attribute.needsUpdate = true;
      }
    }
    if (!this.positions) {
      this.root.visible = false;
      return;
    }
    this.root.position.copy(position);
    this.root.scale.setScalar(replay ? 4 : 1);
    this.root.visible = true;
    this.points.visible = !visual;
    this.volume.root.visible = visual;
    this.core.size = replay ? 2 : 0.25;
    this.core.opacity = visibility * 0.8;
    if (visual) this.volume.update(this.positions, camera, replay ? 5 : 2, visibility * 0.07);
  }

  dispose() {
    this.root.removeFromParent();
    this.geometry.dispose();
    this.core.dispose();
    this.texture.dispose();
    this.volume.dispose();
  }
}
