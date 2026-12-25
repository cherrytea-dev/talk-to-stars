import { describe, expect, it } from "vitest";
import { getSchwarzschildScales, traceSchwarzschildRay } from "./schwarzschildPhysics";
import { NEUTRON_STAR_MODEL } from "../../features/neutron-stars/neutronStarCatalog";

describe("shared compact-object lens", () => {
  const { representativeRadiusKm, representativeMassSolar } = NEUTRON_STAR_MODEL;
  const radiusRs =
    representativeRadiusKm / getSchwarzschildScales(representativeMassSolar).schwarzschildRadiusKm;
  const limbImpact = radiusRs / Math.sqrt(1 - 1 / radiusRs);

  it("samples the far side inside the apparent limb and transmits the exterior sky", () => {
    expect(traceSchwarzschildRay(0, 1000, radiusRs)).toEqual({ outcome: "intercepted", phi: 0 });
    const limbRay = traceSchwarzschildRay(0.999 * limbImpact, 1000, radiusRs);
    expect(limbRay.outcome).toBe("intercepted");
    expect(limbRay.phi).toBeGreaterThan(Math.PI / 2);
    expect(traceSchwarzschildRay(1.001 * limbImpact, 1000, radiusRs).outcome).toBe("escaped");
  });

  it("changes only the intercept boundary for a star and a hole of equal mass", () => {
    const impact = 1.2 * limbImpact;
    expect(traceSchwarzschildRay(impact, 100, radiusRs)).toEqual(
      traceSchwarzschildRay(impact, 100),
    );
    expect(traceSchwarzschildRay(0.98 * limbImpact, 100, radiusRs).outcome).toBe("intercepted");
    expect(traceSchwarzschildRay(0.98 * limbImpact, 100).outcome).toBe("escaped");
  });
});
