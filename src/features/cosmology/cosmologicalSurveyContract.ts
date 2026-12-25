export type CosmologicalSurveyProvenance = "catalogued" | "aggregate" | "coverage" | "derived";

export type CosmologicalSurveyPickKind =
  | "catalogue-record"
  | "aggregate-cell"
  | "redshift-shell"
  | "survey-footprint"
  | "derived-coordinate";

export interface CosmologicalSurveyLayerContract {
  id: "tracers" | "observed-cells" | "lookback-shells" | "survey-footprint" | "comoving-projection";
  provenance: CosmologicalSurveyProvenance;
  pickKind: CosmologicalSurveyPickKind;
  radialMeaning: "observed-redshift" | "model-derived-lookback" | "coverage" | "derived-comoving";
}

export interface CosmologicalSurveySourceGate {
  authorityVerified: boolean;
  licenceVerified: boolean;
  retrievalRecorded: boolean;
  checksumRecorded: boolean;
  frameVerified: boolean;
  selectionVerified: boolean;
}

export const DESI_EDR_EPOVIZ_SOURCE = Object.freeze({
  id: "desi-edr-epoviz-v1.0",
  name: "DESI EDR Visualization and Outreach Catalog",
  release: "EDR",
  version: "1.0",
  catalogueUrl: "https://data.desi.lbl.gov/public/edr/vac/edr/epoviz/v1.0/",
  documentationUrl: "https://data.desi.lbl.gov/doc/releases/edr/vac/epoviz/",
  sourceFile: "EDR-Viz-Outreach-VAC.csv.gz",
  sourceSha256: "83a4c4c4c4e8eb309e6a71459b3e6087113b82ef03edeeb09752ce368443b6d6",
  licence: "CC-BY-4.0",
  recordCount: 669_377,
  rosetteCount: 20,
  sourceFrame: {
    angular: "ICRS/J2000 right ascension and declination",
    radial: "observed spectroscopic redshift",
    cartesian: "present-day comoving coordinates under the DESI fiducial cosmology",
    units: "Glyr",
  },
  tracerCodes: {
    0: "QSO",
    1: "ELG",
    2: "LRG",
    3: "BGS",
  },
  selection: {
    QSO: { minimumRedshift: 0.01, maximumRedshift: 3.5 },
    ELG: { minimumRedshift: 0.6, maximumRedshift: 3.5 },
    LRG: { minimumRedshift: 0.01, maximumRedshift: 1.4 },
    BGS: { minimumRedshift: 0.01, maximumRedshift: 1.0 },
    duplicatePriority: ["QSO", "ELG", "LRG", "BGS"],
    note: "Official VAC confidence cuts and assigned-location filtering; not a clustering-complete random catalogue.",
  },
  role: "first-cosmological-survey-light-cone-pilot",
} as const);

export const DESI_EDR_EPOVIZ_SOURCE_AUDIT = Object.freeze({
  status: "publishable-official-desi-vac",
  auditedAt: "2026-11-13",
  retrieval: {
    url: `${DESI_EDR_EPOVIZ_SOURCE.catalogueUrl}${DESI_EDR_EPOVIZ_SOURCE.sourceFile}`,
    byteSize: 30_257_963,
    sha256: DESI_EDR_EPOVIZ_SOURCE.sourceSha256,
    publishedChecksumFile: "edr_epoviz_v1.0.sha256sum",
  },
  records: {
    total: DESI_EDR_EPOVIZ_SOURCE.recordCount,
    minimumRedshift: 0.010232689027809782,
    maximumRedshift: 3.499647835442646,
    QSO: 54_084,
    ELG: 261_489,
    LRG: 125_174,
    BGS: 228_630,
  },
  rights: {
    licence: DESI_EDR_EPOVIZ_SOURCE.licence,
    acknowledgementRequired: true,
    bundledRedistributionVerified: true,
  },
} as const);

export const COSMOLOGICAL_SURVEY_LAYER_CONTRACT: readonly CosmologicalSurveyLayerContract[] =
  Object.freeze([
    {
      id: "tracers",
      provenance: "catalogued",
      pickKind: "catalogue-record",
      radialMeaning: "observed-redshift",
    },
    {
      id: "observed-cells",
      provenance: "aggregate",
      pickKind: "aggregate-cell",
      radialMeaning: "observed-redshift",
    },
    {
      id: "lookback-shells",
      provenance: "derived",
      pickKind: "redshift-shell",
      radialMeaning: "model-derived-lookback",
    },
    {
      id: "survey-footprint",
      provenance: "coverage",
      pickKind: "survey-footprint",
      radialMeaning: "coverage",
    },
    {
      id: "comoving-projection",
      provenance: "derived",
      pickKind: "derived-coordinate",
      radialMeaning: "derived-comoving",
    },
  ]);

export const L10_EVOLVING_WEB_VISUAL_CONTRACT = Object.freeze({
  id: "l10-desi-calibrated-multiscale-web-v4",
  provenance: "hybrid-model",
  role: "freely navigable cellular web joining the observed nearby web to a statistical all-sky volume",
  radialMeaning:
    "radius follows comoving distance; optional colour follows the smoothed DESI tracer-class selection by radius",
  boundaryBridge:
    "observed 2MRS density kernels share L9 coordinates only during the L9-to-L10 transition; the statistical field is continuous through the overlap",
  observedOverlay:
    "DESI EDR shows catalogued tracer positions in detail and full-source counts by sky cell, redshift and tracer class in the distant view",
  visualLabVariants: [
    "full-volume-baseline",
    "density-ridges",
    "thin-slice",
    "voronoi-kinematic-morphology-prototype",
    "survey-matched-morphology",
    "chromatic-tracer-morphology",
    "radial-desi-gradient-morphology",
    "observed-desi",
  ],
  productionVisual:
    "Atlas Visual uses the multiscale morphology with optional radial DESI colours and an independently switchable DESI beam overlay",
  productionMorphologyGate:
    "connected voids, walls, filaments and nodes remain legible in overview and inside-flight views without presenting prototype topology as observation",
  limitations: [
    "not a unique reconstruction of the unobserved Universe",
    "not a precision N-body simulation",
    "statistical ridges and nodes must not be read as catalogued filaments or clusters",
  ],
} as const);

export const AUDITED_DESI_EDR_EPOVIZ_GATE: Readonly<CosmologicalSurveySourceGate> = Object.freeze({
  authorityVerified: true,
  licenceVerified: true,
  retrievalRecorded: true,
  checksumRecorded: true,
  frameVerified: true,
  selectionVerified: true,
});

export function getCosmologicalSurveySourceBlockers(gate: CosmologicalSurveySourceGate) {
  return (Object.entries(gate) as [keyof CosmologicalSurveySourceGate, boolean][])
    .filter(([, passed]) => !passed)
    .map(([name]) => name);
}

export function canPublishCosmologicalSurveySource(gate: CosmologicalSurveySourceGate) {
  return getCosmologicalSurveySourceBlockers(gate).length === 0;
}
