import { describe, expect, it } from "vitest";

import {
  EXOPLANET_MULTIPLE_TOPOLOGIES_BY_HOST_ID,
  EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT,
} from "./exoplanetMultipleTopologyCatalog";

describe("multiple exoplanet-host topology snapshot", () => {
  it("classifies every NASA host with more than one reported star", () => {
    expect(EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT.summary).toEqual({
      multipleHosts: 437,
      matched: 273,
      unmatched: 163,
      ambiguous: 1,
      matchBasis: {
        "gaia-dr3": 204,
        hd: 2,
        hip: 39,
        identifier: 17,
        position: 11,
      },
      orbitCentres: {
        "stellar-component": 250,
        "subsystem-barycentre": 6,
        "system-barycentre": 3,
        unknown: 14,
      },
      topologySource: { msc: 69, wds: 204 },
    });
    expect(
      EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT.summary.matched +
        EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT.summary.unmatched +
        EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT.summary.ambiguous,
    ).toBe(EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT.summary.multipleHosts);
  });

  it("pins source revisions and keeps host identities unique", () => {
    expect(EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT.schemaVersion).toBe(2);
    expect(EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT.sources.msc.archiveSha256).toMatch(
      /^[a-f0-9]{64}$/,
    );
    expect(EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT.sources.wds.catalogSha256).toMatch(
      /^[a-f0-9]{64}$/,
    );
    expect(EXOPLANET_MULTIPLE_TOPOLOGIES_BY_HOST_ID.size).toBe(273);
    expect(EXOPLANET_MULTIPLE_TOPOLOGIES_BY_HOST_ID.get("nea:host:eps ind a")).toMatchObject({
      componentProperties: expect.arrayContaining([
        expect.objectContaining({
          nodeId: "msc-component-Ba",
          spectralType: "T1",
          massSolar: 0.05,
        }),
      ]),
    });
  });
});
