import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  PerspectiveCamera,
  Sprite,
  SpriteMaterial,
  Texture,
  Vector3,
} from "three/webgpu";
import {
  CONSTELLATION_NAVIGATION_TARGETS_BY_ID,
  CONSTELLATION_SKY_FIGURES,
  CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID,
} from "../../features/cosmos/constellationSkyFigures";
import { CONSTELLATION_DEPTH_POLICY } from "./constellationDepthPolicy";

const LABEL_HEIGHT = 18;

interface FigureStar {
  id: string;
  halo: Sprite;
  label: Sprite;
  width: number;
  candidateOffsets: readonly (readonly [number, number])[];
  offset?: readonly [number, number];
  labelWeight: number;
}

/** A temporary chart annotation. Canonical stellar surfaces and spectral colours stay untouched. */
export class ConstellationHighlightLayer {
  readonly root = new Group();
  readonly lines = new LineSegments(
    new BufferGeometry(),
    new LineBasicMaterial({
      color: "#a4f3ff",
      transparent: true,
      opacity: 0,
      toneMapped: false,
      ...CONSTELLATION_DEPTH_POLICY,
    }),
  );
  readonly stars: FigureStar[] = [];
  activeId: string | null = null;
  private segments: readonly (readonly [string, string])[] = [];
  private startedAt = 0;
  private lastUpdate = 0;
  private readonly haloMaterial: SpriteMaterial;

  constructor(
    haloTexture: Texture,
    private readonly createLabel: (name: string) => Sprite,
  ) {
    this.root.name = "constellation-highlight";
    this.root.visible = false;
    this.lines.frustumCulled = false;
    this.lines.renderOrder = -6;
    this.root.add(this.lines);
    this.haloMaterial = new SpriteMaterial({
      map: haloTexture,
      color: new Color("#b8efff"),
      transparent: true,
      blending: AdditiveBlending,
      toneMapped: false,
      ...CONSTELLATION_DEPTH_POLICY,
    });
  }

  setFigure(targetId: string | null, now = performance.now()) {
    const target = targetId ? CONSTELLATION_NAVIGATION_TARGETS_BY_ID.get(targetId) : undefined;
    const figure = target && CONSTELLATION_SKY_FIGURES.find((f) => f.id === target.figureId);
    if (targetId && !figure) throw new Error("Unknown constellation highlight.");
    this.clear();
    if (!figure) return;
    this.activeId = targetId;
    this.startedAt = now;
    this.lastUpdate = now;
    this.segments = figure.segments;
    this.lines.geometry.dispose();
    this.lines.geometry = new BufferGeometry();
    this.lines.geometry.setAttribute(
      "position",
      new Float32BufferAttribute(new Float32Array(this.segments.length * 6), 3),
    );
    for (const id of new Set(figure.segments.flat())) {
      const star = CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.get(id)!;
      const halo = new Sprite(this.haloMaterial);
      halo.renderOrder = -5;
      const label = this.createLabel(star.name);
      Object.assign(label.material, CONSTELLATION_DEPTH_POLICY);
      label.renderOrder = -4;
      const width = LABEL_HEIGHT / Number(label.userData.labelAspect ?? 0.25);
      const shift = width / 2 + 12;
      const candidateOffsets = Array.from({ length: 6 }, (_, row) => 18 + row * 24)
        .flatMap<readonly [number, number]>((dy) => [
          [0, -dy], [0, dy], [shift, -dy], [-shift, -dy], [shift, dy], [-shift, dy],
        ])
        .sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
      this.stars.push({ id, halo, label, width, candidateOffsets, labelWeight: 0 });
      this.root.add(halo, label);
    }
    this.root.visible = true;
  }

  clear() {
    for (const { halo, label } of this.stars) {
      halo.removeFromParent();
      label.removeFromParent();
      label.material.map?.dispose();
      label.material.dispose();
    }
    this.stars.length = 0;
    this.activeId = null;
    this.segments = [];
    this.root.visible = false;
    this.lines.material.opacity = this.haloMaterial.opacity = 0;
  }

  update(
    camera: PerspectiveCamera,
    origin: Vector3,
    viewportWidth: number,
    viewportHeight: number,
    positionFor: (id: string) => Vector3,
    now = performance.now(),
    priorityId?: string | null,
  ) {
    if (!this.activeId) return;
    camera.updateMatrixWorld();
    const fade = Math.min(1, Math.max(0, (now - this.startedAt) / 500));
    const fadeStep = Math.min(1, Math.max(0, (now - this.lastUpdate) / 160));
    this.lastUpdate = now;
    this.lines.material.opacity = 0.98 * fade;
    this.haloMaterial.opacity = 0.85 * fade;
    const attribute = this.lines.geometry.getAttribute("position");
    this.segments.forEach(([from, to], index) => {
      const a = positionFor(from),
        b = positionFor(to);
      attribute.setXYZ(index * 2, a.x, a.y, a.z);
      attribute.setXYZ(index * 2 + 1, b.x, b.y, b.z);
    });
    attribute.needsUpdate = true;
    const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const occupied: { x: number; y: number; width: number }[] = [];
    const priority = priorityId ? this.stars.find((star) => star.id === priorityId) : undefined;
    const ordered = priority
      ? [priority, ...this.stars.filter((star) => star !== priority)]
      : this.stars;
    for (const star of ordered) {
      const { id, halo, label, width, candidateOffsets } = star;
      const position = positionFor(id);
      const local = position.clone().sub(origin);
      const depth = -local.clone().applyMatrix4(camera.matrixWorldInverse).z;
      const unitsPerPixel =
        (2 * Math.max(depth, 0) * Math.tan((camera.fov * Math.PI) / 360)) /
        Math.max(1, viewportHeight);
      const projected = local.project(camera);
      const onScreen = depth > 0 && Math.abs(projected.x) < 1.05 && Math.abs(projected.y) < 1.05;
      halo.position.copy(position);
      halo.scale.setScalar(unitsPerPixel * 22);
      halo.visible = onScreen;
      const height = LABEL_HEIGHT;
      const x = ((projected.x + 1) * viewportWidth) / 2;
      const y = ((1 - projected.y) * viewportHeight) / 2;
      // Place names near their own stars, moving dense figure labels into spare rows.
      const fits = ([dx, dy]: readonly number[]) => {
        const centreX = x + dx;
        const centreY = y + dy;
        const margin = star.labelWeight > 0.5 ? 2 : 5;
        return (
          centreX >= width / 2 &&
          centreX <= viewportWidth - width / 2 &&
          centreY >= height / 2 &&
          centreY <= viewportHeight - height / 2 &&
          occupied.every(
            (r) =>
              Math.abs(centreX - r.x) > (width + r.width) / 2 + margin ||
              Math.abs(centreY - r.y) > height + margin,
          )
        );
      };
      const slot =
        onScreen && (star.offset && fits(star.offset) ? star.offset : candidateOffsets.find(fits));
      if (slot) star.offset = slot;
      const [dx, dy] = star.offset ?? [0, -18];
      if (slot) occupied.push({ x: x + dx, y: y + dy, width });
      star.labelWeight = slot
        ? Math.min(1, star.labelWeight + fadeStep)
        : Math.max(0, star.labelWeight - fadeStep);
      label.visible = onScreen && star.labelWeight > 0;
      label.material.opacity = fade * star.labelWeight;
      label.position
        .copy(position)
        .addScaledVector(up, -dy * unitsPerPixel)
        .addScaledVector(right, dx * unitsPerPixel);
      label.scale.set(width * unitsPerPixel, height * unitsPerPixel, 1);
    }
  }

  dispose() {
    this.clear();
    this.root.removeFromParent();
    this.lines.geometry.dispose();
    this.lines.material.dispose();
    this.haloMaterial.dispose(); // The halo texture belongs to the shared stellar cache.
  }
}
