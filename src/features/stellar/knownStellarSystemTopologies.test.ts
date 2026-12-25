import { describe, expect, it } from "vitest";

import { projectCelestialTopology } from "../celestial/celestialTopologyProjection";
import {
  resolveSpatialAnchorAddress,
  validateCelestialTopologyRegistry,
} from "../celestial/celestialTopologyRegistry";
import { EPSILON_INDI_BA_ID, EPSILON_INDI_BB_ID } from "./stellarCatalog";
import {
  ALPHA_CENTAURI_A_ID,
  ALPHA_CENTAURI_B_ID,
  ALPHA_CENTAURI_SYSTEM_ID,
  KEPLER_16_A_ID,
  KEPLER_16_B_STAR_ID,
  KEPLER_16_PLANET,
  PROXIMA_CENTAURI_ID,
  TRAPPIST_PLANETS,
  TRAPPIST_STAR_ID,
} from "./stellarSystemCatalog";
import {
  AU_MIC_TOPOLOGY,
  ALPHA_CENTAURI_AB_BARYCENTRE_ID,
  ALPHA_CENTAURI_AB_SYSTEM_ID,
  ALPHA_CENTAURI_TOPOLOGY,
  EPSILON_INDI_A_TOPOLOGY,
  GJ_887_TOPOLOGY,
  KEPLER_16_BARYCENTRE_ID,
  KEPLER_16_TOPOLOGY,
  SCIENTIFIC_STELLAR_TOPOLOGY_REGISTRY,
  TRAPPIST_1_TOPOLOGY,
} from "./knownStellarSystemTopologies";

describe("current scientific stellar topology", () => {
  it("validates all current scientific systems without fictional membership", () => {
    expect(validateCelestialTopologyRegistry(SCIENTIFIC_STELLAR_TOPOLOGY_REGISTRY)).toEqual([]);
    expect(SCIENTIFIC_STELLAR_TOPOLOGY_REGISTRY.systemsById.has("meowsa-system")).toBe(false);
    expect(SCIENTIFIC_STELLAR_TOPOLOGY_REGISTRY.systemIdsByObjectId.has("kotika")).toBe(false);
  });

  it("keeps the seven TRAPPIST-1 planets in their existing orbital order", () => {
    expect(TRAPPIST_1_TOPOLOGY.rootNodeId).toBe(TRAPPIST_STAR_ID);
    expect(
      TRAPPIST_1_TOPOLOGY.nodes.flatMap((node) =>
        node.kind === "body" && node.bodyKind === "planet" ? [node.objectId] : [],
      ),
    ).toEqual(TRAPPIST_PLANETS.map(({ id }) => id));
    expect(TRAPPIST_1_TOPOLOGY.orbits.map(({ orbiterId }) => orbiterId)).toEqual(
      TRAPPIST_PLANETS.map(({ id }) => id),
    );
  });

  it("keeps Kepler-16 stars and planet on the same immediate barycentric centre", () => {
    expect(KEPLER_16_TOPOLOGY.rootNodeId).toBe(KEPLER_16_BARYCENTRE_ID);
    expect(KEPLER_16_TOPOLOGY.orbits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ orbiterId: KEPLER_16_A_ID, centreId: KEPLER_16_BARYCENTRE_ID }),
        expect.objectContaining({
          orbiterId: KEPLER_16_B_STAR_ID,
          centreId: KEPLER_16_BARYCENTRE_ID,
        }),
        expect.objectContaining({
          orbiterId: KEPLER_16_PLANET.id,
          centreId: KEPLER_16_BARYCENTRE_ID,
        }),
      ]),
    );
  });

  it("composes Alpha Centauri AB without duplicating A or B in the parent", () => {
    expect(ALPHA_CENTAURI_TOPOLOGY.rootNodeId).toBe("alpha-centauri-ab-ref");
    expect(
      ALPHA_CENTAURI_TOPOLOGY.nodes.flatMap((node) =>
        node.kind === "body" ? [node.objectId] : [],
      ),
    ).toEqual([PROXIMA_CENTAURI_ID]);
    expect(
      resolveSpatialAnchorAddress(SCIENTIFIC_STELLAR_TOPOLOGY_REGISTRY, ALPHA_CENTAURI_SYSTEM_ID),
    ).toEqual({
      systemId: ALPHA_CENTAURI_AB_SYSTEM_ID,
      nodeId: ALPHA_CENTAURI_A_ID,
    });

    const projection = projectCelestialTopology(
      SCIENTIFIC_STELLAR_TOPOLOGY_REGISTRY,
      ALPHA_CENTAURI_SYSTEM_ID,
      { expansionDepth: 1 },
    );
    expect(projection.bodyObjectIds).toEqual([
      ALPHA_CENTAURI_A_ID,
      ALPHA_CENTAURI_B_ID,
      PROXIMA_CENTAURI_ID,
    ]);
    expect(projection.nodes[0]).toMatchObject({
      address: { systemId: ALPHA_CENTAURI_AB_SYSTEM_ID, nodeId: ALPHA_CENTAURI_AB_BARYCENTRE_ID },
    });
  });

  it("projects the pilot through real, modelled and illustrative topology values", () => {
    const gj887b = GJ_887_TOPOLOGY.orbits.find(({ orbiterId }) => orbiterId.endsWith("gj-887-b"))!;
    const gj887d = GJ_887_TOPOLOGY.orbits.find(({ orbiterId }) => orbiterId.endsWith("gj-887-d"))!;
    const auMicD = AU_MIC_TOPOLOGY.orbits.find(({ orbiterId }) => orbiterId.endsWith("au-mic-d"))!;
    const epsIndB = EPSILON_INDI_A_TOPOLOGY.orbits.find(({ orbiterId }) =>
      orbiterId.endsWith("eps-ind-a-b"),
    )!;

    expect(gj887b.basis).toBe("real");
    expect(gj887d.geometry).toMatchObject({
      kind: "keplerian",
      eccentricity: { value: 0, basis: "illustrative" },
    });
    expect(auMicD.geometry).toMatchObject({
      kind: "keplerian",
      semimajorAxisAu: { basis: "modelled" },
      orbitalPeriodDays: { basis: "real" },
    });
    expect(epsIndB).toMatchObject({
      centreId: "gaia-epsilon-indi",
      basis: "real",
    });
  });

  it("includes the resolved Epsilon Indi Ba/Bb subsystem around the A-hosted planet", () => {
    expect(EPSILON_INDI_A_TOPOLOGY.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ objectId: EPSILON_INDI_BA_ID, bodyKind: "brown-dwarf" }),
        expect.objectContaining({ objectId: EPSILON_INDI_BB_ID, bodyKind: "brown-dwarf" }),
      ]),
    );
    expect(EPSILON_INDI_A_TOPOLOGY.orbits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          orbiterId: EPSILON_INDI_BA_ID,
          centreId: "epsilon-indi-b-barycentre",
        }),
        expect.objectContaining({
          orbiterId: EPSILON_INDI_BB_ID,
          centreId: "epsilon-indi-b-barycentre",
        }),
      ]),
    );
  });
});
