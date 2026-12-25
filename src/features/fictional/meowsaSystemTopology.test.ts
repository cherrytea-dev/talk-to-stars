import { describe, expect, it } from "vitest";

import { validateCelestialTopologyRegistry } from "../celestial/celestialTopologyRegistry";
import { KOTIKA_PLANET_ID, MEOWSA_STAR_ID, MEOWSA_SYSTEM_ID } from "./meowsaSystem";
import { MEOWSA_SYSTEM_TOPOLOGY, MEOWSA_TOPOLOGY_REGISTRY } from "./meowsaSystemTopology";

describe("Мяуса fictional topology", () => {
  it("uses the shared structural contract while keeping every claim illustrative", () => {
    expect(validateCelestialTopologyRegistry(MEOWSA_TOPOLOGY_REGISTRY)).toEqual([]);
    expect(MEOWSA_SYSTEM_TOPOLOGY).toMatchObject({
      id: MEOWSA_SYSTEM_ID,
      rootNodeId: MEOWSA_STAR_ID,
      spatialAnchor: { basis: "illustrative" },
    });
    expect(MEOWSA_SYSTEM_TOPOLOGY.orbits).toEqual([
      expect.objectContaining({
        orbiterId: KOTIKA_PLANET_ID,
        centreId: MEOWSA_STAR_ID,
        basis: "illustrative",
      }),
    ]);
  });
});
