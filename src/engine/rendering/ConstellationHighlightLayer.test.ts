import { describe, expect, it, vi } from "vitest";
import { PerspectiveCamera, Sprite, SpriteMaterial, Texture, Vector3 } from "three/webgpu";
import { CONSTELLATION_SKY_FIGURES } from "../../features/cosmos/constellationSkyFigures";
import { ConstellationHighlightLayer } from "./ConstellationHighlightLayer";

function fixture() {
  const texture = new Texture();
  const layer = new ConstellationHighlightLayer(texture, (name) => {
    const label = new Sprite(new SpriteMaterial({ map: new Texture() }));
    label.name = name;
    label.userData.labelAspect = 0.3;
    return label;
  });
  const camera = new PerspectiveCamera(95, 1.5, 0.001, 1000);
  const positions = new Map<string, Vector3>();
  for (const figure of CONSTELLATION_SKY_FIGURES)
    for (const id of figure.segments.flat())
      if (!positions.has(id))
        positions.set(id, new Vector3(((positions.size % 5) - 2) * 0.4, 0, -10));
  const update = (
    now: number,
    origin = new Vector3(),
    width = 1200,
    height = 800,
    priority?: string,
  ) =>
    layer.update(
      camera,
      origin,
      width,
      height,
      (id) => positions.get(id)!.clone().add(origin),
      now,
      priority,
    );
  return { layer, texture, update, camera };
}
describe("temporary constellation sky highlight", () => {
  it("illuminates and names exactly the selected figure's endpoints and lines", () => {
    const { layer, update } = fixture();
    layer.setFigure("constellation-ori", 0);
    const figure = CONSTELLATION_SKY_FIGURES.find((f) => f.id === "Ori")!;
    expect(layer.stars.map((s) => s.id)).toEqual([...new Set(figure.segments.flat())]);
    expect(layer.stars).toHaveLength(19);
    expect(layer.lines.geometry.getAttribute("position").count).toBe(figure.segments.length * 2);
    expect(layer.stars.some((s) => s.label.name === "Betelgeuse")).toBe(true);
    update(0);
    expect(layer.lines.material.opacity).toBe(0);
    update(250);
    expect(layer.lines.material.opacity).toBeCloseTo(0.49);
    update(1000);
    expect(layer.lines.material.opacity).toBeCloseTo(0.98);
    expect(layer.stars.every((s) => s.halo.visible && s.label.visible)).toBe(true);
    for (const { halo, label } of layer.stars)
      for (const material of [halo.material, label.material, layer.lines.material]) {
        expect(material.depthTest).toBe(true);
        expect(material.depthWrite).toBe(false);
      }
    layer.dispose();
  });
  it("separates star-name rectangles in a crowded projected figure", () => {
    const { layer, camera, update } = fixture();
    layer.setFigure("constellation-ori", 0);
    update(1000);
    const boxes = layer.stars.map(({ label }) => {
      const projected = label.position.clone().project(camera);
      const depth = -label.position.clone().applyMatrix4(camera.matrixWorldInverse).z;
      return {
        x: projected.x * 600,
        y: projected.y * 400,
        width: ((label.scale.x * camera.projectionMatrix.elements[0]) / depth) * 600,
        height: ((label.scale.y * camera.projectionMatrix.elements[5]) / depth) * 400,
      };
    });
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i],
          b = boxes[j];
        expect(
          Math.abs(a.x - b.x) >= (a.width + b.width) / 2 ||
            Math.abs(a.y - b.y) >= (a.height + b.height) / 2,
        ).toBe(true);
      }
    layer.dispose();
  });

  it("keeps annotation footprints stable when the floating origin rebases", () => {
    const { layer, update } = fixture();
    layer.setFigure("constellation-ori", 0);
    update(1000);
    const size = layer.stars[0].halo.scale.x;
    update(1000, new Vector3(1000, 2000, 3000));
    expect(layer.stars[0].halo.scale.x).toBeCloseTo(size);
    expect(layer.stars[0].label.visible).toBe(true);
    layer.dispose();
  });

  it("fades crowded labels while keeping the priority star anchored and legible", () => {
    const { layer, update } = fixture();
    layer.setFigure("constellation-ori", 0);
    const priority = layer.stars.at(-1)!;
    update(500);
    const visibleBefore = layer.stars.filter(({ label }) => label.visible).length;
    update(580, new Vector3(), 100, 92, priority.id);
    expect(layer.stars.some((star) => star.labelWeight > 0 && star.labelWeight < 1)).toBe(true);
    update(760, new Vector3(), 100, 92, priority.id);
    const visibleDuring = layer.stars.filter(({ label }) => label.visible).length;
    expect(priority.label.material.opacity).toBe(1);
    expect(visibleDuring).toBeLessThan(visibleBefore);
    update(1_000);
    expect(layer.stars.filter(({ label }) => label.visible)).toHaveLength(visibleBefore);
    layer.dispose();
  });
  it("replaces and clears an annotation, disposing owned labels but preserving the shared halo texture", () => {
    const { layer, texture, update } = fixture();
    const disposeTexture = vi.spyOn(texture, "dispose");
    layer.setFigure("constellation-ori", 0);
    const oldLabels = layer.stars.map((s) => vi.spyOn(s.label.material, "dispose"));
    layer.setFigure("constellation-uma", 10);
    expect(layer.stars).toHaveLength(18);
    expect(oldLabels.every((dispose) => dispose.mock.calls.length === 1)).toBe(true);
    update(1000);
    layer.setFigure(null);
    expect(layer.activeId).toBeNull();
    expect(layer.root.visible).toBe(false);
    expect(layer.stars).toHaveLength(0);
    expect(layer.lines.material.opacity).toBe(0);
    layer.dispose();
    expect(disposeTexture).not.toHaveBeenCalled();
    expect(() => layer.setFigure("invented-constellation")).toThrow("Unknown constellation");
  });
});
