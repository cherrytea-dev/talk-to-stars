import { describe, expect, it } from "vitest";

import {
  getAllCurrentExoplanets,
  getCurrentStellarSystemForObject,
  getCurrentSystemAnchorObjectId,
  getCurrentSystemComponentModels,
  getCurrentSystemLightVisibility,
  getCurrentSystemPlanets,
  getCurrentSystemStars,
} from "./currentCelestialSystemSelectors";

describe("current celestial system consumer selectors", () => {
  it("resolves nested stellar membership to the public parent system", () => {
    expect(getCurrentStellarSystemForObject("alpha-centauri-a")?.id).toBe("alpha-centauri");
    expect(getCurrentStellarSystemForObject("gaia-proxima-centauri")?.id).toBe("alpha-centauri");
    expect(getCurrentSystemAnchorObjectId("alpha-centauri")).toBe("alpha-centauri-a");
  });

  it("derives stars, planets and motion-model adapters from topology membership", () => {
    expect(getCurrentSystemStars("alpha-centauri").map(({ id }) => id)).toEqual([
      "alpha-centauri-a",
      "alpha-centauri-b",
      "gaia-proxima-centauri",
    ]);
    expect(getCurrentSystemComponentModels("alpha-centauri").map(({ id }) => id)).toEqual([
      "alpha-centauri-a",
      "alpha-centauri-b",
      "gaia-proxima-centauri",
    ]);
    expect(getCurrentSystemPlanets("gaia-trappist-1")).toHaveLength(7);
    expect(getCurrentSystemStars("nea:system:eps ind a").map(({ id }) => id)).toEqual([
      "gaia-epsilon-indi",
      "epsilon-indi-ba",
      "epsilon-indi-bb",
    ]);
    const publicPlanets = getAllCurrentExoplanets();
    expect(publicPlanets).toHaveLength(12);
    expect(publicPlanets.map(({ id }) => id)).not.toContain("kotika");
  });

  it("derives active lights from luminous topology bodies", () => {
    expect(getCurrentSystemLightVisibility("sun")).toEqual({ sun: true, componentIds: [] });
    expect(getCurrentSystemLightVisibility("kepler-16")).toEqual({
      sun: false,
      componentIds: ["kepler-16-a", "kepler-16-b-star"],
    });
    expect(getCurrentSystemLightVisibility("epsilon-indi-ba")).toEqual({
      sun: false,
      componentIds: ["gaia-epsilon-indi", "epsilon-indi-ba", "epsilon-indi-bb"],
    });
    expect(getCurrentSystemLightVisibility("another-star")).toEqual({
      sun: false,
      componentIds: [],
    });
  });
});
