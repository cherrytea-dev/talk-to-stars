import { expect, it } from "vitest";
import { ballisticStream, rochePotential, rocheSurface, rocheVolumeRadius } from "./rocheGeometry";
it.each([0.028, 0.067, 0.4])(
  "connects a critical Roche surface to the first disk intersection, q=%f",
  (q) => {
    const { path, l1, diskRadius } = ballisticStream(q);
    const scale = rocheSurface(q),
      volume = rocheVolumeRadius(q);
    const potential = rochePotential(q, l1, 0, 0);
    for (const [x, y, z] of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [0.6, 0.8, 0],
    ]) {
      const r = volume * scale(x, y, z);
      expect(rochePotential(q, x * r, y * r, z * r)).toBeCloseTo(potential, 8);
    }
    expect(path[0].x).toBeCloseTo(scale(1, 0, 0) * volume, 7);
    const end = path.at(-1)!;
    expect(Math.hypot(end.x - 1, end.z)).toBeCloseTo(diskRadius, 5);
    expect(end.z).toBeGreaterThan(0);
    expect(path.slice(0, -1).every((p) => Math.hypot(p.x - 1, p.z) > diskRadius)).toBe(true);
  },
);
