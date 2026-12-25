import { describe, expect, it } from "vitest";

import {
  applyAtlasFarClippingFloor,
  getClusterScaleTransition,
  getCosmologicalSurveyBackdropWeight,
  getCosmologicalSurveyTransition,
  createAtlasTransition,
  getAtlasLevelWeight,
  getLaniakeaContextWeight,
  getLaniakeaL10ContextWeight,
  getLocalAtlasTransition,
  getNearbyCosmicWebTransition,
  getNearbyCosmicWebContextWeight,
  getStellarFrameVisualTransition,
  getStellarSystemDetailOpacity,
  getSuperclusterBasinTransition,
  isAtlasTransitionInOverlap,
  resolveStellarFrame,
  shouldPreloadNearbyCosmicWeb,
  shouldPreloadCosmologicalSurvey,
  updateClusterScaleLevel,
  updateLocalAtlasLevel,
  updateNearbyCosmicWebLevel,
  updateCosmologicalSurveyLevel,
  updateSuperclusterBasinLevel,
} from "./atlasLevels";

describe("local Atlas levels", () => {
  it("retains the body threshold and skips L2 when there is no enclosing stellar system", () => {
    const metrics = { bodyDiameterPixels: 100, systemDistanceInExtents: null };
    expect(updateLocalAtlasLevel("solar", metrics)).toBe("planetary");
    expect(getLocalAtlasTransition(metrics)).toBeNull();
    expect(updateLocalAtlasLevel("planetary", { ...metrics, bodyDiameterPixels: 211 })).toBe(
      "body",
    );
    expect(updateLocalAtlasLevel("body", metrics)).toBe("planetary");
    expect(
      getStellarFrameVisualTransition({
        id: "planet",
        localLevel: "planetary",
        screenFraction: 0.15,
      })?.transition,
    ).toMatchObject({ from: "planetary", to: "stellar" });
  });

  it("cross-fades L6 into the observer-centred cluster scale with hysteresis", () => {
    expect(getClusterScaleTransition(7).progress).toBe(0);
    expect(getClusterScaleTransition(12).progress).toBe(1);
    expect(getClusterScaleTransition(9).fromWeight + getClusterScaleTransition(9).toWeight).toBe(1);
    expect(updateClusterScaleLevel("local-volume", 9.9)).toBe("local-volume");
    expect(updateClusterScaleLevel("local-volume", 10)).toBe("galaxy-cluster");
    expect(updateClusterScaleLevel("galaxy-cluster", 8.1)).toBe("galaxy-cluster");
    expect(updateClusterScaleLevel("galaxy-cluster", 8)).toBe("local-volume");
  });

  it("cross-fades L7 into the Laniakea basin by view coverage with hysteresis", () => {
    expect(getSuperclusterBasinTransition(45).progress).toBe(0);
    expect(getSuperclusterBasinTransition(95).progress).toBe(1);
    expect(getSuperclusterBasinTransition(70).fromWeight).toBeCloseTo(0.5, 5);
    expect(updateSuperclusterBasinLevel("galaxy-cluster", 74.9)).toBe("galaxy-cluster");
    expect(updateSuperclusterBasinLevel("galaxy-cluster", 75)).toBe("supercluster-basin");
    expect(updateSuperclusterBasinLevel("supercluster-basin", 60.1)).toBe("supercluster-basin");
    expect(updateSuperclusterBasinLevel("supercluster-basin", 60)).toBe("galaxy-cluster");
  });

  it("keeps L8 camera clipping independent of the selected object distance", () => {
    expect(applyAtlasFarClippingFloor("supercluster-basin", 2_000_000_000)).toBe(
      80_000_000_000_000_000,
    );
    expect(applyAtlasFarClippingFloor("galaxy-cluster", 2_000_000_000)).toBe(2_000_000_000);
  });

  it("cross-fades L8 into the nearby cosmic web on logarithmic view coverage", () => {
    expect(getNearbyCosmicWebTransition(120).progress).toBe(0);
    expect(getNearbyCosmicWebTransition(320).progress).toBe(1);
    expect(getNearbyCosmicWebTransition(Math.sqrt(120 * 320)).progress).toBeCloseTo(0.5, 10);
    expect(getNearbyCosmicWebTransition(Number.NaN).progress).toBe(0);

    expect(updateNearbyCosmicWebLevel("supercluster-basin", 239.9)).toBe("supercluster-basin");
    expect(updateNearbyCosmicWebLevel("supercluster-basin", 240)).toBe("nearby-cosmic-web");
    expect(updateNearbyCosmicWebLevel("nearby-cosmic-web", 180.1)).toBe("nearby-cosmic-web");
    expect(updateNearbyCosmicWebLevel("nearby-cosmic-web", 180)).toBe("supercluster-basin");
  });

  it("preloads L9 before overlap and keeps its full field inside the frustum", () => {
    expect(shouldPreloadNearbyCosmicWeb(99.9)).toBe(false);
    expect(shouldPreloadNearbyCosmicWeb(100)).toBe(true);
    expect(shouldPreloadNearbyCosmicWeb(Number.NaN)).toBe(false);
    expect(applyAtlasFarClippingFloor("nearby-cosmic-web", 2_000_000_000)).toBe(
      80_000_000_000_000_000,
    );
  });

  it("keeps Laniakea as a subdued contextual landmark throughout L9", () => {
    expect(getLaniakeaContextWeight(0)).toBe(1);
    expect(getLaniakeaContextWeight(0.45)).toBe(1);
    expect(getLaniakeaContextWeight(0.7)).toBeLessThan(1);
    expect(getLaniakeaContextWeight(0.7)).toBeGreaterThan(0.28);
    expect(getLaniakeaContextWeight(1)).toBe(0.28);
    expect(getLaniakeaContextWeight(2)).toBe(0.28);
    expect(getLaniakeaContextWeight(Number.NaN)).toBe(1);
  });

  it("cross-fades L9 into the DESI cosmological survey with preload and hysteresis", () => {
    expect(getCosmologicalSurveyTransition(350).progress).toBe(0);
    expect(getCosmologicalSurveyTransition(1_200).progress).toBe(1);
    expect(getCosmologicalSurveyTransition(Math.sqrt(350 * 1_200)).progress).toBeCloseTo(0.5, 10);
    expect(shouldPreloadCosmologicalSurvey(259.9)).toBe(false);
    expect(shouldPreloadCosmologicalSurvey(260)).toBe(true);
    expect(updateCosmologicalSurveyLevel("nearby-cosmic-web", 849.9)).toBe("nearby-cosmic-web");
    expect(updateCosmologicalSurveyLevel("nearby-cosmic-web", 850)).toBe("cosmological-survey");
    expect(updateCosmologicalSurveyLevel("cosmological-survey", 600.1)).toBe("cosmological-survey");
    expect(updateCosmologicalSurveyLevel("cosmological-survey", 600)).toBe("nearby-cosmic-web");
    expect(applyAtlasFarClippingFloor("cosmological-survey", 2_000_000_000)).toBe(
      350_000_000_000_000_000,
    );
    expect(applyAtlasFarClippingFloor("observable-universe", 2_000_000_000)).toBe(
      350_000_000_000_000_000,
    );
  });

  it("hands the nearby-web context completely to L10", () => {
    expect(getNearbyCosmicWebContextWeight(0)).toBe(1);
    expect(getNearbyCosmicWebContextWeight(0.35)).toBe(1);
    expect(getNearbyCosmicWebContextWeight(0.7)).toBeGreaterThan(0);
    expect(getNearbyCosmicWebContextWeight(1)).toBe(0);
  });

  it("dims the illustrative deep-sky backdrop as L10 becomes dominant", () => {
    expect(getCosmologicalSurveyBackdropWeight(0)).toBe(1);
    expect(getCosmologicalSurveyBackdropWeight(0.2)).toBe(1);
    expect(getCosmologicalSurveyBackdropWeight(0.7)).toBeGreaterThan(0.16);
    expect(getCosmologicalSurveyBackdropWeight(1)).toBeCloseTo(0.16, 10);
  });

  it("removes the regional Laniakea annotation as L10 takes over", () => {
    expect(getLaniakeaL10ContextWeight(0)).toBe(1);
    expect(getLaniakeaL10ContextWeight(0.08)).toBe(1);
    expect(getLaniakeaL10ContextWeight(0.3)).toBeGreaterThan(0);
    expect(getLaniakeaL10ContextWeight(0.55)).toBe(0);
    expect(getLaniakeaL10ContextWeight(1)).toBe(0);
  });

  it("normalizes every boundary into complementary level weights", () => {
    expect(createAtlasTransition("solar", "stellar", 0.25)).toEqual({
      from: "solar",
      to: "stellar",
      progress: 0.25,
      fromWeight: 0.75,
      toWeight: 0.25,
    });
    expect(createAtlasTransition("stellar", "galactic", 2).progress).toBe(1);
    expect(createAtlasTransition("stellar", "galactic", Number.NaN).progress).toBe(0);
    expect(
      getAtlasLevelWeight(createAtlasTransition("planetary", "solar", 0.25), "planetary"),
    ).toBe(0.75);
    expect(getAtlasLevelWeight(createAtlasTransition("planetary", "solar", 0.25), "body")).toBe(0);
    expect(isAtlasTransitionInOverlap(createAtlasTransition("solar", "stellar", 0.5))).toBe(true);
    expect(isAtlasTransitionInOverlap(createAtlasTransition("solar", "stellar", 1))).toBe(false);
  });

  it("enters and exits a planetary system with hysteresis", () => {
    expect(
      updateLocalAtlasLevel("solar", { bodyDiameterPixels: 20, systemDistanceInExtents: 9 }),
    ).toBe("planetary");
    expect(
      updateLocalAtlasLevel("planetary", {
        bodyDiameterPixels: 20,
        systemDistanceInExtents: 12,
      }),
    ).toBe("planetary");
    expect(
      updateLocalAtlasLevel("planetary", {
        bodyDiameterPixels: 20,
        systemDistanceInExtents: 15,
      }),
    ).toBe("solar");
  });

  it("uses projected body size for L0 with hysteresis", () => {
    expect(
      updateLocalAtlasLevel("planetary", {
        bodyDiameterPixels: 220,
        systemDistanceInExtents: 2,
      }),
    ).toBe("body");
    expect(
      updateLocalAtlasLevel("body", { bodyDiameterPixels: 160, systemDistanceInExtents: 2 }),
    ).toBe("body");
    expect(
      updateLocalAtlasLevel("body", { bodyDiameterPixels: 120, systemDistanceInExtents: 2 }),
    ).toBe("planetary");
  });

  it("describes the L0–L1 and L1–L2 boundaries in canonical outward order", () => {
    const system = getLocalAtlasTransition({
      bodyDiameterPixels: 20,
      systemDistanceInExtents: 11,
    });
    const body = getLocalAtlasTransition({
      bodyDiameterPixels: 180,
      systemDistanceInExtents: 2,
    });

    expect(system?.from).toBe("planetary");
    expect(system?.to).toBe("solar");
    expect(system?.progress).toBeGreaterThan(0);
    expect(system?.progress).toBeLessThan(1);
    expect((system?.fromWeight ?? 0) + (system?.toWeight ?? 0)).toBeCloseTo(1, 10);
    expect(body?.from).toBe("body");
    expect(body?.to).toBe("planetary");
    expect(body?.progress).toBeCloseTo(0.5, 2);
    expect(body?.fromWeight).toBeCloseTo(body?.toWeight ?? 0, 2);
  });
});

describe("stellar host frames", () => {
  it("cross-fades system detail from 20% to 10% of the viewport", () => {
    expect(getStellarSystemDetailOpacity(0.2)).toBe(1);
    expect(getStellarSystemDetailOpacity(0.15)).toBeCloseTo(0.5, 5);
    expect(getStellarSystemDetailOpacity(0.1)).toBe(0);
  });

  it("uses projected system extent with narrow hysteresis at the L2/L3 boundary", () => {
    expect(
      resolveStellarFrame("stellar", {
        currentHostId: "kepler-16",
        distanceFromCurrentHost: 900,
        distanceFromSun: 3_000_000_000,
        nearestExternalHost: {
          id: "kepler-16",
          distance: 900,
          screenFraction: 0.106,
        },
      }),
    ).toEqual({ level: "solar", hostId: "kepler-16" });

    expect(
      resolveStellarFrame("solar", {
        currentHostId: "kepler-16",
        distanceFromCurrentHost: 900,
        distanceFromSun: 3_000_000_000,
        currentSystemScreenFraction: 0.096,
        nearestExternalHost: {
          id: "kepler-16",
          distance: 900,
          screenFraction: 0.096,
        },
      }),
    ).toEqual({ level: "solar", hostId: "kepler-16" });

    expect(
      resolveStellarFrame("solar", {
        currentHostId: "kepler-16",
        distanceFromCurrentHost: 900,
        distanceFromSun: 3_000_000_000,
        currentSystemScreenFraction: 0.094,
        nearestExternalHost: {
          id: "kepler-16",
          distance: 900,
          screenFraction: 0.094,
        },
      }),
    ).toEqual({ level: "stellar", hostId: "kepler-16" });
  });

  it("hands a standalone catalogue point to its disk before entering L2", () => {
    const distant = getStellarFrameVisualTransition({
      id: "hip-7588",
      stellarDiameterPixels: 1.5,
    });
    const overlap = getStellarFrameVisualTransition({
      id: "hip-7588",
      stellarDiameterPixels: 4.75,
    });
    const resolved = getStellarFrameVisualTransition({
      id: "hip-7588",
      stellarDiameterPixels: 8,
    });

    expect(distant?.transition.toWeight).toBe(1);
    expect(overlap?.transition.fromWeight).toBeCloseTo(0.5, 5);
    expect(resolved?.transition.fromWeight).toBe(1);
    expect(
      resolveStellarFrame("stellar", {
        currentHostId: "sun",
        distanceFromCurrentHost: 3_000_000_000,
        distanceFromSun: 3_000_000_000,
        nearestExternalHost: {
          id: "hip-7588",
          distance: 1_000,
          stellarDiameterPixels: 4.1,
        },
      }),
    ).toEqual({ level: "solar", hostId: "hip-7588" });
  });

  it("keeps modelled multiple systems on the projected-extent policy", () => {
    const overlap = getStellarFrameVisualTransition({
      id: "alpha-centauri",
      screenFraction: 0.15,
      stellarDiameterPixels: 200,
    });

    expect(overlap?.metric).toBe("system-extent");
    expect(overlap?.transition.fromWeight).toBeCloseTo(0.5, 5);
  });

  it("enters the neighbourhood and local frame of any materialized star", () => {
    expect(
      resolveStellarFrame("galactic", {
        currentHostId: "sun",
        distanceFromCurrentHost: 3_000_000_000,
        distanceFromSun: 3_000_000_000,
        nearestExternalHost: { id: "gaia-catalog-42", distance: 1_000_000_000 },
      }),
    ).toEqual({ level: "stellar", hostId: "gaia-catalog-42" });

    expect(
      resolveStellarFrame("stellar", {
        currentHostId: "gaia-catalog-42",
        distanceFromCurrentHost: 24,
        distanceFromSun: 3_000_000_000,
        nearestExternalHost: { id: "gaia-catalog-42", distance: 24 },
      }),
    ).toEqual({ level: "solar", hostId: "gaia-catalog-42" });
  });

  it("leaves an external local frame relative to that star instead of the Sun", () => {
    expect(
      resolveStellarFrame("solar", {
        currentHostId: "gaia-catalog-42",
        distanceFromCurrentHost: 49,
        distanceFromSun: 3_000_000_000,
        nearestExternalHost: { id: "gaia-catalog-42", distance: 49 },
      }),
    ).toEqual({ level: "stellar", hostId: "gaia-catalog-42" });
  });

  it("uses a larger local frame for a wide circumbinary system", () => {
    expect(
      resolveStellarFrame("stellar", {
        currentHostId: "sun",
        distanceFromCurrentHost: 3_000_000_000,
        distanceFromSun: 3_000_000_000,
        nearestExternalHost: { id: "kepler-16", distance: 143, enterDistance: 170 },
      }),
    ).toEqual({ level: "solar", hostId: "kepler-16" });

    expect(
      resolveStellarFrame("solar", {
        currentHostId: "kepler-16",
        distanceFromCurrentHost: 500,
        distanceFromSun: 3_000_000_000,
        currentHostExitDistance: 640,
        nearestExternalHost: { id: "kepler-16", distance: 180, enterDistance: 170 },
      }),
    ).toEqual({ level: "solar", hostId: "kepler-16" });

    expect(
      resolveStellarFrame("solar", {
        currentHostId: "kepler-16",
        distanceFromCurrentHost: 641,
        distanceFromSun: 3_000_000_000,
        currentHostExitDistance: 640,
        nearestExternalHost: { id: "kepler-16", distance: 641, enterDistance: 212 },
      }),
    ).toEqual({ level: "stellar", hostId: "kepler-16" });
  });
});
