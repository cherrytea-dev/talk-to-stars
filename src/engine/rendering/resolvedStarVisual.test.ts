import { Mesh, Object3D, Sprite, SpriteMaterial, Vector3 } from "three/webgpu";
import { describe, expect, it, vi } from "vitest";
import { getStellarFigureProfile } from "../../features/stellar/stellarFigureCatalog";

import {
  bindStellarFigureMotion,
  createResolvedStarVisual,
  DEFAULT_RESOLVED_STAR_APPEARANCE,
  normalizeResolvedStarAppearance,
  normalizeStellarAxisRatios,
  normalizeStellarGravityDarkening,
  setStellarSystemGlow,
} from "./resolvedStarVisual";

describe("resolved star appearance overrides", () => {
  it("keeps the existing renderer values when no preview override is supplied", () => {
    expect(normalizeResolvedStarAppearance()).toEqual(DEFAULT_RESOLVED_STAR_APPEARANCE);
  });

  it("bounds experimental appearance values", () => {
    expect(
      normalizeResolvedStarAppearance({
        emissionScale: 9,
        highlightWhiteningScale: -1,
        centerIntensityScale: 9,
        limbWhiteMix: -1,
        spiculeWhiteMix: 2,
        coronaWhiteMix: -1,
        distantGlowWhiteMix: 2,
      }),
    ).toMatchObject({
      emissionScale: 2,
      highlightWhiteningScale: 0,
      centerIntensityScale: 2,
      limbWhiteMix: 0,
      spiculeWhiteMix: 1,
      coronaWhiteMix: 0,
      distantGlowWhiteMix: 1,
    });
  });
});

describe("Atlas Photosphere and 2D limb", () => {
  it.each(["sun", "catalogue-companion"])("fades the limb with the resolved disk of %s", (seed) => {
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
    try {
      const star = createResolvedStarVisual({
        seed,
        surface: "photosphere-2d-limb",
        radius: 2,
        tint: "#ecaa91",
        surfaceRadiusFactor: seed === "sun" ? undefined : (x) => 1 + 0.1 * x,
      });
      const limb = star.photosphere.getObjectByName("Photosphere 2D limb") as Mesh;
      expect(limb.parent).toBe(star.photosphere);
      expect(limb.geometry.hasAttribute("limbAltitude")).toBe(seed !== "sun");
      if (seed !== "sun") {
        const vertex = new Vector3();
        const key = () =>
          vertex
            .toArray()
            .map((n) => Math.round(n * 1e6))
            .join(",");
        const surface = star.photosphere.geometry.getAttribute("position");
        const positions = new Set(
          Array.from({ length: surface.count }, (_, i) => {
            vertex.fromBufferAttribute(surface, i);
            return key();
          }),
        );
        const edge = limb.geometry.getAttribute("position");
        const heights = limb.geometry.getAttribute("limbAltitude");
        const bases = new Set<string>();
        for (let i = 0; i < edge.count; i++) {
          if (heights.getX(i) === 0) {
            vertex.fromBufferAttribute(edge, i);
            bases.add(key());
          }
        }
        expect(bases).toEqual(positions);
      }
      expect(star.spicules.count).toBe(0);
      expect(star.corona.material.visible).toBe(false);
      star.setOpacity(0.25);
      expect(limb.material).toMatchObject({ opacity: 0.25, depthTest: true, depthWrite: false });
      star.setTint("#88bbff");
      star.setOpacity(1);
      expect(star.photosphere.material).toBe(star.photosphereMaterials.opaque);
      expect(limb.material).toMatchObject({ opacity: 1 });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("resolved star physical figure", () => {
  it("keeps ordinary stars spherical and bounds gravity-darkening inputs", () => {
    expect(normalizeStellarAxisRatios(undefined)).toEqual({
      equatorialMajor: 1,
      polar: 1,
      equatorialMinor: 1,
    });
    expect(
      normalizeStellarGravityDarkening({
        model: "latitude-intensity",
        equatorIntensity: -2,
        latitudeExponent: 20,
        basis: "test",
        sourceUrl: "https://example.com",
      }),
    ).toEqual({ equatorIntensity: 0.2, latitudeExponent: 6 });
  });

  it.each([
    ["hip-97649", 7 + 46 / 60],
    ["hip-7588", 37.25],
  ] as const)("turns %s once per catalogue period while its pole stays fixed", (id, period) => {
    const surface = new Object3D();
    surface.rotation.z = 0.7;
    const orientation = surface.quaternion.clone();
    const axis = new Object3D();
    const pole = new Vector3(0, 1, 0).applyQuaternion(orientation);
    const update = bindStellarFigureMotion(
      surface,
      axis,
      getStellarFigureProfile(id)?.rotationPeriodHours,
    );
    const quarterTurnHours = period / 4;
    update(quarterTurnHours, true);
    expect(axis.parent).toBe(surface);
    expect(axis.visible).toBe(true);
    expect(new Vector3(0, 1, 0).applyQuaternion(surface.quaternion).distanceTo(pole)).toBeLessThan(
      1e-10,
    );
    expect(surface.quaternion.angleTo(orientation)).toBeCloseTo(Math.PI / 2);
    const paused = surface.quaternion.clone();
    update(quarterTurnHours, false);
    expect(axis.visible).toBe(false);
    expect(surface.quaternion.equals(paused)).toBe(true);
    update(4 * quarterTurnHours, true);
    expect(surface.quaternion.angleTo(orientation)).toBeCloseTo(0);
  });

  it("rejects non-physical stellar axes", () => {
    expect(() =>
      normalizeStellarAxisRatios({ equatorialMajor: 1, polar: 0, equatorialMinor: 1 }),
    ).toThrow(/positive finite/);
  });
});

describe("stellar system glow clipping", () => {
  it("hides the additive billboard before it crosses the camera near plane", () => {
    const sprite = new Sprite(new SpriteMaterial());

    setStellarSystemGlow(sprite, 0.8, 12, 0.15, 0.1);
    expect(sprite.visible).toBe(false);

    setStellarSystemGlow(sprite, 0.8, 12, 0.21, 0.1);
    expect(sprite.visible).toBe(true);
  });
});
