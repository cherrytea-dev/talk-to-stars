import { describe, expect, it } from "vitest";

import { createGalacticDensityModel } from "./galacticDensity";

describe("createGalacticDensityModel", () => {
  it("creates deterministic finite positions and colors", () => {
    const first = createGalacticDensityModel(32);
    const second = createGalacticDensityModel(32);

    expect(first.sampleCount).toBe(32);
    expect(first.positions).toEqual(second.positions);
    expect(first.colors).toEqual(second.colors);
    expect([...first.positions].every(Number.isFinite)).toBe(true);
    expect([...first.colors].every((value) => Number.isFinite(value) && value >= 0)).toBe(true);
  });
});
