import { describe, expect, it } from "vitest";

import {
  getGalaxyDiameterDisplayUnits,
  getGalaxyPosition,
  LOCAL_GROUP_OBJECTS_BY_ID,
} from "../cosmos/localGroupCatalog";
import { getStellarPosition } from "../stellar/stellarCatalog";
import {
  KOTIKA_PLANET,
  KOTIKA_PLANET_ID,
  MEOWSA_STAR,
  MEOWSA_STAR_ID,
  MEOWSA_SYSTEM,
  MEOWSA_SYSTEM_ID,
  isInsideMeowsaDiscoveryZone,
  shouldHideMeowsaHostGalaxy,
  shouldShowMeowsaSystem,
} from "./meowsaSystem";

describe("Мяуса fictional system", () => {
  it("keeps the exception explicit and internally linked", () => {
    expect(MEOWSA_STAR).toMatchObject({ id: MEOWSA_STAR_ID, fictional: true });
    expect(KOTIKA_PLANET).toMatchObject({
      id: KOTIKA_PLANET_ID,
      systemId: MEOWSA_SYSTEM_ID,
      fictional: true,
    });
    expect(MEOWSA_SYSTEM).toMatchObject({
      id: MEOWSA_SYSTEM_ID,
      fictional: true,
    });
  });

  it("places the star inside Andromeda's representative optical radius", () => {
    const andromeda = LOCAL_GROUP_OBJECTS_BY_ID.get("andromeda-galaxy")!;
    const separationParsecs = getStellarPosition(MEOWSA_STAR).distanceTo(
      getGalaxyPosition(andromeda),
    );
    expect(separationParsecs).toBeLessThan(getGalaxyDiameterDisplayUnits(andromeda) / 2);
  });

  it("hides only Andromeda while the local fictional system is resolved", () => {
    expect(shouldHideMeowsaHostGalaxy("solar", MEOWSA_SYSTEM_ID, "andromeda-galaxy")).toBe(true);
    expect(shouldHideMeowsaHostGalaxy("local-group", MEOWSA_SYSTEM_ID, "andromeda-galaxy")).toBe(
      false,
    );
    expect(shouldHideMeowsaHostGalaxy("solar", "sun", "andromeda-galaxy")).toBe(false);
    expect(shouldHideMeowsaHostGalaxy("solar", MEOWSA_SYSTEM_ID, "triangulum-galaxy")).toBe(false);
  });

  it("reveals the system only in Andromeda's nearby L4 context or its own local frame", () => {
    const andromeda = LOCAL_GROUP_OBJECTS_BY_ID.get("andromeda-galaxy")!;
    const andromedaCentreVector = getGalaxyPosition(andromeda);
    const andromedaCentre = andromedaCentreVector.toArray();
    const diameter = getGalaxyDiameterDisplayUnits(andromeda);
    const normalArrivalPosition = [
      andromedaCentreVector.x + diameter * 1.1,
      andromedaCentreVector.y,
      andromedaCentreVector.z,
    ];
    const outsideDiscoveryZone = [
      andromedaCentreVector.x + diameter * 1.4,
      andromedaCentreVector.y,
      andromedaCentreVector.z,
    ];

    expect(isInsideMeowsaDiscoveryZone(andromedaCentre)).toBe(true);
    expect(isInsideMeowsaDiscoveryZone(normalArrivalPosition)).toBe(true);
    expect(isInsideMeowsaDiscoveryZone(outsideDiscoveryZone)).toBe(false);
    expect(isInsideMeowsaDiscoveryZone([0, 0, 0])).toBe(false);
    expect(shouldShowMeowsaSystem("galactic", "sun", andromedaCentre)).toBe(true);
    expect(shouldShowMeowsaSystem("local-group", "sun", andromedaCentre)).toBe(true);
    expect(shouldShowMeowsaSystem("local-volume", "sun", andromedaCentre)).toBe(false);
    expect(shouldShowMeowsaSystem("galactic", "sun", [0, 0, 0])).toBe(false);
    expect(shouldShowMeowsaSystem("solar", MEOWSA_SYSTEM_ID, [0, 0, 0])).toBe(true);
  });
});
