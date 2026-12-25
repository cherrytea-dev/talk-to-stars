import { describe, expect, it } from "vitest";

import {
  LOCAL_VOLUME_CATALOGUE_RECORDS,
  LOCAL_VOLUME_CATALOGUE_RECORDS_BY_ID,
  LOCAL_VOLUME_CATALOGUE_SNAPSHOT,
} from "./localVolumeCatalogSnapshot";

describe("UNGC Local Volume catalogue snapshot", () => {
  it("contains the distance-qualified census under stable unique IDs", () => {
    expect(LOCAL_VOLUME_CATALOGUE_RECORDS).toHaveLength(561);
    expect(LOCAL_VOLUME_CATALOGUE_RECORDS_BY_ID.size).toBe(561);
    expect(LOCAL_VOLUME_CATALOGUE_SNAPSHOT.summary.records).toBe(561);
    expect(LOCAL_VOLUME_CATALOGUE_SNAPSHOT.boundary).toMatchObject({
      frame: "heliocentric ICRS",
      maximumDistanceMpc: 8,
    });
  });

  it("keeps every radial coordinate inside L6 and never derives it from redshift", () => {
    expect(
      LOCAL_VOLUME_CATALOGUE_RECORDS.every(
        (record) =>
          record.radialCoordinate.kind === "direct-distance" &&
          record.radialCoordinate.distanceMpc > 0 &&
          record.radialCoordinate.distanceMpc <= 8,
      ),
    ).toBe(true);
    expect(LOCAL_VOLUME_CATALOGUE_SNAPSHOT.summary.maximumDistanceMpc).toBe(8);
  });

  it("preserves distance methods and published uncertainties", () => {
    expect(LOCAL_VOLUME_CATALOGUE_SNAPSHOT.summary.withDistanceUncertainty).toBe(271);
    expect(LOCAL_VOLUME_CATALOGUE_SNAPSHOT.summary.distanceMethod.TRGB).toBe(261);

    const ngc55 = LOCAL_VOLUME_CATALOGUE_RECORDS_BY_ID.get("ungc-ngc0055");
    expect(ngc55).toMatchObject({
      radialCoordinate: {
        distanceMpc: 2.13,
        method: "TRGB",
        distanceModulusError: 0.1,
      },
      morphology: {
        linearMajorKpc: 21.71,
        positionAngleDegrees: null,
      },
      provenance: {
        catalogue: "J/AJ/145/101/catalog",
        distanceCatalogue: "J/AJ/145/101/table6",
      },
    });
  });

  it("exposes UNGC environment evidence without claiming a stronger group catalogue", () => {
    expect(LOCAL_VOLUME_CATALOGUE_SNAPSHOT.summary.environment).toEqual({
      "dominant-neighbour-association": 315,
      field: 246,
      unknown: 0,
    });
    expect(
      LOCAL_VOLUME_CATALOGUE_RECORDS.every(
        (record) =>
          record.environment.basis === "UNGC main disturber and tidal index Theta1" &&
          (record.environment.kind !== "dominant-neighbour-association" ||
            record.environment.mainDisturber != null),
      ),
    ).toBe(true);
  });
});
