import { describe, expect, it } from "vitest";

import {
  LOCAL_GROUP_CATALOGUE_RECORDS,
  LOCAL_GROUP_CATALOGUE_RECORDS_BY_ID,
  LOCAL_GROUP_CATALOGUE_SNAPSHOT,
} from "./localGroupCatalogSnapshot";

describe("McConnachie Local Group catalogue snapshot", () => {
  it("contains every source row under a stable unique ID", () => {
    expect(LOCAL_GROUP_CATALOGUE_RECORDS).toHaveLength(102);
    expect(LOCAL_GROUP_CATALOGUE_RECORDS_BY_ID.size).toBe(102);
    expect(LOCAL_GROUP_CATALOGUE_SNAPSHOT.summary.records).toBe(102);
  });

  it("keeps measured J2000 directions separate from radial-coordinate availability", () => {
    expect(
      LOCAL_GROUP_CATALOGUE_RECORDS.every(
        (record) =>
          Number.isFinite(record.astrometry.raDegrees) &&
          record.astrometry.raDegrees >= 0 &&
          record.astrometry.raDegrees < 360 &&
          Number.isFinite(record.astrometry.decDegrees) &&
          record.astrometry.decDegrees >= -90 &&
          record.astrometry.decDegrees <= 90 &&
          record.astrometry.frame === "ICRS" &&
          record.astrometry.epoch === "J2000",
      ),
    ).toBe(true);
    expect(LOCAL_GROUP_CATALOGUE_SNAPSHOT.summary.radialCoordinate).toEqual({
      "direct-distance": 101,
      missing: 1,
    });
    const directionOnly = LOCAL_GROUP_CATALOGUE_RECORDS.find(
      (record) => record.radialCoordinate.kind === "missing",
    );
    expect(directionOnly?.name).toBe("The Galaxy");
    expect(directionOnly?.radialCoordinate.distanceParsecs).toBeNull();
    expect(
      LOCAL_GROUP_CATALOGUE_RECORDS.filter(
        (record) => record.radialCoordinate.kind === "direct-distance",
      ).every((record) => (record.radialCoordinate.distanceParsecs ?? 0) > 0),
    ).toBe(true);
  });

  it("preserves asymmetric distance uncertainties and source references", () => {
    expect(LOCAL_GROUP_CATALOGUE_SNAPSHOT.summary.withDistanceUncertainty).toBe(99);
    const andromeda = LOCAL_GROUP_CATALOGUE_RECORDS_BY_ID.get("mcconnachie-andromeda");

    expect(andromeda).toMatchObject({
      aliases: expect.arrayContaining(["M31", "NGC 224", "UGC 454"]),
      membership: { subgroup: "andromeda", association: "andromeda" },
      astrometry: { frame: "ICRS", epoch: "J2000" },
      radialCoordinate: {
        kind: "direct-distance",
        distanceParsecs: 783_000,
        uncertaintyPlusParsecs: 25_000,
        uncertaintyMinusParsecs: 25_000,
      },
      provenance: {
        catalogue: "J/AJ/144/4/catalog",
      },
    });
    expect(andromeda?.radialCoordinate.referenceCode).not.toBeNull();
  });

  it("retains morphology and H I fields without turning them into display geometry", () => {
    expect(LOCAL_GROUP_CATALOGUE_SNAPSHOT.summary.withPositionAngle).toBe(88);
    expect(LOCAL_GROUP_CATALOGUE_SNAPSHOT.summary.withEllipticity).toBe(91);
    expect(LOCAL_GROUP_CATALOGUE_SNAPSHOT.summary.withHiMass).toBeGreaterThan(20);
    expect(
      LOCAL_GROUP_CATALOGUE_RECORDS.some((record) => record.classification.hasSurroundingStream),
    ).toBe(true);
  });
});
