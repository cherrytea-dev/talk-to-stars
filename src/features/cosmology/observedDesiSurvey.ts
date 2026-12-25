import { decodeDesiEdrBinaryPack, type DesiEdrTracerKind } from "./desiEdrBinaryPack";

const DEFAULT_ASSET_URL = "/assets/cosmological-survey/cosmological-survey.bin";
const DEFAULT_MANIFEST_URL = "/assets/cosmological-survey/manifest.json";

export interface CosmologicalSurveyManifest {
  snapshotId: string;
  assets?: { aggregatePack?: { file: string; sha256: string; cells: number } };
  source: {
    catalogue: string;
    version: string;
    licence: string;
    sha256: string;
  };
  selection: {
    footprint: string;
    randomCatalogueIncluded: boolean;
    limitation: string;
  };
  sampling: { modulo: number };
  shells: readonly { redshift: number; lookbackTimeGyr: number; source: string }[];
  rosettes: readonly {
    id: number;
    sourceRecords: number;
    centreIcrsDegrees: { ra: number; dec: number };
    angularRadiusDegrees: number;
    minimumRedshift: number;
    maximumRedshift: number;
  }[];
  summary: {
    sourceRecords: number;
    displayTracers: number;
    rosettes: number;
    minimumRedshift: number;
    maximumRedshift: number;
    sourceCounts: Record<DesiEdrTracerKind, number>;
    displayCounts: Record<DesiEdrTracerKind, number>;
  };
}

export async function loadObservedDesiSurvey(signal?: AbortSignal) {
  const [packResponse, manifestResponse] = await Promise.all([
    fetch(DEFAULT_ASSET_URL, { signal }),
    fetch(DEFAULT_MANIFEST_URL, { signal }),
  ]);
  if (!packResponse.ok) throw new Error(`Bundled DESI pack returned HTTP ${packResponse.status}`);
  if (!manifestResponse.ok)
    throw new Error(`Bundled DESI manifest returned HTTP ${manifestResponse.status}`);
  const [buffer, manifest]: [ArrayBuffer, CosmologicalSurveyManifest] = await Promise.all([
    packResponse.arrayBuffer(),
    manifestResponse.json(),
  ]);
  const pack = decodeDesiEdrBinaryPack(buffer);
  if (
    pack.header.sourceSha256 !== manifest.source.sha256 ||
    pack.header.tracerCount !== manifest.summary.displayTracers
  ) {
    throw new Error("DESI pack and manifest describe different snapshots");
  }
  return { pack, manifest };
}

export type DesiObservedCell = readonly [
  tracer: DesiEdrTracerKind,
  pixel: number,
  redshiftBin: number,
  count: number,
  raDegrees: number,
  decDegrees: number,
  distanceGlyr: number,
];

export async function loadObservedDesiCells(
  manifest: CosmologicalSurveyManifest,
): Promise<readonly DesiObservedCell[] | undefined> {
  const asset = manifest.assets?.aggregatePack;
  if (!asset) return undefined;
  const digest = Uint8Array.from(asset.sha256.match(/../g) ?? [], (byte) => parseInt(byte, 16));
  const response = await fetch(new URL(asset.file, new URL(DEFAULT_MANIFEST_URL, location.href)), {
    integrity: `sha256-${btoa(String.fromCharCode(...digest))}`,
  });
  if (!response.ok) throw new Error(`Bundled DESI cells returned HTTP ${response.status}`);
  const data = await response.json();
  if (
    data.schemaVersion !== 1 ||
    data.sourceSha256 !== manifest.source.sha256 ||
    !Array.isArray(data.cells) ||
    data.cells.length !== asset.cells
  ) {
    throw new Error("DESI cells and manifest describe different snapshots");
  }
  return data.cells;
}
