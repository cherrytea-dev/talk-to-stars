export interface TwoMrsContractFixtureCase {
  id: string;
  provenance: "synthetic-contract-fixture";
  observed: {
    galacticLongitudeDegrees: number;
    galacticLatitudeDegrees: number;
    czBarycentricKmPerSecond: number | null;
    czUncertaintyKmPerSecond: number | null;
  };
  derived: {
    comovingDistanceMpc: null;
    cosmologyId: null;
    peculiarVelocityCorrectionId: null;
  };
  expectedInsideSurveyFootprint: boolean;
}

export const TWO_MRS_CONTRACT_FIXTURE: readonly TwoMrsContractFixtureCase[] = Object.freeze([
  {
    id: "general-latitude-boundary-nearby",
    provenance: "synthetic-contract-fixture",
    observed: {
      galacticLongitudeDegrees: 180,
      galacticLatitudeDegrees: 5,
      czBarycentricKmPerSecond: -300,
      czUncertaintyKmPerSecond: 4,
    },
    derived: {
      comovingDistanceMpc: null,
      cosmologyId: null,
      peculiarVelocityCorrectionId: null,
    },
    expectedInsideSurveyFootprint: true,
  },
  {
    id: "general-zone-of-avoidance",
    provenance: "synthetic-contract-fixture",
    observed: {
      galacticLongitudeDegrees: 180,
      galacticLatitudeDegrees: 4.999,
      czBarycentricKmPerSecond: 5_000,
      czUncertaintyKmPerSecond: 30,
    },
    derived: {
      comovingDistanceMpc: null,
      cosmologyId: null,
      peculiarVelocityCorrectionId: null,
    },
    expectedInsideSurveyFootprint: false,
  },
  {
    id: "bulge-latitude-boundary-distant",
    provenance: "synthetic-contract-fixture",
    observed: {
      galacticLongitudeDegrees: 0,
      galacticLatitudeDegrees: 8,
      czBarycentricKmPerSecond: 51_864,
      czUncertaintyKmPerSecond: 40,
    },
    derived: {
      comovingDistanceMpc: null,
      cosmologyId: null,
      peculiarVelocityCorrectionId: null,
    },
    expectedInsideSurveyFootprint: true,
  },
  {
    id: "bulge-zone-of-avoidance",
    provenance: "synthetic-contract-fixture",
    observed: {
      galacticLongitudeDegrees: 0,
      galacticLatitudeDegrees: 7.999,
      czBarycentricKmPerSecond: 12_000,
      czUncertaintyKmPerSecond: 35,
    },
    derived: {
      comovingDistanceMpc: null,
      cosmologyId: null,
      peculiarVelocityCorrectionId: null,
    },
    expectedInsideSurveyFootprint: false,
  },
  {
    id: "catalogue-record-without-redshift",
    provenance: "synthetic-contract-fixture",
    observed: {
      galacticLongitudeDegrees: 120,
      galacticLatitudeDegrees: 20,
      czBarycentricKmPerSecond: null,
      czUncertaintyKmPerSecond: null,
    },
    derived: {
      comovingDistanceMpc: null,
      cosmologyId: null,
      peculiarVelocityCorrectionId: null,
    },
    expectedInsideSurveyFootprint: true,
  },
]);
