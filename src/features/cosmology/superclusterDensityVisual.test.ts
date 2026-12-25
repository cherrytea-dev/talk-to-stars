import { describe, expect, it } from "vitest";

import {
  getLaniakeaDensityPointOpacity,
  getLaniakeaDensityPointStrength,
  LANIAKEA_DENSITY_VISUAL,
} from "./superclusterDensityVisual";

describe("Laniakea density visual", () => {
  it("uses the point preset shared with the broader-scale tracer language", () => {
    expect(LANIAKEA_DENSITY_VISUAL.representation).toBe("density-points");
    expect(LANIAKEA_DENSITY_VISUAL.lowDensityColor).toBe("#968675");
    expect(LANIAKEA_DENSITY_VISUAL.highDensityColor).toBe("#fff1db");
    expect(LANIAKEA_DENSITY_VISUAL.pointSize).toBe(0.032);
    expect(LANIAKEA_DENSITY_VISUAL.baseOpacity).toBe(0.8);
  });

  it("maps the full CF4 intensity range to bounded point brightness", () => {
    expect(getLaniakeaDensityPointStrength(-1)).toBe(0.2);
    expect(getLaniakeaDensityPointStrength(255)).toBe(1);
    expect(getLaniakeaDensityPointStrength(500)).toBe(1);
  });

  it("fades the point field with the L8 layer weight", () => {
    expect(getLaniakeaDensityPointOpacity(1)).toBe(0.8);
    expect(getLaniakeaDensityPointOpacity(0.5)).toBe(0.4);
    expect(getLaniakeaDensityPointOpacity(-1)).toBe(0);
  });
});
