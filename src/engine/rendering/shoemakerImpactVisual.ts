import {
  AdditiveBlending,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from "three/webgpu";
import {
  fragmentPosition,
  julianToTimeMs,
  JUPITER_IMPACT_RADIUS_KM,
  SHOEMAKER_FRAGMENTS,
} from "../../features/solar/shoemakerLevy9";

/** Jupiter-relative, illustrative markers and flashes over Horizons fragment paths. */
export class ShoemakerImpactVisual {
  readonly root = new Group();
  private readonly geometry = new SphereGeometry(0.055, 12, 8);
  private readonly material = new MeshBasicMaterial({ color: "#f6dfbd" });
  private readonly texture: CanvasTexture;
  private readonly fragments;

  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.2, "rgba(255,203,121,0.8)");
    gradient.addColorStop(1, "rgba(255,130,40,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    this.texture = new CanvasTexture(canvas);
    this.fragments = SHOEMAKER_FRAGMENTS.map((record) => {
      const marker = new Mesh(this.geometry, this.material);
      const flash = new Sprite(
        new SpriteMaterial({
          map: this.texture,
          color: "#ffca91",
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
        }),
      );
      const p = record.impact.positionKm;
      flash.position.set(p[0], p[2], -p[1]).multiplyScalar(1.015 / JUPITER_IMPACT_RADIUS_KM);
      this.root.add(marker, flash);
      return { record, marker, flash };
    });
    this.root.visible = false;
  }

  update(timeMs: number, position: Vector3 | null, radius: number, enabled: boolean) {
    this.root.visible = enabled && Boolean(position);
    if (!this.root.visible || !position) return;
    this.root.position.copy(position);
    this.root.scale.setScalar(radius);
    for (const { record, marker, flash } of this.fragments) {
      const point = fragmentPosition(record, timeMs);
      marker.visible = Boolean(point);
      if (point)
        marker.position.set(point[0], point[2], -point[1]).divideScalar(JUPITER_IMPACT_RADIUS_KM);
      const age = timeMs - julianToTimeMs(record.impact.jdTdb);
      flash.visible = age >= -1 && age < 4 * 3_600_000;
      if (flash.visible) {
        const fraction = Math.max(0, age / (4 * 3_600_000));
        flash.material.opacity = (1 - fraction) * 0.85;
        flash.scale.setScalar(0.35 + fraction * 0.6);
      }
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    for (const { flash } of this.fragments) flash.material.dispose();
    this.texture.dispose();
  }
}
