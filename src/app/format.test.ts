import { describe, expect, it } from "vitest";

import { formatDistance, formatSolarMultiple } from "./format";

describe("distance formatting", () => {
  it("uses local units near tiny Scientific bodies", () => {
    expect(formatDistance(0.000036)).toBe("36.0 km");
    expect(formatDistance(0.0000005)).toBe("500 m");
  });

  it("keeps display units at Solar System distances", () => {
    expect(formatDistance(0.24)).toBe("0.24 display u");
    expect(formatDistance(24)).toBe("24.0 display u");
  });

  it("switches to astronomical units and light years across atlas levels", () => {
    expect(formatDistance(1_495.978707)).toBe("10.0 AU");
    expect(formatDistance(9_460_730.4725808)).toBe("1.00 ly");
  });
});

describe("solar comparisons", () => {
  it("uses the same rounding for mass and diameter and preserves small nonzero values", () => {
    expect(formatSolarMultiple(4_300_000, "M☉")).toBe("4.3 million × M☉");
    expect(formatSolarMultiple(18.238, "D☉")).toBe("18.2 × D☉");
    expect(formatSolarMultiple(0.00008987, "D☉")).toBe("0.00009 × D☉");
    expect(formatSolarMultiple(undefined, "M☉")).toBe("—");
  });
});
