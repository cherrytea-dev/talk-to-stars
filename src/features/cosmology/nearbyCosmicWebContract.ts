export type NearbyCosmicWebProvenance = "catalogued" | "aggregate" | "inferred" | "coverage";

export type NearbyCosmicWebPickKind =
  "catalogue-record" | "density-tile" | "inferred-structure" | "survey-mask";

export interface NearbyCosmicWebLayerContract {
  id: "redshift-tracers" | "density-tiles" | "named-structures" | "survey-coverage";
  provenance: NearbyCosmicWebProvenance;
  pickKind: NearbyCosmicWebPickKind;
  contributesCatalogueRecords: boolean;
  radialMeaning: "observed-redshift" | "model-derived-comoving" | "not-applicable";
}

export interface NearbyCosmicWebSourceGate {
  authorityVerified: boolean;
  licenceVerified: boolean;
  retrievalRecorded: boolean;
  checksumRecorded: boolean;
  frameVerified: boolean;
  selectionVerified: boolean;
}

export const TWO_MRS_SOURCE_CANDIDATE = Object.freeze({
  id: "2mrs-2012",
  name: "2MASS Redshift Survey",
  catalogueId: "NASA HEASARC twomassrsc",
  publicationDoi: "10.1088/0067-0049/199/2/26",
  vizierDoi: "10.26093/cds/vizier.21990026",
  catalogueUrl: "https://heasarc.gsfc.nasa.gov/W3Browse/all/twomassrsc.html",
  openDataUrl: "https://catalog.data.gov/dataset/2mass-redshift-survey-2mrs-catalog",
  recordCount: 44_599,
  selection: {
    limitingKsMagnitude: 11.75,
    generalMinimumAbsoluteGalacticLatitudeDegrees: 5,
    bulgeLongitudeHalfWidthDegrees: 30,
    bulgeMinimumAbsoluteGalacticLatitudeDegrees: 8,
  },
  publishedCoverage: {
    skyFraction: 0.91,
    redshiftCompleteness: 0.976,
    characterisedDepthMpc: 300,
    characterisedDepthIsHardCut: false,
  },
  frame: {
    angular: "FK5/J2000",
    radial: "catalogue cz in the solar-system barycentric frame",
    comovingDistance: "runtime-model-derived-with-versioned-cosmology",
    atlasProjectionId: "2mrs-barycentric-cz-to-planck18-comoving-v1",
  },
  role: "first-nearby-cosmic-web-source-candidate",
} as const);

export const TWO_MRS_SOURCE_AUDIT = Object.freeze({
  status: "publishable-nasa-heasarc-snapshot",
  auditedAt: "2026-11-13",
  primaryTable: "NASA HEASARC twomassrsc",
  catalogueLastModified: "2024-09-16",
  retrieval: {
    method: "NASA HEASARC Xamin stream API",
    url: "https://heasarc.gsfc.nasa.gov/xamin/query?table=twomassrsc&format=stream&messages=none&colfilters=dec%2Cnoround&resultmax=50000&fields=name%2Cra%2Cdec%2Clii%2Cbii%2Cks_mag_0%2Cks_mag_0_error%2Cradial_velocity%2Cradial_velocity_error%2Cradial_velocity_source%2Cref_radial_velocity",
    retrievedAt: "2026-11-13T16:37:15Z",
    byteSize: 4_900_528,
    sha256: "8292ad44849444c26787936a97cd42d4a0ee18894cf312ec171a4e682aab3e29",
  },
  records: {
    total: 44_599,
    withBarycentricCz: 43_533,
    withoutBarycentricCz: 1_066,
    minimumCzKmPerSecond: -300,
    maximumCzKmPerSecond: 51_864,
  },
  schema: {
    stableIdentityColumn: "name",
    angularFrame: "FK5/J2000",
    radialFrame: "solar-system-barycentric",
    observedColumns: [
      "ra",
      "dec",
      "lii",
      "bii",
      "ks_mag_0",
      "radial_velocity",
      "radial_velocity_error",
    ],
    modelDerivedDistanceIncluded: false,
  },
  rights: {
    uri: "https://www.usa.gov/government-works",
    scientificUseAndCitationDocumented: true,
    bundledRedistributionVerified: true,
    requiredAcknowledgements: [
      "Huchra et al. (2012), 2012ApJS..199...26H",
      "NASA HEASARC 2MASS Redshift Survey catalogue twomassrsc",
    ],
  },
} as const);

export const NEARBY_COSMIC_WEB_LAYER_CONTRACT: readonly NearbyCosmicWebLayerContract[] =
  Object.freeze([
    {
      id: "redshift-tracers",
      provenance: "catalogued",
      pickKind: "catalogue-record",
      contributesCatalogueRecords: true,
      radialMeaning: "observed-redshift",
    },
    {
      id: "density-tiles",
      provenance: "aggregate",
      pickKind: "density-tile",
      contributesCatalogueRecords: false,
      radialMeaning: "observed-redshift",
    },
    {
      id: "named-structures",
      provenance: "inferred",
      pickKind: "inferred-structure",
      contributesCatalogueRecords: false,
      radialMeaning: "model-derived-comoving",
    },
    {
      id: "survey-coverage",
      provenance: "coverage",
      pickKind: "survey-mask",
      contributesCatalogueRecords: false,
      radialMeaning: "not-applicable",
    },
  ]);

export const INITIAL_TWO_MRS_SOURCE_GATE: Readonly<NearbyCosmicWebSourceGate> = Object.freeze({
  authorityVerified: true,
  licenceVerified: false,
  retrievalRecorded: false,
  checksumRecorded: false,
  frameVerified: false,
  selectionVerified: true,
});

export const AUDITED_TWO_MRS_SOURCE_GATE: Readonly<NearbyCosmicWebSourceGate> = Object.freeze({
  authorityVerified: true,
  licenceVerified: true,
  retrievalRecorded: true,
  checksumRecorded: true,
  frameVerified: true,
  selectionVerified: true,
});

export function getNearbyCosmicWebSourceBlockers(gate: NearbyCosmicWebSourceGate) {
  return (Object.entries(gate) as [keyof NearbyCosmicWebSourceGate, boolean][])
    .filter(([, passed]) => !passed)
    .map(([name]) => name);
}

export function canPublishNearbyCosmicWebSource(gate: NearbyCosmicWebSourceGate) {
  return getNearbyCosmicWebSourceBlockers(gate).length === 0;
}

export function isInsideTwoMrsSkyFootprint(
  galacticLongitudeDegrees: number,
  galacticLatitudeDegrees: number,
) {
  if (
    !Number.isFinite(galacticLongitudeDegrees) ||
    !Number.isFinite(galacticLatitudeDegrees) ||
    Math.abs(galacticLatitudeDegrees) > 90
  ) {
    return false;
  }
  const longitude = normalizeSignedDegrees(galacticLongitudeDegrees);
  const minimumLatitude =
    Math.abs(longitude) < TWO_MRS_SOURCE_CANDIDATE.selection.bulgeLongitudeHalfWidthDegrees
      ? TWO_MRS_SOURCE_CANDIDATE.selection.bulgeMinimumAbsoluteGalacticLatitudeDegrees
      : TWO_MRS_SOURCE_CANDIDATE.selection.generalMinimumAbsoluteGalacticLatitudeDegrees;
  return Math.abs(galacticLatitudeDegrees) >= minimumLatitude;
}

function normalizeSignedDegrees(degrees: number) {
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}
