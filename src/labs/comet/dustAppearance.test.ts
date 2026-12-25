import { BufferAttribute, BufferGeometry, Points, PointsMaterial } from "three";
import { describe, expect, it } from "vitest";
import { applyDustAppearance } from "./dustAppearance";
import { makeDustSnapshot } from "./dustModel";

describe("dust display modes", () => {
  it("keeps the calculated positions shared while changing the rendering", () => {
    const positions = makeDustSnapshot(0, 100);
    const geometry = new BufferGeometry().setAttribute(
      "position",
      new BufferAttribute(positions, 3),
    );
    const core = new Points(geometry, new PointsMaterial());
    const haze = new Points(geometry, new PointsMaterial());
    const before = Array.from(positions);
    applyDustAppearance(core.material, haze.material, "visual", 0.8);
    expect(haze.material.opacity).toBeGreaterThan(0);
    const visualSize = core.material.size;
    applyDustAppearance(core.material, haze.material, "scientific", 0.8);
    expect(haze.material.opacity).toBe(0);
    expect(core.material.size).toBeLessThan(visualSize);
    expect(haze.geometry).toBe(core.geometry);
    expect(core.geometry.getAttribute("position").array).toEqual(positions);
    expect(Array.from(positions)).toEqual(before);
    applyDustAppearance(core.material, haze.material, "visual", 0);
    expect(core.material.opacity).toBe(0);
    expect(haze.material.opacity).toBe(0);
    geometry.dispose();
    core.material.dispose();
    haze.material.dispose();
  });
});
