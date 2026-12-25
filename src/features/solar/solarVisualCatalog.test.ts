import { Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";

import {
  createGaiaSkyQuaternion,
  equatorialToRendererEcliptic,
  getSurfaceProfile,
  getIllustrativeMoonSurfaceAsset,
  SOLAR_VISUALS,
} from "./solarVisualCatalog";

describe("solar visual catalog", () => {
  it("selects stable Visual-only artistic maps solely for moons without canonical surfaces", () => {
    const moon = { id: "titan", type: "moon" };
    const asset = getIllustrativeMoonSurfaceAsset(moon, "overview");
    expect(["sbs-lab-barren-01", "sbs-lab-arid-02", "sbs-lab-martian-03"]).toContain(asset);
    expect(getIllustrativeMoonSurfaceAsset(moon, "overview")).toBe(asset);
    expect(getIllustrativeMoonSurfaceAsset(moon, "true")).toBeUndefined();
    expect(
      getIllustrativeMoonSurfaceAsset({ id: "moon", type: "moon" }, "overview"),
    ).toBeUndefined();
    expect(
      getIllustrativeMoonSurfaceAsset({ id: "mars", type: "planet" }, "overview"),
    ).toBeUndefined();
  });

  it("keeps every documented axial tilt finite and within a full turn", () => {
    for (const profile of Object.values(SOLAR_VISUALS)) {
      expect(Number.isFinite(profile.axialTiltDegrees)).toBe(true);
      expect(profile.axialTiltDegrees).toBeGreaterThanOrEqual(0);
      expect(profile.axialTiltDegrees).toBeLessThanOrEqual(180);
    }
  });

  it("maps the equatorial north pole to the renderer-space ecliptic frame", () => {
    const north = equatorialToRendererEcliptic(0, 90);

    expect(north.length()).toBeCloseTo(1, 10);
    expect(north.y).toBeCloseTo(Math.cos((23.4392911 * Math.PI) / 180), 8);
  });

  it("creates an orthonormal, deterministic Gaia sky orientation", () => {
    const rotation = createGaiaSkyQuaternion();
    const centre = new Vector3(1, 0, 0).applyQuaternion(rotation);
    const north = new Vector3(0, 1, 0).applyQuaternion(rotation);

    expect(rotation.length()).toBeCloseTo(1, 10);
    expect(centre.dot(north)).toBeCloseTo(0, 8);
  });

  it("uses the same licensed Jupiter reconstruction in both display modes", () => {
    const jupiter = SOLAR_VISUALS.jupiter;

    expect(getSurfaceProfile(jupiter, "overview")?.assetId).toBe("solar-system-scope-jupiter-2k");
    expect(getSurfaceProfile(jupiter, "true")?.assetId).toBe("solar-system-scope-jupiter-2k");
  });

  it("maps Mercury and the visible Venus cloud deck to disclosed textures", () => {
    expect(SOLAR_VISUALS.mercury.surface?.assetId).toBe("solar-system-scope-mercury-2k");
    expect(SOLAR_VISUALS.venus.surface?.assetId).toBe("solar-system-scope-venus-atmosphere-2k");
  });

  it("keeps Earth's observed day, night and cloud maps as separate layers", () => {
    expect(SOLAR_VISUALS.earth.surface?.assetId).toBe("earth-blue-marble-2k");
    expect(SOLAR_VISUALS.earth.nightSurface?.assetId).toBe("earth-city-lights-2k");
    expect(SOLAR_VISUALS.earth.nightSurface?.textureUrl).toBe("/assets/earth-night-lights.png");
    expect(SOLAR_VISUALS.earth.cloudLayer?.assetId).toBe("earth-blue-marble-clouds-2k");
    expect(SOLAR_VISUALS.earth.cloudLayer?.textureUrl).toBe("/assets/earth-clouds.jpg");
    expect(SOLAR_VISUALS.earth.cloudLayer?.trueScale).toBeLessThan(
      SOLAR_VISUALS.earth.cloudLayer?.readableScale ?? 0,
    );
    expect(SOLAR_VISUALS.earth.atmosphere?.trueScale).toBeCloseTo(1.016);
    expect(SOLAR_VISUALS.earth.atmosphere?.readableScale).toBeLessThanOrEqual(1.03);
    expect(SOLAR_VISUALS.earth.atmosphere?.opacity).toBeGreaterThanOrEqual(0.4);
    expect(SOLAR_VISUALS.earth.atmosphere?.note).toContain("clearly readable cyan sunlit limb");
  });

  it("keeps Saturn's rings as an explicit textured display model", () => {
    const rings = SOLAR_VISUALS.saturn.rings;

    expect(rings?.kind).toBe("reconstructed radial map");
    if (rings?.kind !== "reconstructed radial map") throw new Error("Saturn ring asset missing");
    expect(rings.assetId).toBe("solar-system-scope-saturn-ring-alpha-2k");
    expect(rings?.innerRadius).toBeCloseTo(1.25);
    expect(rings?.outerRadius).toBeCloseTo(2.15);
  });

  it("models the distinct ring systems of every giant planet", () => {
    for (const id of ["jupiter", "uranus", "neptune"] as const) {
      const rings = SOLAR_VISUALS[id].rings;
      expect(rings?.kind).toBe("procedural radial model");
      expect(rings?.outerRadius).toBeGreaterThan(rings?.innerRadius ?? Infinity);
      if (rings?.kind === "procedural radial model") {
        expect(rings.bands.length).toBeGreaterThan(1);
        expect(rings.bands.every((band) => band.opacity > 0 && band.opacity <= 1)).toBe(true);
      }
    }
  });

  it("maps the requested outer-system textures without hiding fictional provenance", () => {
    expect(SOLAR_VISUALS.uranus.surface?.assetId).toBe("solar-system-scope-uranus-2k");
    expect(SOLAR_VISUALS.neptune.surface?.assetId).toBe("solar-system-scope-neptune-2k");

    for (const id of ["ceres", "haumea", "makemake", "eris"] as const) {
      expect(SOLAR_VISUALS[id].surface?.kind).toBe("fictional map");
      expect(SOLAR_VISUALS[id].surface?.assetId).toContain(`${id}-fictional-2k`);
    }
  });

  it("never changes a body's surface asset when only the size mode changes", () => {
    for (const profile of Object.values(SOLAR_VISUALS)) {
      expect(getSurfaceProfile(profile, "overview")?.assetId).toBe(
        getSurfaceProfile(profile, "true")?.assetId,
      );
    }
  });
});
