import { describe, expect, it } from "vitest";

import {
  AUDITED_TWO_MRS_SOURCE_GATE,
  canPublishNearbyCosmicWebSource,
  getNearbyCosmicWebSourceBlockers,
  INITIAL_TWO_MRS_SOURCE_GATE,
  isInsideTwoMrsSkyFootprint,
  NEARBY_COSMIC_WEB_LAYER_CONTRACT,
  TWO_MRS_SOURCE_AUDIT,
  TWO_MRS_SOURCE_CANDIDATE,
} from "./nearbyCosmicWebContract";
import { TWO_MRS_CONTRACT_FIXTURE } from "./twoMrsContractFixture";

describe("L9 nearby cosmic web contract", () => {
  it("pins the published 2MRS selection facts without inventing a hard radial edge", () => {
    expect(TWO_MRS_SOURCE_CANDIDATE).toMatchObject({
      catalogueId: "NASA HEASARC twomassrsc",
      recordCount: 44_599,
      selection: { limitingKsMagnitude: 11.75 },
      publishedCoverage: {
        skyFraction: 0.91,
        redshiftCompleteness: 0.976,
        characterisedDepthMpc: 300,
        characterisedDepthIsHardCut: false,
      },
    });
    expect(TWO_MRS_SOURCE_CANDIDATE.frame.comovingDistance).toBe(
      "runtime-model-derived-with-versioned-cosmology",
    );
    expect(TWO_MRS_SOURCE_CANDIDATE.frame.atlasProjectionId).toBe(
      "2mrs-barycentric-cz-to-planck18-comoving-v1",
    );
    expect(TWO_MRS_SOURCE_CANDIDATE.frame.angular).toBe("FK5/J2000");
  });

  it("preserves the larger Galactic bulge exclusion inside the survey mask", () => {
    expect(isInsideTwoMrsSkyFootprint(0, 7.9)).toBe(false);
    expect(isInsideTwoMrsSkyFootprint(0, 8)).toBe(true);
    expect(isInsideTwoMrsSkyFootprint(180, 4.9)).toBe(false);
    expect(isInsideTwoMrsSkyFootprint(180, 5)).toBe(true);
    expect(isInsideTwoMrsSkyFootprint(30, 5)).toBe(true);
    expect(isInsideTwoMrsSkyFootprint(330, -5)).toBe(true);
    expect(isInsideTwoMrsSkyFootprint(360, -7.9)).toBe(false);
    expect(isInsideTwoMrsSkyFootprint(Number.NaN, 40)).toBe(false);
  });

  it("keeps catalogue, aggregate, inferred and coverage layers semantically separate", () => {
    expect(NEARBY_COSMIC_WEB_LAYER_CONTRACT).toEqual([
      expect.objectContaining({
        id: "redshift-tracers",
        provenance: "catalogued",
        contributesCatalogueRecords: true,
        radialMeaning: "observed-redshift",
      }),
      expect.objectContaining({
        id: "density-tiles",
        provenance: "aggregate",
        contributesCatalogueRecords: false,
        radialMeaning: "observed-redshift",
      }),
      expect.objectContaining({
        id: "named-structures",
        provenance: "inferred",
        contributesCatalogueRecords: false,
      }),
      expect.objectContaining({
        id: "survey-coverage",
        provenance: "coverage",
        pickKind: "survey-mask",
      }),
    ]);
  });

  it("keeps production closed until licence, snapshot checksum and frame are verified", () => {
    expect(canPublishNearbyCosmicWebSource(INITIAL_TWO_MRS_SOURCE_GATE)).toBe(false);
    expect(getNearbyCosmicWebSourceBlockers(INITIAL_TWO_MRS_SOURCE_GATE)).toEqual([
      "licenceVerified",
      "retrievalRecorded",
      "checksumRecorded",
      "frameVerified",
    ]);
    expect(
      canPublishNearbyCosmicWebSource({
        authorityVerified: true,
        licenceVerified: true,
        retrievalRecorded: true,
        checksumRecorded: true,
        frameVerified: true,
        selectionVerified: true,
      }),
    ).toBe(true);
  });

  it("records the public NASA HEASARC snapshot and closes the redistribution gate", () => {
    expect(TWO_MRS_SOURCE_AUDIT).toMatchObject({
      primaryTable: "NASA HEASARC twomassrsc",
      retrieval: {
        byteSize: 4_900_528,
        sha256: "8292ad44849444c26787936a97cd42d4a0ee18894cf312ec171a4e682aab3e29",
      },
      records: {
        total: 44_599,
        withBarycentricCz: 43_533,
        withoutBarycentricCz: 1_066,
      },
      rights: { bundledRedistributionVerified: true },
    });
    expect(getNearbyCosmicWebSourceBlockers(AUDITED_TWO_MRS_SOURCE_GATE)).toEqual([]);
    expect(canPublishNearbyCosmicWebSource(AUDITED_TWO_MRS_SOURCE_GATE)).toBe(true);
  });

  it("uses a synthetic boundary fixture without inventing model-derived distances", () => {
    for (const fixtureCase of TWO_MRS_CONTRACT_FIXTURE) {
      expect(
        isInsideTwoMrsSkyFootprint(
          fixtureCase.observed.galacticLongitudeDegrees,
          fixtureCase.observed.galacticLatitudeDegrees,
        ),
        fixtureCase.id,
      ).toBe(fixtureCase.expectedInsideSurveyFootprint);
      expect(fixtureCase.derived).toEqual({
        comovingDistanceMpc: null,
        cosmologyId: null,
        peculiarVelocityCorrectionId: null,
      });
    }
  });
});
