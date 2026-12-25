import { describe, expect, it } from "vitest";

import {
  ALPHA_CENTAURI_A_ID,
  ALPHA_CENTAURI_B_ID,
  ALPHA_CENTAURI_SYSTEM_ID,
  getStellarComponentOffset,
  getTrappistPlanetOffset,
  KEPLER_16_A_ID,
  KEPLER_16_B_STAR_ID,
  KEPLER_16_PLANET,
  KEPLER_16_SYSTEM_ID,
  KNOWN_STELLAR_SYSTEMS_BY_ID,
  PROXIMA_CENTAURI_ID,
  STELLAR_SYSTEM_MOTION_MODELS_BY_ID,
  TRAPPIST_PLANETS,
  TRAPPIST_STAR_ID,
} from "./trappistSystem";
import { getCurrentSystemLightVisibility } from "../celestial/currentCelestialSystemSelectors";
import { getImmediateCentreIdForObject } from "../celestial/celestialTopologySelectors";
import { CURRENT_CELESTIAL_TOPOLOGY_REGISTRY } from "../celestial/currentCelestialTopologyRegistry";

describe("TRAPPIST-1 system", () => {
  it("models Alpha Centauri as a hierarchical triple with a wide Proxima orbit", () => {
    const model = STELLAR_SYSTEM_MOTION_MODELS_BY_ID.get(ALPHA_CENTAURI_SYSTEM_ID)!;
    expect(model.components.map(({ id }) => id)).toEqual([
      ALPHA_CENTAURI_A_ID,
      ALPHA_CENTAURI_B_ID,
      PROXIMA_CENTAURI_ID,
    ]);

    const time = Date.UTC(2026, 0, 1);
    const [primary, secondary, proxima] = model.components;
    const innerBarycentre = getStellarComponentOffset(model, primary, time)
      .multiplyScalar(primary.massSolar)
      .add(getStellarComponentOffset(model, secondary, time).multiplyScalar(secondary.massSolar));
    const proximaDistanceAu =
      getStellarComponentOffset(model, proxima, time).length() / 149.5978707;

    expect(innerBarycentre.length()).toBeLessThan(1e-7);
    expect(proximaDistanceAu).toBeGreaterThan(12_500);
    expect(proximaDistanceAu).toBeLessThan(13_100);
  });

  it("uses only the active system's star as a directional light", () => {
    expect(getCurrentSystemLightVisibility("sun")).toEqual({ sun: true, componentIds: [] });
    expect(getCurrentSystemLightVisibility(TRAPPIST_STAR_ID)).toEqual({
      sun: false,
      componentIds: [TRAPPIST_STAR_ID],
    });
    expect(getCurrentSystemLightVisibility("another-star")).toEqual({
      sun: false,
      componentIds: [],
    });
  });

  it("models Kepler-16 as two mass-balanced stars and one circumbinary planet", () => {
    const descriptor = KNOWN_STELLAR_SYSTEMS_BY_ID.get(KEPLER_16_SYSTEM_ID)!;
    const model = STELLAR_SYSTEM_MOTION_MODELS_BY_ID.get(KEPLER_16_SYSTEM_ID)!;
    expect(descriptor.name).toBe("Kepler-16");
    expect(model.components.map(({ id }) => id)).toEqual([KEPLER_16_A_ID, KEPLER_16_B_STAR_ID]);
    expect(
      getImmediateCentreIdForObject(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY, KEPLER_16_PLANET.id),
    ).toBe("kepler-16-barycentre");

    const time = Date.UTC(2026, 0, 1);
    const primary = model.components[0];
    const secondary = model.components[1];
    const weighted = getStellarComponentOffset(model, primary, time)
      .multiplyScalar(primary.massSolar)
      .add(getStellarComponentOffset(model, secondary, time).multiplyScalar(secondary.massSolar));
    expect(weighted.length()).toBeLessThan(1e-8);
  });

  it("contains the seven confirmed planets in orbital order", () => {
    expect(TRAPPIST_PLANETS.map((planet) => planet.name)).toEqual([
      "TRAPPIST-1 b",
      "TRAPPIST-1 c",
      "TRAPPIST-1 d",
      "TRAPPIST-1 e",
      "TRAPPIST-1 f",
      "TRAPPIST-1 g",
      "TRAPPIST-1 h",
    ]);
    expect(
      TRAPPIST_PLANETS.every(
        (planet) =>
          getImmediateCentreIdForObject(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY, planet.id) ===
          TRAPPIST_STAR_ID,
      ),
    ).toBe(true);
  });

  it("keeps the display orbit at the measured semi-major axis", () => {
    for (const planet of TRAPPIST_PLANETS) {
      expect(getTrappistPlanetOffset(planet, Date.UTC(2026, 0, 1)).length()).toBeCloseTo(
        planet.semimajorAxisAu * 149.5978707,
        8,
      );
    }
  });
});
