import { EXOMOON_SYSTEMS } from "../features/stellar/exomoonCatalog";
import { describe, expect, it } from "vitest";

import { DEFAULT_ATLAS_HOST_CHAIN } from "../features/atlas/atlasHostChain";
import { getAtlasTransitionMotion, getCameraAtlasLabel } from "./FlightLabPage";

describe("shared Atlas level label", () => {
  it("uses the planetary label for all satellite systems with planetary roots", () => {
    for (const { host } of EXOMOON_SYSTEMS) {
      expect(
        getCameraAtlasLabel({
          hostChain: { ...DEFAULT_ATLAS_HOST_CHAIN, stellarSystemId: host.id },
          atlasLevel: "planetary",
          atlasTransitionFrom: null,
          atlasTransitionTo: null,
          atlasTransitionProgress: 0,
          l11BonusActive: false,
        }),
      ).toBe("Planetary System (L1)");
    }
  });

  it("shows the current semantic level outside a transition", () => {
    expect(
      getCameraAtlasLabel({
        hostChain: DEFAULT_ATLAS_HOST_CHAIN,
        atlasLevel: "solar",
        atlasTransitionFrom: null,
        atlasTransitionTo: null,
        atlasTransitionProgress: 0,
        l11BonusActive: false,
      }),
    ).toBe("Stellar System (L2)");
  });

  it.each([
    ["supercluster-basin", "Supercluster Basin (L8)"],
    ["nearby-cosmic-web", "Nearby Cosmic Web (L9)"],
    ["cosmological-survey", "Evolving Cosmic Web (L10)"],
    ["observable-universe", "Observable Universe (L11)"],
  ] as const)("keeps %s to its name and level", (atlasLevel, expected) => {
    expect(
      getCameraAtlasLabel({
        hostChain: DEFAULT_ATLAS_HOST_CHAIN,
        atlasLevel,
        atlasTransitionFrom: null,
        atlasTransitionTo: null,
        atlasTransitionProgress: 0,
        l11BonusActive: false,
      }),
    ).toBe(expected);
  });

  it("shows adjacent levels and progress inside a transition", () => {
    expect(
      getCameraAtlasLabel({
        hostChain: DEFAULT_ATLAS_HOST_CHAIN,
        atlasLevel: "stellar",
        atlasTransitionFrom: "solar",
        atlasTransitionTo: "stellar",
        atlasTransitionProgress: 0.58,
        l11BonusActive: false,
      }),
    ).toBe("L2 → L3 · 58%");
  });

  it("reverses the levels and progress while travelling inward", () => {
    expect(
      getCameraAtlasLabel(
        {
          hostChain: DEFAULT_ATLAS_HOST_CHAIN,
          atlasLevel: "stellar",
          atlasTransitionFrom: "solar",
          atlasTransitionTo: "stellar",
          atlasTransitionProgress: 0.58,
          l11BonusActive: false,
        },
        "inward",
      ),
    ).toBe("L3 → L2 · 42%");
  });

  it("labels the scientific L10↔L11 boundary in both directions", () => {
    const state = {
      hostChain: DEFAULT_ATLAS_HOST_CHAIN,
      atlasLevel: "observable-universe" as const,
      atlasTransitionFrom: "cosmological-survey" as const,
      atlasTransitionTo: "observable-universe" as const,
      atlasTransitionProgress: 0.8,
      l11BonusActive: false,
    };

    expect(getCameraAtlasLabel(state)).toBe("L10 → L11 · 80%");
    expect(getCameraAtlasLabel(state, "inward")).toBe("L11 → L10 · 20%");
  });

  it("derives travel direction from consecutive transition samples", () => {
    const state = {
      atlasLevel: "stellar" as const,
      atlasTransitionFrom: "solar" as const,
      atlasTransitionTo: "stellar" as const,
      atlasTransitionProgress: 0.58,
      l11BonusActive: false,
    };

    const outward = getAtlasTransitionMotion(
      state,
      { key: "solar:stellar", progress: 0.57 },
      null,
      "solar",
    );
    const inward = getAtlasTransitionMotion(
      state,
      { key: "solar:stellar", progress: 0.59 },
      "outward",
      "stellar",
    );

    expect(outward.direction).toBe("outward");
    expect(inward.direction).toBe("inward");
  });

  it("uses the previous stable level when a large zoom step enters a transition", () => {
    const state = {
      atlasLevel: "solar" as const,
      atlasTransitionFrom: "planetary" as const,
      atlasTransitionTo: "solar" as const,
      atlasTransitionProgress: 0.98,
      l11BonusActive: false,
    };

    expect(getAtlasTransitionMotion(state, null, null, "planetary").direction).toBe("outward");
    expect(getAtlasTransitionMotion(state, null, null, "solar").direction).toBe("inward");
  });

  it("keeps the fictional bonus outside the numbered Atlas levels", () => {
    expect(
      getCameraAtlasLabel({
        hostChain: DEFAULT_ATLAS_HOST_CHAIN,
        atlasLevel: "observable-universe",
        atlasTransitionFrom: null,
        atlasTransitionTo: null,
        atlasTransitionProgress: 1,
        l11BonusActive: true,
      }),
    ).toBe("Easter Egg (L11bonus)");
  });
});
