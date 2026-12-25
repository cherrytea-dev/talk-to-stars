import { describe, expect, it } from "vitest";

import { validateCelestialSystemTopology } from "../celestial/celestialSystemTopology";
import { EXOPLANET_CELESTIAL_TOPOLOGY_REGISTRY } from "./exoplanetHostCatalog";
import {
  ADMITTED_EXOPLANET_CATALOG,
  ADMITTED_EXOPLANET_CATALOG_SUMMARY,
  ADMITTED_EXOPLANETS_BY_SYSTEM_ID,
  getAdmittedExoplanetSystemTopology,
} from "./admittedExoplanetCatalog";

describe("lazy admitted exoplanet catalogue", () => {
  it("materializes every remaining addition with stable unique identities", () => {
    expect(ADMITTED_EXOPLANET_CATALOG).toHaveLength(6_139);
    expect(new Set(ADMITTED_EXOPLANET_CATALOG.map(({ id }) => id)).size).toBe(6_139);
    expect(ADMITTED_EXOPLANET_CATALOG_SUMMARY).toMatchObject({
      planets: 6_139,
      basis: { real: 4_680, modelled: 504, illustrative: 955 },
    });
    expect(ADMITTED_EXOPLANET_CATALOG_SUMMARY.systems).toBeGreaterThan(4_000);
  });

  it("compiles every populated host on demand into a valid topology", () => {
    for (const systemId of ADMITTED_EXOPLANETS_BY_SYSTEM_ID.keys()) {
      const topology = getAdmittedExoplanetSystemTopology(systemId);
      expect(topology, systemId).toBeDefined();
      expect(validateCelestialSystemTopology(topology!), systemId).toEqual([]);
    }
  });

  it("introduces an explicit system barycentre only when an admitted orbit needs one", () => {
    const planet = ADMITTED_EXOPLANET_CATALOG.find(({ systemId, orbitCentreKind }) => {
      if (orbitCentreKind !== "system-barycentre") return false;
      const base = EXOPLANET_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.get(systemId);
      return base?.nodes.every((node) => node.kind !== "barycentre");
    })!;
    const base = EXOPLANET_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.get(planet.systemId)!;
    const topology = getAdmittedExoplanetSystemTopology(planet.systemId)!;

    expect(base.rootNodeId).not.toBe(topology.rootNodeId);
    expect(topology.nodes.find(({ id }) => id === topology.rootNodeId)).toMatchObject({
      kind: "barycentre",
      role: "system",
    });
    expect(topology.orbits).toContainEqual(
      expect.objectContaining({
        orbiterId: planet.id,
        centreId: topology.rootNodeId,
        basis: "illustrative",
      }),
    );
  });

  it("attaches PH1 b to the inner binary rather than the four-star root", () => {
    const planet = ADMITTED_EXOPLANET_CATALOG.find(({ name }) => name === "PH1 b")!;
    const topology = getAdmittedExoplanetSystemTopology(planet.systemId)!;
    const orbit = topology.orbits.find(({ orbiterId }) => orbiterId === planet.id)!;

    expect(planet.orbitCentreKind).toBe("subsystem-barycentre");
    expect(orbit.centreId).toBe("msc-subsystem-A");
    expect(orbit.centreId).not.toBe(topology.rootNodeId);
  });

  it("attaches KELT-4 b to component A rather than the triple-system barycentre", () => {
    const planet = ADMITTED_EXOPLANET_CATALOG.find(({ name }) => name === "KELT-4 A b")!;
    const topology = getAdmittedExoplanetSystemTopology(planet.systemId)!;
    const orbit = topology.orbits.find(({ orbiterId }) => orbiterId === planet.id)!;

    expect(planet.orbitCentreKind).toBe("stellar-component");
    expect(orbit.centreId).toBe("msc-component-A");
    expect(orbit.centreId).not.toBe(topology.rootNodeId);
  });
});
