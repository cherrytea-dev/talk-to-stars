import { CONSTELLATION_NAMES_BY_ID } from "../cosmos/constellationNames";
export const CONSTELLATION_QUERY_DATASET_ID = "atlas-constellation-figure-stars";
export interface ConstellationQueryEvidence {
  figureMembership: string;
  distanceBasis: string;
  sources: { label: string; url: string }[];
}
export interface ConstellationQueryRow {
  id: string;
  name: string;
  aliases: string[];
  navigable: boolean;
  constellation_id: string[];
  distance_pc: number | null;
  evidence: ConstellationQueryEvidence;
}
export interface ConstellationQueryDataset {
  schemaVersion: 1;
  datasetId: typeof CONSTELLATION_QUERY_DATASET_ID;
  snapshotId: string;
  sources: {
    constellationFigures: string;
    catalogueRevision: string;
    contractVersion: 1;
    coverage: string;
  };
  stars: ConstellationQueryRow[];
}
export function validateConstellationQueryDataset(
  value: unknown,
): asserts value is ConstellationQueryDataset {
  if (!value || typeof value !== "object") throw new Error("Invalid constellation-star catalogue.");
  const data = value as ConstellationQueryDataset;
  if (
    data.schemaVersion !== 1 ||
    data.datasetId !== CONSTELLATION_QUERY_DATASET_ID ||
    typeof data.snapshotId !== "string" ||
    !data.snapshotId ||
    !Array.isArray(data.stars) ||
    data.stars.length > 100_000 ||
    !data.sources?.constellationFigures ||
    !data.sources.catalogueRevision ||
    data.sources.contractVersion !== 1 ||
    !data.sources.coverage
  )
    throw new Error("Unsupported constellation-star catalogue.");
  const ids = new Set<string>();
  for (const r of data.stars) {
    if (
      !r ||
      !/^hip-\d+$/.test(r.id) ||
      ids.has(r.id) ||
      typeof r.name !== "string" ||
      !r.name ||
      !Array.isArray(r.aliases) ||
      r.aliases.some((s) => typeof s !== "string") ||
      typeof r.navigable !== "boolean" ||
      !Array.isArray(r.constellation_id) ||
      !r.constellation_id.length ||
      new Set(r.constellation_id).size !== r.constellation_id.length ||
      r.constellation_id.some((id) => !CONSTELLATION_NAMES_BY_ID.has(id)) ||
      !(
        r.distance_pc === null ||
        (typeof r.distance_pc === "number" && Number.isFinite(r.distance_pc) && r.distance_pc > 0)
      ) ||
      (r.navigable && r.distance_pc === null) ||
      !r.evidence?.figureMembership ||
      !r.evidence.distanceBasis ||
      !Array.isArray(r.evidence.sources) ||
      !r.evidence.sources.length ||
      r.evidence.sources.some((s) => !s.label || !/^https:\/\//.test(s.url))
    )
      throw new Error("Invalid constellation-star row or evidence.");
    ids.add(r.id);
  }
}
