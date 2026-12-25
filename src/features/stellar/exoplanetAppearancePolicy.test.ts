import { describe, expect, it } from "vitest";
import type {
  AppearanceMeasurement,
  ExoplanetAppearanceEvidence,
} from "./exoplanetAppearanceEvidence";
import { resolveExoplanetAppearance } from "./exoplanetAppearancePolicy";

const planet = { id: "test-planet", radiusBasis: "real", massBasis: "real" } as const;
const measurement = (
  value: number,
  overrides: Partial<AppearanceMeasurement> = {},
): AppearanceMeasurement => ({
  value,
  errorPlus: value * 0.02,
  errorMinus: -value * 0.02,
  limit: 0,
  origin: "published",
  referenceUrl: "https://example.org/same-study",
  ...overrides,
});
function evidence(radius = 1, mass = 1): ExoplanetAppearanceEvidence {
  return {
    radius: measurement(radius),
    mass: measurement(mass),
    massProvenance: "mass",
    equilibriumTemperature: measurement(400),
  };
}

describe("illustrative exoplanet appearance selection", () => {
  it("uses a coherent measured mass–radius pair for a rocky-style candidate", () => {
    const result = resolveExoplanetAppearance(planet, evidence());
    expect(result.family).toBe("rocky-style");
    expect(result.basis).toBe("mass-radius");
    expect(result.density?.value).toBeCloseTo(5.514);
  });
  it("selects banded giant artwork for a Kepler-16-sized planet", () => {
    expect(resolveExoplanetAppearance(planet, evidence(8.45, 105.8))).toMatchObject({
      family: "giant-style",
      assetId: expect.stringMatching(/^sbs-lab-gaseous-/),
    });
  });
  it("lets low density override a small radius", () => {
    expect(resolveExoplanetAppearance(planet, evidence(1.3, 0.3)).family).toBe("envelope-style");
  });
  it("does not invent dense evidence when a small planet only has a broad density range", () => {
    const input = evidence(1.2, 1);
    input.mass = measurement(1, { errorPlus: 2, errorMinus: -0.8 });
    expect(resolveExoplanetAppearance(planet, input).basis).toBe("radius");
  });
  it("uses a neutral fallback when radius bounds cross the small-planet divide", () => {
    const input = evidence(1.5, 1);
    input.massProvenance = "unknown";
    expect(resolveExoplanetAppearance(planet, input)).toMatchObject({
      family: "uncertain",
      density: null,
    });
  });
  it.each(["minimum-mass", "mass-radius", "unknown"] as const)(
    "never derives density from %s",
    (kind) => {
      const input = evidence(1.8, 3.9);
      input.massProvenance = kind;
      const result = resolveExoplanetAppearance(planet, input);
      expect(result.density).toBeNull();
      expect(result.basis).toBe("insufficient");
    },
  );
  it("does not combine measurements from different publications into a density", () => {
    const input = evidence();
    input.mass.referenceUrl = "https://example.org/different-study";
    expect(resolveExoplanetAppearance(planet, input).density).toBeNull();
  });
  it("can use a large mass lower bound for giant-scale artwork without inventing density", () => {
    const input = evidence(12.7, 2000);
    input.radius.origin = "calculated";
    input.massProvenance = "minimum-mass";
    expect(resolveExoplanetAppearance(planet, input)).toMatchObject({
      family: "giant-style",
      basis: "mass",
      density: null,
    });
  });
  it("rejects modelled radii and modelled masses as independent measurements", () => {
    const input = evidence();
    input.radius.origin = "calculated";
    input.massProvenance = "mass-radius";
    expect(resolveExoplanetAppearance(planet, input).family).toBe("uncertain");
  });
  it.each([1, -1])("does not treat a radius limit (%s) as a measured radius", (limit) => {
    const input = evidence();
    input.radius.limit = limit;
    expect(resolveExoplanetAppearance(planet, input).family).toBe("uncertain");
  });
  it("never uses a display-placeholder radius", () => {
    expect(
      resolveExoplanetAppearance({ ...planet, radiusBasis: "illustrative" }, evidence()).family,
    ).toBe("uncertain");
  });
  it.each([Number.NaN, -1, 0, Number.POSITIVE_INFINITY])("rejects invalid radius %s", (value) => {
    const input = evidence();
    input.radius.value = value;
    expect(resolveExoplanetAppearance(planet, input).density).toBeNull();
    expect(resolveExoplanetAppearance(planet, input).family).toBe("uncertain");
  });
  it("does not convert malformed uncertainties into certainty", () => {
    const input = evidence();
    input.radius.errorMinus = -2;
    expect(resolveExoplanetAppearance(planet, input).family).toBe("uncertain");
  });
  it("uses model equilibrium temperature for pattern choice only, without asserting snow", () => {
    const input = evidence();
    input.equilibriumTemperature = measurement(200);
    const result = resolveExoplanetAppearance(planet, input);
    expect(["sbs-lab-snowy-02", "sbs-lab-barren-01"]).toContain(result.assetId);
    expect(result.notes.join(" ")).toContain("not measured surface temperature");
  });
  it("keeps the selected artwork stable across calls and object ordering", () => {
    const ids = Array.from({ length: 30 }, (_, i) => `planet-${i}`);
    const choices = new Map(
      ids.map((id) => [id, resolveExoplanetAppearance({ ...planet, id }, evidence()).assetId]),
    );
    expect(new Set(choices.values()).size).toBeGreaterThan(1);
    for (const id of ids.reverse())
      expect(resolveExoplanetAppearance({ ...planet, id }, evidence()).assetId).toBe(
        choices.get(id),
      );
  });
  it("disables artwork in Scientific even when physical evidence supports a family", () => {
    expect(resolveExoplanetAppearance(planet, evidence(8, 100), "scientific").assetId).toBeNull();
    expect(resolveExoplanetAppearance(planet, undefined, "scientific").assetId).toBeNull();
  });
  it("leaves fictional objects on their dedicated material path", () => {
    expect(
      resolveExoplanetAppearance({ ...planet, fictional: true }, evidence()).assetId,
    ).toBeNull();
  });
});
