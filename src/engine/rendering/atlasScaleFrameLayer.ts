import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  LineBasicNodeMaterial,
  LineSegments,
  type PerspectiveCamera,
  type Sprite,
  type SpriteMaterial,
  Vector3,
} from "three/webgpu";

import { applyLocalObjectPrecision } from "./localObjectPrecision";
import { createAtlasLabelSprite } from "./atlasLabelSprite";

export interface AtlasScaleFrameRenderSpec {
  anchor: Vector3;
  label: string;
  opacity: number;
  size: number;
  tone: "primary" | "secondary";
}

interface AtlasScaleFrameVisual {
  label: Sprite;
  labelText: string;
  lines: LineSegments<BufferGeometry, LineBasicNodeMaterial>;
  root: Group;
}

const MAX_VISIBLE_FRAMES = 2;
const CORNER_LENGTH = 0.26;
const PRIMARY_COLOR = new Color("#7fe7ff");
const SECONDARY_COLOR = new Color("#b2bdff");

export class AtlasScaleFrameLayer {
  readonly root = new Group();
  private readonly visuals: AtlasScaleFrameVisual[];

  constructor() {
    const geometry = createCornerFrameGeometry();
    this.visuals = Array.from({ length: MAX_VISIBLE_FRAMES }, () =>
      createScaleFrameVisual(geometry),
    );
    this.root.add(...this.visuals.map((visual) => visual.root));
  }

  update(
    specs: readonly AtlasScaleFrameRenderSpec[],
    camera: PerspectiveCamera,
    originOffset: Vector3,
    viewportHeightPixels: number,
  ) {
    const cameraUp = camera.up.clone().applyQuaternion(camera.quaternion).normalize();
    const cameraRight = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion).normalize();

    for (let index = 0; index < this.visuals.length; index += 1) {
      const visual = this.visuals[index];
      const spec = specs[index];
      if (!spec || spec.opacity <= 0.01 || spec.size <= 0) {
        visual.root.visible = false;
        continue;
      }

      visual.root.visible = true;
      visual.root.position.copy(spec.anchor).sub(originOffset);
      visual.lines.scale.setScalar(spec.size);
      const color = spec.tone === "secondary" ? SECONDARY_COLOR : PRIMARY_COLOR;
      visual.lines.material.color.copy(color);
      visual.lines.material.opacity = spec.opacity * 0.72;

      if (visual.labelText !== spec.label) replaceLabel(visual, spec.label);
      const labelMaterial = visual.label.material as SpriteMaterial;
      labelMaterial.color.copy(color);
      labelMaterial.opacity = spec.opacity * 0.64;
      const distance = Math.max(camera.position.distanceTo(visual.root.position), camera.near);
      const labelHeight = worldSizeForPixels(distance, camera.fov, viewportHeightPixels, 11);
      const labelAspect = (visual.label.userData.labelAspect as number | undefined) ?? 0.2;
      visual.label.scale.set(labelHeight / labelAspect, labelHeight, 1);
      visual.label.position
        .copy(cameraUp)
        .multiplyScalar(-spec.size * 0.64)
        .addScaledVector(cameraRight, -spec.size * 0.08);
    }
  }
}

function createScaleFrameVisual(geometry: BufferGeometry): AtlasScaleFrameVisual {
  const root = new Group();
  const lines = new LineSegments(
    geometry,
    applyLocalObjectPrecision(
      new LineBasicNodeMaterial({
        color: PRIMARY_COLOR,
        transparent: true,
        opacity: 0,
        // The ruler occupies world space: nearer surfaces hide its rear edges.
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
      }),
    ),
  );
  lines.frustumCulled = false;
  lines.renderOrder = 5;
  const label = createAtlasLabelSprite("");
  root.add(lines, label);
  return { label, labelText: "", lines, root };
}

function createCornerFrameGeometry() {
  const positions: number[] = [];
  for (const x of [-0.5, 0.5]) {
    for (const y of [-0.5, 0.5]) {
      for (const z of [-0.5, 0.5]) {
        const inwardX = x > 0 ? x - CORNER_LENGTH : x + CORNER_LENGTH;
        const inwardY = y > 0 ? y - CORNER_LENGTH : y + CORNER_LENGTH;
        const inwardZ = z > 0 ? z - CORNER_LENGTH : z + CORNER_LENGTH;
        positions.push(x, y, z, inwardX, y, z, x, y, z, x, inwardY, z, x, y, z, x, y, inwardZ);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  return geometry;
}

function replaceLabel(visual: AtlasScaleFrameVisual, text: string) {
  visual.root.remove(visual.label);
  const material = visual.label.material as SpriteMaterial;
  material.map?.dispose();
  material.dispose();
  visual.label = createAtlasLabelSprite(text);
  visual.labelText = text;
  visual.root.add(visual.label);
}

function worldSizeForPixels(
  distance: number,
  verticalFieldOfViewDegrees: number,
  viewportHeightPixels: number,
  pixels: number,
) {
  if (viewportHeightPixels <= 0 || distance <= 0) return 1;
  return (
    (distance * 2 * Math.tan((verticalFieldOfViewDegrees * Math.PI) / 360) * pixels) /
    viewportHeightPixels
  );
}
