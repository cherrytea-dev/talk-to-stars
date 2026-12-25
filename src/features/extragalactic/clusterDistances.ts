import snapshotJson from "./data/clusterDistances.snapshot.json";

export interface ClusterDistanceMeasurement {
  id: string;
  sourceId: "ngvs-2024" | "acs-2009";
  catalogueId: string;
  aliases: readonly string[];
  raDegrees: number | null;
  decDegrees: number | null;
  distanceMpc: number;
  uncertaintyMpc: number;
  distanceModulus: number;
  modulusUncertainty: number;
  quality: "q1" | "q2" | "q3" | "published" | "blue-calibration";
  notes: readonly string[];
}

interface ClusterDistanceSource {
  id: ClusterDistanceMeasurement["sourceId"];
  title: string;
  method: "SBF";
  url: string;
  publicationUrl: string;
  downloadUrl: string;
  bibcode: string;
  sha256: string;
  retrievedAt: string;
  rows: number;
  zeroPointSystematicMag: number;
  calibration: string;
}

export const CLUSTER_DISTANCE_SNAPSHOT = snapshotJson as {
  schemaVersion: 1;
  snapshotId: string;
  sources: readonly ClusterDistanceSource[];
  measurements: readonly ClusterDistanceMeasurement[];
};
export const CLUSTER_DISTANCE_SOURCES_BY_ID = new Map(
  CLUSTER_DISTANCE_SNAPSHOT.sources.map((source) => [source.id, source]),
);
const measurementsByCatalogueId = new Map<string, ClusterDistanceMeasurement[]>();
for (const measurement of CLUSTER_DISTANCE_SNAPSHOT.measurements) {
  const rows = measurementsByCatalogueId.get(measurement.catalogueId) ?? [];
  rows.push(measurement);
  measurementsByCatalogueId.set(measurement.catalogueId, rows);
}

/** Exact VCC/FCC identifiers only. No proximity or fuzzy-name assignment. */
export function getClusterDistanceCandidates(
  catalogueId: string,
): readonly ClusterDistanceMeasurement[] {
  return measurementsByCatalogueId.get(catalogueId) ?? [];
}

/** Preserve native calibrations and correlated estimates; never average them.
 * Space-based ACS is preferred for its tighter errors. NGVS q1/q2 extends
 * coverage. q3 remains in the snapshot, but is not a placement coordinate.
 */
export function selectClusterDistance(candidates: readonly ClusterDistanceMeasurement[]) {
  return (
    candidates.find((row) => row.sourceId === "acs-2009") ??
    candidates.find((row) => row.sourceId === "ngvs-2024" && row.quality !== "q3") ??
    null
  );
}

export function getClusterDistanceBasis(catalogueId: string, meanDistanceMpc: number) {
  const candidates = getClusterDistanceCandidates(catalogueId);
  const measurement = selectClusterDistance(candidates);
  if (!measurement)
    return {
      kind: "cluster-mean-plane" as const,
      measurement: null,
      candidates,
      distanceMpc: meanDistanceMpc,
      note: `${meanDistanceMpc.toFixed(1)} Mpc cluster mean; not an individual galaxy distance. ${candidates.length ? "Only low-quality NGVS q3 estimates are available; not used for placement." : "No matched individual SBF estimate in the bundled catalogues."}`,
    };
  const source = CLUSTER_DISTANCE_SOURCES_BY_ID.get(measurement.sourceId)!;
  return {
    kind: "individual-distance" as const,
    measurement,
    candidates,
    distanceMpc: measurement.distanceMpc,
    note: `${measurement.distanceMpc.toFixed(2)} ± ${measurement.uncertaintyMpc.toFixed(2)} Mpc · SBF · ${source.title}. Published random uncertainty; a separate ${source.zeroPointSystematicMag.toFixed(2)} mag calibration systematic applies. ${measurement.notes.join(" ")}`.trim(),
  };
}
