import { describe, expect, it } from "vitest";

import {
  createGalaxyOpticalMedium,
  createGalaxyParameters,
  generateProceduralGalaxy,
  sampleProceduralGalaxy,
  type ProceduralGalaxyMorphology,
} from "./proceduralGalaxyModel";

const morphologies: ProceduralGalaxyMorphology[] = [
  "spiral",
  "barred-spiral",
  "lenticular",
  "elliptical",
  "irregular",
];
const alphaSum = (data: Uint8Array) =>
  data.reduce((sum, value, index) => sum + (index % 4 === 3 ? value : 0), 0);

describe("source-independent galaxy generator", () => {
  it.each(morphologies)("generates reproducible light and optical media for %s", (morphology) => {
    const profile = createGalaxyParameters(morphology, 12345);
    const model = generateProceduralGalaxy(profile, { sampleCount: 1024, resolution: 16 });
    expect(generateProceduralGalaxy(profile, { sampleCount: 1024, resolution: 16 })).toEqual(model);
    expect(model.samples.positions.length / 3).toBe(1024);
    expect(model.medium.emissive).toHaveLength(
      model.medium.width * model.medium.height * model.medium.depth * 4,
    );
    expect(alphaSum(model.medium.emissive)).toBeGreaterThan(0);
    expect(alphaSum(model.medium.occlusive) > 0).toBe(morphology !== "elliptical");
  });

  it("keeps irregular/elliptical thickness distinct and confines the optical field inside the box", () => {
    for (const morphology of morphologies) {
      const { medium } = generateProceduralGalaxy(createGalaxyParameters(morphology, 7), {
        sampleCount: 1024,
        resolution: 16,
      });
      expect(medium.depthRatio).toBe(
        morphology === "elliptical" ? 1 : morphology === "irregular" ? 0.64 : 0.4,
      );
      for (let z = 0; z < medium.depth; z++)
        for (let y = 0; y < medium.height; y++)
          for (let x = 0; x < medium.width; x++) {
            if (
              x !== 0 &&
              x !== medium.width - 1 &&
              y !== 0 &&
              y !== medium.height - 1 &&
              z !== 0 &&
              z !== medium.depth - 1
            )
              continue;
            const offset = ((z * medium.height + y) * medium.width + x) * 4 + 3;
            expect(medium.emissive[offset]).toBe(0);
            expect(medium.occlusive[offset]).toBe(0);
          }
    }
  });

  it("produces an oriented bar rather than treating barred spirals as circular bulges", () => {
    const profile = createGalaxyParameters("barred-spiral", 42, {
      bulgeFraction: 0,
      barFraction: 0.8,
      barAngleDegrees: 0,
    });
    const samples = sampleProceduralGalaxy(profile, 4096);
    let xx = 0,
      yy = 0,
      count = 0;
    for (let index = 0; index < samples.components.length; index++)
      if (samples.components[index] === 3) {
        xx += samples.positions[index * 3] ** 2;
        yy += samples.positions[index * 3 + 1] ** 2;
        count++;
      }
    expect(count).toBeGreaterThan(3000);
    expect(xx / yy).toBeGreaterThan(10);
  });

  it("supports dust-free models without mutating light samples or creating catalogue objects", () => {
    const profile = createGalaxyParameters("spiral", 8, { dustStrength: 0 });
    const samples = sampleProceduralGalaxy(profile, 512);
    const positions = samples.positions.slice();
    const medium = createGalaxyOpticalMedium(profile, samples, 16);
    expect(alphaSum(medium.occlusive)).toBe(0);
    expect(samples.positions).toEqual(positions);
    expect("objects" in samples).toBe(false);
    expect(
      alphaSum(
        generateProceduralGalaxy(profile, { sampleCount: 0, resolution: 16 }).medium.emissive,
      ),
    ).toBe(0);
  });

  it.each([7, 42, 12345, 1486366563])(
    "keeps irregular complexes asymmetric inside the host's measured ellipse (seed %s)",
    (seed) => {
      const profile = createGalaxyParameters("irregular", seed, {
        bulgeFraction: 0,
        minorAxisRatio: 0.55,
        depthAxisRatio: 0.8,
      });
      const samples = sampleProceduralGalaxy(profile);
      expect(sampleProceduralGalaxy(profile, 512).positions).toEqual(
        samples.positions.subarray(0, 1536),
      );
      let xx = 0,
        yy = 0,
        xy = 0,
        xSum = 0,
        ySum = 0,
        youngCount = 0,
        boundaryCount = 0;
      // Opposite projected cells should differ for a clumpy, lopsided population.
      const cells = new Float64Array(20 * 20);
      for (let i = 0; i < samples.components.length; i++) {
        const [x, y, z] = samples.positions.subarray(i * 3, i * 3 + 3);
        xx += x * x;
        yy += y * y;
        xy += x * y;
        xSum += x;
        ySum += y;
        youngCount += Number(samples.components[i] === 2);
        const radius = Math.hypot(x, y / 0.55, z / 0.8);
        expect(radius).toBeLessThan(0.481);
        if (radius > 0.45) boundaryCount++;
        const cx = Math.min(19, Math.max(0, Math.floor((x + 0.5) * 20)));
        const cy = Math.min(19, Math.max(0, Math.floor((y / 0.55 + 0.5) * 20)));
        cells[cy * 20 + cx]++;
      }
      expect(Math.sqrt(yy / xx)).toBeCloseTo(0.55, 1);
      expect(Math.abs(xy / Math.sqrt(xx * yy))).toBeLessThan(0.06);
      expect(Math.hypot(xSum, ySum) / samples.components.length).toBeLessThan(0.01);
      const asymmetry = cells.reduce((sum, value, i) => sum + Math.abs(value - cells[399 - i]), 0);
      expect(asymmetry / samples.components.length).toBeGreaterThan(0.2);
      expect(youngCount / samples.components.length).toBeGreaterThan(0.2);
      expect(youngCount / samples.components.length).toBeLessThan(0.4);
      expect(boundaryCount / samples.components.length).toBeLessThan(0.02);
    },
  );

  it("rejects malformed parameters and unbounded generation budgets", () => {
    const profile = createGalaxyParameters("spiral", 8);
    expect(() => sampleProceduralGalaxy(profile, -1)).toThrow(RangeError);
    expect(() => sampleProceduralGalaxy({ ...profile, pitchDegrees: 0 })).toThrow(RangeError);
    expect(() =>
      sampleProceduralGalaxy({ ...profile, bulgeFraction: 0.8, barFraction: 0.5 }),
    ).toThrow(RangeError);
    expect(() => generateProceduralGalaxy(profile, { resolution: 256 })).toThrow(RangeError);
  });
});
