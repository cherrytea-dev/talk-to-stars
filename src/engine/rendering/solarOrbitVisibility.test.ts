import { describe, expect, it } from "vitest";

import {
  advanceMoonTrailFadeProgress,
  getOrbitLocalContextOpacity,
  orbitGuideOpacity,
  getMoonTrailBuildContextKey,
  getMoonTrailFadeOpacity,
  L1_FOCUS_ORBIT_OPACITY_FACTOR,
  shouldBuildMoonOrbit,
  shouldFadeOrbitTrail,
  shouldShowMoonTrail,
  shouldShowOrbitInLocalContext,
  shouldShowSolarOrbitLayers,
} from "./solarOrbitVisibility";

describe("solar orbit layer visibility", () => {
  it("keeps orbit guides and trails hidden outside the local Solar System", () => {
    expect(shouldShowSolarOrbitLayers("stellar", "sun", true)).toBe(false);
    expect(shouldShowSolarOrbitLayers("galactic", "sun", true)).toBe(false);
    expect(shouldShowSolarOrbitLayers("solar", "alpha-centauri", true)).toBe(false);
  });

  it("shows enabled orbit layers only at a local Solar System level", () => {
    expect(shouldShowSolarOrbitLayers("solar", "sun", true)).toBe(true);
    expect(shouldShowSolarOrbitLayers("planetary", "sun", true)).toBe(true);
    expect(shouldShowSolarOrbitLayers("solar", "sun", false)).toBe(false);
  });

  it("shows all major-moon trails and only the selected minor-moon trail while paused", () => {
    const base = {
      atlasLevel: "planetary" as const,
      cameraMode: "flight",
      localSystemId: "saturn",
      parentId: "saturn",
      selectedId: "thiazzi",
      timePaused: true,
    };

    expect(shouldShowMoonTrail({ ...base, objectId: "titan", moonClass: "major" })).toBe(true);
    expect(shouldShowMoonTrail({ ...base, objectId: "thiazzi", moonClass: "minor" })).toBe(true);
    expect(shouldShowMoonTrail({ ...base, objectId: "s-2004-s7", moonClass: "minor" })).toBe(false);
  });

  it("hides every moon trail during playback, camera transfers and outside L1", () => {
    const base = {
      atlasLevel: "planetary" as const,
      cameraMode: "flight",
      localSystemId: "saturn",
      parentId: "saturn",
      selectedId: "titan",
      objectId: "titan",
      moonClass: "major" as const,
      timePaused: true,
    };

    expect(shouldShowMoonTrail({ ...base, timePaused: false })).toBe(false);
    expect(shouldShowMoonTrail({ ...base, cameraMode: "fly-to" })).toBe(false);
    expect(shouldShowMoonTrail({ ...base, atlasLevel: "solar" })).toBe(false);
    expect(shouldShowMoonTrail({ ...base, localSystemId: "jupiter" })).toBe(false);
  });

  it("keeps prepared moon trails across the L2-to-L1 visibility boundary", () => {
    const base = {
      localSystemId: "jupiter",
      orbitTrailsVisible: true,
      selectedId: "jupiter",
    };

    expect(getMoonTrailBuildContextKey({ ...base, atlasLevel: "solar" })).toBe("jupiter|");
    expect(getMoonTrailBuildContextKey({ ...base, atlasLevel: "planetary" })).toBe("jupiter|");
    expect(
      getMoonTrailBuildContextKey({
        ...base,
        atlasLevel: "planetary",
        selectedId: "himalia",
        selectedMoonClass: "minor",
      }),
    ).toBe("jupiter|himalia");
  });

  it("eases moon trail opacity over a short bounded transition", () => {
    const halfway = advanceMoonTrailFadeProgress(0, 1, 0.12);
    expect(halfway).toBe(0.5);
    expect(getMoonTrailFadeOpacity(halfway)).toBe(0.5);
    expect(advanceMoonTrailFadeProgress(halfway, 1, 0.12)).toBe(1);
    expect(advanceMoonTrailFadeProgress(1, 0, 1)).toBe(0);
  });

  it("keeps L2 planet trails at their configured opacity", () => {
    expect(shouldFadeOrbitTrail("moon")).toBe(true);
    expect(shouldFadeOrbitTrail("planet")).toBe(false);
    expect(shouldFadeOrbitTrail("dwarf-planet")).toBe(false);
  });

  it("builds minor-moon orbit guides only for the selected moon", () => {
    expect(shouldBuildMoonOrbit("major", "io", "jupiter")).toBe(true);
    expect(shouldBuildMoonOrbit("minor", "himalia", "jupiter")).toBe(false);
    expect(shouldBuildMoonOrbit("minor", "himalia", "himalia")).toBe(true);
  });

  it("keeps major-moon orbit context when a minor moon is selected", () => {
    const base = {
      atlasLevel: "planetary" as const,
      objectType: "moon",
      parentId: "saturn",
      selectedId: "thiazzi",
      selectedMoonClass: "minor" as const,
      selectedParentId: "saturn",
      selectedType: "moon",
      nearParent: true,
    };

    expect(
      shouldShowOrbitInLocalContext({
        ...base,
        objectId: "thiazzi",
        objectMoonClass: "minor",
      }),
    ).toBe(true);
    expect(
      shouldShowOrbitInLocalContext({ ...base, objectId: "titan", objectMoonClass: "major" }),
    ).toBe(true);
    expect(
      shouldShowOrbitInLocalContext({
        ...base,
        objectId: "iapetus",
        objectMoonClass: "major",
        parentId: "jupiter",
      }),
    ).toBe(false);
    expect(
      shouldShowOrbitInLocalContext({
        ...base,
        objectId: "s-2004-s7",
        objectMoonClass: "minor",
      }),
    ).toBe(false);
  });

  it("keeps only the L1 system host heliocentric path at contextual opacity", () => {
    expect(
      shouldShowOrbitInLocalContext({
        atlasLevel: "planetary",
        localSystemId: "jupiter",
        objectId: "jupiter",
        objectType: "planet",
        selectedId: "thiazzi",
        selectedType: "moon",
        nearParent: false,
      }),
    ).toBe(true);
    expect(
      getOrbitLocalContextOpacity({
        atlasLevel: "planetary",
        localSystemId: "jupiter",
        objectId: "jupiter",
        objectType: "planet",
        selectedId: "thiazzi",
        selectedType: "moon",
        nearParent: false,
      }),
    ).toBe(0.55);
    expect(
      shouldShowOrbitInLocalContext({
        atlasLevel: "planetary",
        localSystemId: "jupiter",
        objectId: "saturn",
        objectType: "planet",
        selectedId: "thiazzi",
        selectedType: "moon",
        nearParent: false,
      }),
    ).toBe(false);
  });

  it("cross-fades non-focus heliocentric paths at the L2-to-L1 boundary", () => {
    const base = {
      atlasLevel: "planetary" as const,
      localSystemId: "jupiter",
      objectType: "planet",
      selectedId: "jupiter",
      selectedType: "planet",
      nearParent: false,
      planetaryWeight: 0.75,
      solarWeight: 0.25,
    };

    expect(getOrbitLocalContextOpacity({ ...base, objectId: "saturn" })).toBe(0.25);
    expect(getOrbitLocalContextOpacity({ ...base, objectId: "jupiter" })).toBeCloseTo(0.6625);
    expect(
      getOrbitLocalContextOpacity({ ...base, objectId: "jupiter", orbitTrail: true }),
    ).toBeCloseTo(0.6625);
  });

  it("retains the main body's trail and guide at L1 even when its moon is selected", () => {
    const base = {
      atlasLevel: "planetary" as const,
      localSystemId: "earth",
      objectId: "earth",
      objectType: "planet",
      selectedId: "earth",
      selectedType: "planet",
      nearParent: false,
    };

    expect(getOrbitLocalContextOpacity(base)).toBe(L1_FOCUS_ORBIT_OPACITY_FACTOR);
    expect(getOrbitLocalContextOpacity({ ...base, orbitTrail: true })).toBe(
      L1_FOCUS_ORBIT_OPACITY_FACTOR,
    );
    expect(
      getOrbitLocalContextOpacity({
        ...base,
        orbitTrail: true,
        selectedId: "moon",
        selectedType: "moon",
      }),
    ).toBe(L1_FOCUS_ORBIT_OPACITY_FACTOR);
  });

  it("keeps heliocentric orbit guides and trails when the central star is selected at L1", () => {
    const base = {
      atlasLevel: "planetary" as const,
      objectType: "planet",
      selectedId: "sun",
      selectedType: "star",
      nearParent: false,
    };

    expect(shouldShowOrbitInLocalContext({ ...base, objectId: "mercury" })).toBe(true);
    expect(shouldShowOrbitInLocalContext({ ...base, objectId: "earth" })).toBe(true);
  });
});

it("emphasises the selected orbit while preserving fade and visibility controls", () => {
  expect(orbitGuideOpacity(0.42, true)).toBeGreaterThan(orbitGuideOpacity(0.42, false));
  expect(orbitGuideOpacity(0.8, true, 0.3)).toBeCloseTo(0.3);
  expect(orbitGuideOpacity(0, true)).toBe(0);
  expect(orbitGuideOpacity(0.5, true, 0)).toBe(0);
});
