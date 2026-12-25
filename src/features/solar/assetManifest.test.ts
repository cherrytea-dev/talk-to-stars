import { describe, expect, it } from "vitest";

import {
  EXOPLANET_SURFACE_ASSETS,
  VISUAL_ASSET_MANIFEST,
  VISUAL_ASSETS_BY_ID,
} from "./assetManifest";
import { getSurfaceProfile, SOLAR_VISUALS } from "./solarVisualCatalog";

describe("visual asset manifest", () => {
  it("keeps ids unique and shares only the approved Gaseous 05 bitmap", () => {
    expect(new Set(VISUAL_ASSET_MANIFEST.map((asset) => asset.id)).size).toBe(
      VISUAL_ASSET_MANIFEST.length,
    );
    const idsByUrl = new Map<string, string[]>();
    for (const { id, localUrl } of VISUAL_ASSET_MANIFEST) {
      const ids = idsByUrl.get(localUrl) ?? [];
      ids.push(id);
      idsByUrl.set(localUrl, ids);
    }
    expect([...idsByUrl].filter(([, ids]) => ids.length > 1)).toEqual([
      [
        "/assets/exoplanet-lab/gaseous-05.png",
        expect.arrayContaining(["sbs-lab-gaseous-05", "brown-dwarf-banded-scarlet"]),
      ],
    ]);
    expect(idsByUrl.size).toBe(VISUAL_ASSET_MANIFEST.length - 1);
    expect(VISUAL_ASSETS_BY_ID.size).toBe(VISUAL_ASSET_MANIFEST.length);
  });

  it("requires explicit provenance and at least one display mode", () => {
    for (const asset of VISUAL_ASSET_MANIFEST) {
      expect(asset.sourceUrl).toMatch(/^https:\/\//);
      expect(asset.license.url).toMatch(/^https:\/\//);
      expect(asset.attribution.length).toBeGreaterThan(5);
      expect(asset.allowedModes.length).toBeGreaterThan(0);
      expect(asset.resolution[0]).toBeGreaterThan(0);
      expect(asset.resolution[1]).toBeGreaterThan(0);
    }
  });

  it("allows the approved Jupiter reconstruction in both display modes", () => {
    expect(VISUAL_ASSETS_BY_ID.get("solar-system-scope-jupiter-2k")?.allowedModes).toEqual([
      "visual",
      "scientific",
    ]);
  });

  it("identifies the former Solar detail map as a lab comparison", () => {
    const asset = VISUAL_ASSETS_BY_ID.get("solar-system-scope-sun-2k");

    expect(asset?.colorProcessing).toContain("legacy Golden Sun comparison");
    expect(asset?.allowedModes).toEqual(["visual", "scientific"]);
  });

  it("keeps existing surfaces in both modes with only the explicit exoplanet exception", () => {
    const exoplanets = new Set(EXOPLANET_SURFACE_ASSETS.map((asset) => asset.id));
    for (const asset of VISUAL_ASSET_MANIFEST) {
      expect(asset.allowedModes).toContain("visual");
      if (exoplanets.has(asset.id)) expect(asset.allowedModes).toEqual(["visual"]);
      else expect(asset.allowedModes).toContain("scientific");
    }
  });

  it("allows every configured surface in its active display mode", () => {
    for (const profile of Object.values(SOLAR_VISUALS)) {
      const visual = getSurfaceProfile(profile, "overview");
      const scientific = getSurfaceProfile(profile, "true");
      if (visual) {
        expect(VISUAL_ASSETS_BY_ID.get(visual.assetId)?.allowedModes).toContain("visual");
      }
      if (scientific) {
        expect(VISUAL_ASSETS_BY_ID.get(scientific.assetId)?.allowedModes).toContain("scientific");
      }
      if (profile.nightSurface) {
        expect(VISUAL_ASSETS_BY_ID.get(profile.nightSurface.assetId)?.allowedModes).toEqual([
          "visual",
          "scientific",
        ]);
      }
      if (profile.cloudLayer) {
        expect(VISUAL_ASSETS_BY_ID.get(profile.cloudLayer.assetId)?.allowedModes).toEqual([
          "visual",
          "scientific",
        ]);
      }
    }
  });

  it("registers the observed Earth night mosaic at its runtime resolution", () => {
    const night = SOLAR_VISUALS.earth.nightSurface;
    const asset = night ? VISUAL_ASSETS_BY_ID.get(night.assetId) : undefined;

    expect(night?.textureUrl).toBe("/assets/earth-night-lights.png");
    expect(asset?.id).toBe("earth-city-lights-2k");
    expect(asset?.resolution).toEqual([2048, 1024]);
    expect(asset?.evidenceKind).toBe("observation");
  });

  it("registers the observed Earth cloud composite as a separate layer", () => {
    const clouds = SOLAR_VISUALS.earth.cloudLayer;
    const asset = clouds ? VISUAL_ASSETS_BY_ID.get(clouds.assetId) : undefined;

    expect(clouds?.textureUrl).toBe("/assets/earth-clouds.jpg");
    expect(asset?.id).toBe("earth-blue-marble-clouds-2k");
    expect(asset?.resolution).toEqual([2048, 1024]);
    expect(asset?.evidenceKind).toBe("observation");
    expect(asset?.colorProcessing).toContain("not current weather");
  });

  it("registers the configured Saturn ring texture as a radial strip", () => {
    const rings = SOLAR_VISUALS.saturn.rings;
    if (rings?.kind !== "reconstructed radial map") throw new Error("Saturn ring asset missing");
    const asset = VISUAL_ASSETS_BY_ID.get(rings.assetId);

    expect(asset?.localUrl).toBe(rings.textureUrl);
    expect(asset?.projection).toBe("radial-strip");
    expect(asset?.allowedModes).toEqual(["visual", "scientific"]);
  });

  it("marks the four illustrative dwarf-world maps as fictional", () => {
    for (const id of ["ceres", "haumea", "makemake", "eris"]) {
      const asset = VISUAL_ASSETS_BY_ID.get(`solar-system-scope-${id}-fictional-2k`);
      expect(asset?.evidenceKind).toBe("fictional");
      expect(asset?.allowedModes).toEqual(["visual", "scientific"]);
    }
  });
});
