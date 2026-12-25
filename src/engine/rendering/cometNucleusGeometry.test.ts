import { describe, expect, it } from "vitest";
import { createGenericCometNucleusGeometry } from "./cometNucleusGeometry";

describe("generic comet nucleus", () => {
  it("creates a finite, asymmetric small-body shape with surface normals", () => {
    const geometry = createGenericCometNucleusGeometry();
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox!;
    const positions = geometry.getAttribute("position");
    const normals = geometry.getAttribute("normal");
    const width = bounds.max.x - bounds.min.x;
    const height = bounds.max.y - bounds.min.y;
    expect(width).toBeGreaterThan(height * 1.15);
    expect(bounds.max.x).not.toBeCloseTo(-bounds.min.x, 3);
    expect(normals.count).toBe(positions.count);
    for (let i = 0; i < positions.count; i++) {
      expect(Number.isFinite(positions.getX(i) + positions.getY(i) + positions.getZ(i))).toBe(true);
      expect(Number.isFinite(normals.getX(i) + normals.getY(i) + normals.getZ(i))).toBe(true);
    }
    geometry.dispose();
  });
});
