import { describe, expect, it } from "vitest";

import { validateCelestialTopologyRegistry } from "../celestial/celestialTopologyRegistry";
import {
  EXOPLANET_CELESTIAL_TOPOLOGY_REGISTRY,
  EXOPLANET_HOST_CATALOG,
  EXOPLANET_HOST_CATALOG_SNAPSHOT,
  EXOPLANET_HOST_CATALOG_SUMMARY,
  EXOPLANET_HOST_SYSTEM_TOPOLOGIES,
  EXOPLANET_HOSTS_BY_ID,
} from "./exoplanetHostCatalog";
import { loadExoplanetHostCatalog } from "./exoplanetHostCatalogLoader";

describe("runtime exoplanet host catalogue", () => {
  it("materializes every classified NASA host as one stable runtime record and system", () => {
    expect(EXOPLANET_HOST_CATALOG).toHaveLength(4_877);
    expect(EXOPLANET_HOSTS_BY_ID.size).toBe(4_877);
    expect(EXOPLANET_HOST_CATALOG_SUMMARY).toMatchObject({
      hosts: 4_877,
      systems: 4_871,
      generatedTopologies: 4_865,
      threeDimensional: 4_858,
      skyPositionOnly: 19,
      automaticPlanetImportEligible: 4_555,
      multipleTopologies: 273,
      resolvedMultiplePlanetCentres: 259,
    });
    expect(
      EXOPLANET_HOST_CATALOG.every((host) =>
        EXOPLANET_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.has(host.systemId),
      ),
    ).toBe(true);
  });

  it("reuses curated systems instead of duplicating their physical stars", () => {
    expect(
      EXOPLANET_HOST_CATALOG.filter((host) => host.usesCuratedSystem).map((host) => [
        host.name,
        host.objectId,
        host.systemId,
      ]),
    ).toEqual([
      ["AU Mic", "gaia-au-mic", "nea:system:au mic"],
      ["eps Ind A", "gaia-epsilon-indi", "nea:system:eps ind a"],
      ["GJ 887", "gaia-lacaille-9352", "nea:system:gj 887"],
      ["Kepler-16", "kepler-16-a", "kepler-16"],
      ["Proxima Cen", "gaia-proxima-centauri", "alpha-centauri"],
      ["TRAPPIST-1", "gaia-trappist-1", "gaia-trappist-1"],
    ]);
    expect(EXOPLANET_HOST_SYSTEM_TOPOLOGIES).toHaveLength(4_865);
  });

  it("unifies separately named hosts when a multiple-star catalogue proves shared membership", () => {
    const hd41004a = EXOPLANET_HOSTS_BY_ID.get("nea:host:hd 41004 a")!;
    const hd41004b = EXOPLANET_HOSTS_BY_ID.get("nea:host:hd 41004 b")!;

    expect(hd41004a.identifiers.gaiaDr3).toBe(hd41004b.identifiers.gaiaDr3);
    expect(hd41004a.objectId).toBeNull();
    expect(hd41004b.objectId).toBeNull();
    expect(hd41004a.systemId).toBe("wds:system:05598-4814");
    expect(hd41004b.systemId).toBe(hd41004a.systemId);
  });

  it("builds catalogue-driven KELT-4 and PH1 hierarchies without host-name branches", () => {
    const kelt = EXOPLANET_HOSTS_BY_ID.get("nea:host:kelt-4 a")!;
    const keltTopology = EXOPLANET_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.get(kelt.systemId)!;
    expect(kelt.multipleTopology).toMatchObject({
      topologySource: "msc",
      wds: "10283+2534",
      resolvedPlanetCentre: {
        kind: "stellar-component",
        nodeId: "msc-component-A",
      },
    });
    expect(
      keltTopology.nodes.filter((node) => node.kind === "body").map(({ name }) => name),
    ).toEqual(["KELT-4 A", "KELT-4 Ba", "KELT-4 Bb"]);

    const ph1 = EXOPLANET_HOSTS_BY_ID.get("nea:host:ph1")!;
    const ph1Topology = EXOPLANET_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.get(ph1.systemId)!;
    expect(ph1.multipleTopology?.resolvedPlanetCentre).toMatchObject({
      kind: "subsystem-barycentre",
      nodeId: "msc-subsystem-A",
    });
    expect(ph1Topology.nodes.filter((node) => node.kind === "body")).toHaveLength(4);
  });

  it("keeps the complete generated host registry structurally valid", () => {
    expect(validateCelestialTopologyRegistry(EXOPLANET_CELESTIAL_TOPOLOGY_REGISTRY)).toEqual([]);
  });

  it("makes visualization and automatic admission explicit capabilities, not existence filters", () => {
    const lens = EXOPLANET_HOSTS_BY_ID.get("nea:host:ogle-2016-blg-1227l")!;
    const crowded = EXOPLANET_HOSTS_BY_ID.get("nea:host:sweeps-4")!;
    const trappist = EXOPLANET_HOSTS_BY_ID.get("nea:host:trappist-1")!;
    const ambiguous = EXOPLANET_HOSTS_BY_ID.get("nea:host:kepler-1031")!;

    expect(lens.capabilities.visualizationEligible).toBe(false);
    expect(lens.capabilities.automaticPlanetImportEligible).toBe(false);
    expect(crowded.catalogueClassification.category).toBe("unresolved");
    expect(crowded.capabilities.hasThreeDimensionalPosition).toBe(true);
    expect(crowded.capabilities.automaticPlanetImportEligible).toBe(false);
    expect(ambiguous.capabilities.visualizationEligible).toBe(true);
    expect(ambiguous.capabilities.physicalObjectResolved).toBe(false);
    expect(ambiguous.capabilities.automaticPlanetImportEligible).toBe(false);
    expect(trappist.capabilities.automaticPlanetImportEligible).toBe(true);
  });

  it("pins the runtime view to the audited host and planet counts", () => {
    expect(EXOPLANET_HOST_CATALOG_SNAPSHOT.schemaVersion).toBe(1);
    expect(EXOPLANET_HOST_CATALOG_SNAPSHOT.summary.hosts).toBe(4_877);
    expect(EXOPLANET_HOST_CATALOG_SNAPSHOT.summary.planets).toBe(6_488);
    expect(EXOPLANET_HOST_CATALOG_SNAPSHOT.summary.gaiaDr3Identifiers).toBe(4_558);
  });

  it("exposes the generated catalogue behind an explicit lazy boundary", async () => {
    const module = await loadExoplanetHostCatalog();
    expect(module.EXOPLANET_HOST_CATALOG_SUMMARY.hosts).toBe(4_877);
  });
});
