import { describe, expect, it, vi } from "vitest";

import { MEOWSA_SYSTEM_ID } from "../fictional/meowsaSystem";
import { SOLAR_SYSTEM_TOPOLOGY_ID } from "../solar/solarSystemTopology";
import { ALPHA_CENTAURI_SYSTEM_ID, TRAPPIST_STAR_ID } from "../stellar/stellarSystemCatalog";
import { validateCelestialTopologyRegistry } from "./celestialTopologyRegistry";
import { CURRENT_CELESTIAL_TOPOLOGY_REGISTRY } from "./currentCelestialTopologyRegistry";

describe("current celestial topology registry", () => {
  it("validates every currently modelled local system in one registry", () => {
    expect(validateCelestialTopologyRegistry(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY)).toEqual([]);
    expect(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.has(SOLAR_SYSTEM_TOPOLOGY_ID)).toBe(
      true,
    );
    expect(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.has(TRAPPIST_STAR_ID)).toBe(true);
    expect(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.has(ALPHA_CENTAURI_SYSTEM_ID)).toBe(
      true,
    );
    expect(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.has(MEOWSA_SYSTEM_ID)).toBe(false);
  });
});

describe.each([false, true])("catalogues with author mode %s", (enabled) => {
  it("registers the fictional system, star and planet together", async () => {
    vi.resetModules();
    vi.doMock("../../app/authorMode", () => ({ authorMode: enabled }));
    try {
      const selectors = await import("./currentCelestialSystemSelectors");
      expect(selectors.getCurrentStellarSystemForObject("meowsa")?.id).toBe(
        enabled ? MEOWSA_SYSTEM_ID : undefined,
      );
      expect(selectors.getCurrentSystemStars(MEOWSA_SYSTEM_ID).map(({ id }) => id)).toEqual(
        enabled ? ["meowsa"] : [],
      );
      expect(selectors.getCurrentSystemPlanets(MEOWSA_SYSTEM_ID).map(({ id }) => id)).toEqual(
        enabled ? ["kotika"] : [],
      );
    } finally {
      vi.doUnmock("../../app/authorMode");
      vi.resetModules();
    }
  });
});
