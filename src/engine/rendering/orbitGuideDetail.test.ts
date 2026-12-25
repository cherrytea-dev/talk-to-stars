import { expect, it } from "vitest";
import { Vector3 } from "three/webgpu";
import { calculateOrbitOffsetsById } from "../../features/solar/jplApproximate";
import { SOLAR_OBJECTS_BY_ID } from "../../features/solar/solarCatalog";
import { getDisplayOrbitGuide } from "../../features/solar/solarScale";
import { createOrbitGuideGeometry, getCometOrbitGuideDrawRange, getOrbitGuideDrawRange } from "./orbitGuideDetail";

it("keeps every sample of a comet's time-varying arc", () => {
  const path = calculateOrbitOffsetsById("hale-bopp", new Date("1997-04-01"), 2048);
  const geometry = createOrbitGuideGeometry(path.map(([x, y, z]) => new Vector3(x, y, z)));
  const range = getCometOrbitGuideDrawRange(2048);
  expect(range.count).toBe(4096);
  expect(geometry.index!.getX(range.start)).toBe(0);
  expect(geometry.index!.getX(range.start + range.count - 1)).toBe(2048);
  geometry.dispose();
});

for (const mode of ["overview", "true"] as const) {
  for (const id of ["moon", "io", "europa", "ganymede"] as const) {
    it(`uses the same model endpoints at each detail tier for ${id} in ${mode}`, () => {
      const object = SOLAR_OBJECTS_BY_ID.get(id)!;
      const model = calculateOrbitOffsetsById(id, new Date("2026-03-01T00:00:00Z"), 512);
      const { points } = getDisplayOrbitGuide(object, mode, model, () => undefined);
      const guide = createOrbitGuideGeometry(points);
      const radius = Math.max(...points.map((point) => point.length()));
      const far = getOrbitGuideDrawRange(512, radius, radius * 100, 500);
      const middle = getOrbitGuideDrawRange(512, radius, radius * 1.1, 500);
      const near = getOrbitGuideDrawRange(512, radius, radius * 0.9, 500);
      expect(far.count).toBe(64);
      expect(middle.count).toBeGreaterThan(far.count);
      expect(middle.count).toBeLessThan(near.count);
      expect(near.count).toBe(1024);
      for (const range of [far, middle, near]) {
        expect(guide.index!.getX(range.start)).toBe(0);
        expect(guide.index!.getX(range.start + range.count - 1)).toBe(512);
      }
      guide.dispose();
    });
  }
}
