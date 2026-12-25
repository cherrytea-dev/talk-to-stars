import { PLANCK_2018_BASE_LCDM } from "./nearbyCosmicWebCoordinates";
import {
  PLANCK_2018_L11_COSMOLOGY,
  PLANCK_2018_LAST_SCATTERING_EVENT,
} from "./observableUniverseCoordinates";

export type ObservableUniverseProvenance =
  | "observed-component-separated"
  | "quality-mask"
  | "derived-inpainted"
  | "model-derived"
  | "display-derived";

export type ObservableUniverseLayerId =
  | "deep-time-volume"
  | "cmb-temperature"
  | "cmb-confidence-mask"
  | "cmb-inpainted-temperature"
  // Retained only for compatibility with legacy bonus snapshots; never rendered.
  | "cosmic-history-shells"
  | "particle-horizon";

export interface ObservableUniverseLayerContract {
  id: ObservableUniverseLayerId;
  provenance: ObservableUniverseProvenance;
  sourceField: string | null;
  radialMeaning: "last-scattering-surface" | "quality-coverage" | "cosmic-time" | "causal-limit";
  scientificRole: string;
}

export interface ObservableUniverseSourceGate {
  authorityVerified: boolean;
  publicUseTermsVerified: boolean;
  retrievalRecorded: boolean;
  checksumRecorded: boolean;
  healpixFrameVerified: boolean;
  maskVerified: boolean;
  beamVerified: boolean;
  cosmologyVersionPinned: boolean;
}

export const PLANCK_PR3_SMICA_L11_SOURCE = Object.freeze({
  id: "planck-pr3-smica-full-mission-r3.00",
  authority: "Planck Collaboration via NASA/IPAC IRSA",
  release: "PR3 (2018)",
  product: "Planck full-mission SMICA CMB temperature and polarization map",
  sourceFile: "COM_CMB_IQU-smica_2048_R3.00_full.fits",
  sourceUrl:
    "https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/maps/component-maps/cmb/COM_CMB_IQU-smica_2048_R3.00_full.fits",
  previewUrl:
    "https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/previews/COM_CMB_IQU-smica_2048_R3.00_full/index.html",
  documentationUrl: "https://irsa.ipac.caltech.edu/data/Planck/release_3/docs/README.html",
  terms: {
    url: "https://irsa.ipac.caltech.edu/data_use_terms.html",
    access: "public",
    usage: "no usage restrictions",
    explicitOpenLicenceIdentifier: null,
    acknowledgementRequiredByProject: true,
  },
  sourceByteSize: 2_013_312_960,
  sourceMd5: "ee2fc49a2eb70c2eca0d582e4aae5d05",
  sourceMd5Provenance: "Zenodo record 14173099 mirror metadata",
  sourceSha256: "60952c645eb33d151905ddf5837477e15ca02a3261feca4ceca3c3feece4f9ac",
  retrieval: {
    checkedAt: "2026-11-16T14:11:28Z",
    lastModified: "2018-06-04T09:47:13Z",
    etag: '"7800b7c0-56dcdd16f2a40"',
    method: "complete HTTP byte-range stream from the official IRSA source",
  },
  mapPaperDoi: "10.1051/0004-6361/201833881",
  cosmologyPaperDoi: PLANCK_2018_BASE_LCDM.sourceDoi,
  nativeProduct: {
    format: "FITS BINTABLE HEALPix",
    frame: "Galactic",
    ordering: "NESTED",
    nside: 2048,
    pixelCount: 50_331_648,
    componentSeparationMethod: "SMICA",
    observedTemperatureField: "I_STOKES",
    temperatureUnit: "K_CMB",
    confidenceMaskField: "TMASK",
    inpaintedTemperatureField: "I_STOKES_INP",
    inpaintingMaskField: "TMASKINP",
    effectiveIntensityBeamField: "INT_BEAM",
    effectiveIntensityBeamMultipoles: [0, 4096],
  },
  admission: {
    temperature: "admitted-with-confidence-mask",
    inpaintedTemperature: "display-candidate-with-derived-inpainted-provenance",
    polarization: "not-admitted-in-first-l11-pilot",
    rawSourceBundled: false,
    runtimeAssetBuilt: true,
    runtimeAsset: {
      path: "/assets/observable-universe/cmb-temperature.bin",
      manifestPath: "/assets/observable-universe/cmb-runtime-manifest.json",
      nside: 256,
      ordering: "NESTED",
      frame: "Galactic",
      schemaVersion: 1,
    },
  },
} as const);

export const L11_COSMOLOGY_CONTRACT = Object.freeze({
  id: "l11-planck-2018-base-lcdm-v1",
  cosmologyId: PLANCK_2018_BASE_LCDM.id,
  model: PLANCK_2018_BASE_LCDM.model,
  hubbleConstantKmPerSecondPerMpc: PLANCK_2018_BASE_LCDM.hubbleConstantKmPerSecondPerMpc,
  matterDensityParameter: PLANCK_2018_BASE_LCDM.matterDensityParameter,
  darkEnergyDensityParameter: PLANCK_2018_BASE_LCDM.darkEnergyDensityParameter,
  sourceDoi: PLANCK_2018_BASE_LCDM.sourceDoi,
  radialCosmologyId: PLANCK_2018_L11_COSMOLOGY.id,
  radiationDensityParameter: PLANCK_2018_L11_COSMOLOGY.radiationDensityParameter,
  matterRadiationEqualityRedshift: PLANCK_2018_L11_COSMOLOGY.matterRadiationEqualityRedshift,
  lastScatteringRedshift: PLANCK_2018_LAST_SCATTERING_EVENT.redshift,
  scope:
    "Pinned reference cosmology for redshift, lookback, comoving-distance and horizon derivations; not a direct measurement by the SMICA map.",
} as const);

export const OBSERVABLE_UNIVERSE_LAYER_CONTRACT: readonly ObservableUniverseLayerContract[] =
  Object.freeze([
    {
      id: "deep-time-volume",
      provenance: "model-derived",
      sourceField: null,
      radialMeaning: "cosmic-time",
      scientificRole:
        "Deterministic statistical flight volume between the DESI pilot and last scattering; not a catalogue or direct observation",
    },
    {
      id: "cmb-temperature",
      provenance: "observed-component-separated",
      sourceField: "I_STOKES",
      radialMeaning: "last-scattering-surface",
      scientificRole: "Planck full-mission SMICA temperature anisotropy with its confidence mask",
    },
    {
      id: "cmb-confidence-mask",
      provenance: "quality-mask",
      sourceField: "TMASK",
      radialMeaning: "quality-coverage",
      scientificRole: "Separates admitted SMICA pixels from masked foreground-sensitive regions",
    },
    {
      id: "cmb-inpainted-temperature",
      provenance: "derived-inpainted",
      sourceField: "I_STOKES_INP",
      radialMeaning: "last-scattering-surface",
      scientificRole:
        "Optional continuous display field; it must never be labelled as directly observed sky",
    },
  ]);

export const AUDITED_PLANCK_PR3_SMICA_L11_GATE: Readonly<ObservableUniverseSourceGate> =
  Object.freeze({
    authorityVerified: true,
    publicUseTermsVerified: true,
    retrievalRecorded: true,
    checksumRecorded: true,
    healpixFrameVerified: true,
    maskVerified: true,
    beamVerified: true,
    cosmologyVersionPinned: true,
  });

export function getObservableUniverseSourceBlockers(gate: ObservableUniverseSourceGate) {
  return (Object.entries(gate) as [keyof ObservableUniverseSourceGate, boolean][])
    .filter(([, passed]) => !passed)
    .map(([name]) => name);
}

export function canPublishObservableUniverseSource(gate: ObservableUniverseSourceGate) {
  return getObservableUniverseSourceBlockers(gate).length === 0;
}
