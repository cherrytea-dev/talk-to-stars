import { describe, expect, it } from "vitest";

import {
  CLUSTER_SCALE_GALAXIES,
  CLUSTER_SCALE_RECORDS,
  CLUSTER_SCALE_SNAPSHOT,
  CLUSTER_SCALE_STRUCTURES,
} from "./clusterScaleCatalog";

describe("L7 galaxy-cluster scale catalogue", () => {
  it("contains a compact bright census of Virgo and Fornax", () => {
    expect(CLUSTER_SCALE_RECORDS).toHaveLength(86);
    expect(CLUSTER_SCALE_SNAPSHOT.summary.byCluster).toEqual({
      "virgo-cluster": 70,
      "fornax-cluster": 16,
    });
    expect(new Set(CLUSTER_SCALE_RECORDS.map((record) => record.id)).size).toBe(86);
  });

  it("never presents a cluster mean plane as measured individual depth", () => {
    for (const record of CLUSTER_SCALE_RECORDS) {
      expect(record.radialCoordinate).toMatchObject({
        kind: "cluster-mean-plane",
        exactIndividualDepth: false,
      });
    }
    expect(
      CLUSTER_SCALE_GALAXIES.every(
        (galaxy) => galaxy.scientificRepresentation === "catalogue-marker",
      ),
    ).toBe(true);
  });

  it("keeps every member outside the eight-megaparsec Local Volume", () => {
    expect(CLUSTER_SCALE_GALAXIES.every((galaxy) => galaxy.distanceParsecs > 8_000_000)).toBe(true);
  });

  it("exposes cluster aggregates as catalogue groups without an area representation", () => {
    expect(
      CLUSTER_SCALE_STRUCTURES.map((structure) => ({
        id: structure.id,
        members: structure.memberCount,
        representation: structure.representation,
        status: structure.status,
      })),
    ).toEqual([
      {
        id: "virgo-cluster",
        members: 70,
        representation: "catalogue-member-group",
        status: "Derived",
      },
      {
        id: "fornax-cluster",
        members: 16,
        representation: "catalogue-member-group",
        status: "Derived",
      },
    ]);
    expect(
      CLUSTER_SCALE_STRUCTURES.every(
        (structure) =>
          structure.angularRadiusDegrees > 0 && structure.memberFootprintRadiusParsecs > 0,
      ),
    ).toBe(true);
  });
});
