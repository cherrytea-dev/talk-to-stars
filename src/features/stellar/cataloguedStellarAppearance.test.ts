import { describe, expect, it } from "vitest";

import { getCataloguedStellarAppearance } from "./cataloguedStellarAppearance";

describe("catalogued stellar appearance", () => {
  it("uses an MSC spectral class before a component-mass approximation", () => {
    const appearance = getCataloguedStellarAppearance(
      { nodeId: "primary", spectralType: "F8V", massSolar: 0.4 },
      "star",
    );

    expect(appearance.basis).toBe("spectral-type");
    expect(appearance.temperatureKelvin).toBeGreaterThan(6_000);
    expect(appearance.bpRp).toBeLessThan(0.7);
  });

  it("separates otherwise untyped low- and solar-mass components", () => {
    const lowMass = getCataloguedStellarAppearance({ nodeId: "a", massSolar: 0.37 }, "star");
    const solarMass = getCataloguedStellarAppearance({ nodeId: "b", massSolar: 1.05 }, "star");

    expect(lowMass.temperatureKelvin).toBeLessThan(solarMass.temperatureKelvin!);
    expect(lowMass.bpRp).toBeGreaterThan(solarMass.bpRp);
  });

  it("recognises T-class components as cool brown dwarfs", () => {
    const appearance = getCataloguedStellarAppearance(
      { nodeId: "ba", spectralType: "T1V", massSolar: 0.05 },
      "brown-dwarf",
    );

    expect(appearance.temperatureKelvin).toBeCloseTo(1_230, 0);
    expect(appearance.radiusSolar).toBe(0.1);
    expect(appearance.bpRp).toBeGreaterThan(4);
  });
});
