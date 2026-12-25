import { describe, expect, it } from "vitest";
import { materializeCataloguedStellarSystem } from "../stellar/cataloguedStellarSystem";
import { STELLAR_OBJECTS_BY_ID } from "../stellar/stellarCatalog";
import { querySystemName, querySystemTarget } from "./querySystemPresentation";

describe("query system identity and navigation", () => {
  it("presents the full Proxima name while preserving source names and other systems", () => {
    expect(querySystemName("alpha-centauri", "Proxima Cen")).toBe("Proxima Centauri");
    expect(querySystemName("another-id", "Proxima Cen")).toBe("Proxima Cen");
    expect(querySystemName("alpha-centauri", "Alpha Centauri")).toBe("Alpha Centauri");
  });

  it("resolves Proxima's planets to the canonical component and keeps all curated stars", () => {
    const system = materializeCataloguedStellarSystem("alpha-centauri")!;
    expect(system.planets).toHaveLength(2);
    for (const planet of system.planets) {
      expect(planet).toMatchObject({
        orbitCentreId: "gaia-proxima-centauri",
        orbitCentreKind: "stellar-component",
      });
      expect(system.topology.orbits.find((orbit) => orbit.orbiterId === planet.id)?.centreId).toBe(
        "gaia-proxima-centauri",
      );
    }
    expect(querySystemTarget(system)).toBe("gaia-proxima-centauri");
    expect(system.stars.map((star) => star.id)).toEqual(
      expect.arrayContaining(["alpha-centauri-a", "alpha-centauri-b", "gaia-proxima-centauri"]),
    );
    for (const star of system.stars) expect(star).toBe(STELLAR_OBJECTS_BY_ID.get(star.id));
    const anchor = STELLAR_OBJECTS_BY_ID.get("alpha-centauri-a")!;
    expect(system.anchorPosition).toEqual({
      raDegrees: anchor.raDegrees,
      decDegrees: anchor.decDegrees,
      distanceParsecs: 1000 / anchor.parallaxMas!,
    });
    expect(system.descriptor.cataloguedStarCount).toBe(3);
  });

  it("retains the ordinary whole-system target for a catalogue system", () => {
    const system = materializeCataloguedStellarSystem("nea:system:gj 3293")!;
    expect(querySystemTarget(system)).toBe(system.descriptor.id);
  });
});
