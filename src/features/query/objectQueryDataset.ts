import type { BlackHoleObject } from "../cosmos/blackHoleCatalog";
import type { BlackHoleMetadata } from "../cosmos/blackHoleTypes";
import { BLACK_HOLE_QUERY_DATASET_ID } from "./queryCapabilities";

export interface ObjectQueryEvidence {
  massPolicy: "selected-point-estimate";
  massNote: string;
  massUncertaintySolar: number | null;
  distanceNote: string;
  distanceBasis: BlackHoleMetadata["distanceBasis"];
  sources: { label: string; url: string }[];
}
export interface ObjectQueryRow {
  id: string;
  name: string;
  aliases: string[];
  object_kind: "black-hole";
  navigable: boolean;
  mass_solar: number | null;
  mass_class: BlackHoleMetadata["massClass"];
  activity: BlackHoleMetadata["activity"];
  distance_pc: number | null;
  distance_basis: BlackHoleMetadata["distanceBasis"];
  host_galaxy_id: string;
  evidence: ObjectQueryEvidence;
}
export interface ObjectQueryDataset {
  schemaVersion: 1;
  datasetId: typeof BLACK_HOLE_QUERY_DATASET_ID;
  snapshotId: string;
  sources: {
    catalogue: "Atlas black-hole catalogue";
    catalogueRevision: string;
    contractVersion: 1;
    policyVersion: "black-hole-point-estimates:1";
    coverage: string;
  };
  objects: ObjectQueryRow[];
}

/** Scientific projection only: no surface, shader, display radius or animation fields. */
export function createBlackHoleQueryDataset(
  objects: readonly BlackHoleObject[],
  catalogueRevision: string,
): ObjectQueryDataset {
  const data: ObjectQueryDataset = {
    schemaVersion: 1,
    datasetId: BLACK_HOLE_QUERY_DATASET_ID,
    snapshotId: "pending",
    sources: {
      catalogue: "Atlas black-hole catalogue",
      catalogueRevision,
      contractVersion: 1,
      policyVersion: "black-hole-point-estimates:1",
      coverage:
        "Curated local black-hole objects, not a complete census. No physical companion membership is provided. Mass filters use selected point estimates, not uncertainty intervals.",
    },
    objects: objects
      .filter((object) => !object.blackHole.candidate)
      .map((object): ObjectQueryRow => ({
        id: object.id,
        name: object.name,
        aliases: [...object.aliases],
        object_kind: "black-hole",
        navigable:
          Number.isFinite(object.raDegrees) &&
          Number.isFinite(object.decDegrees) &&
          Number.isFinite(object.distanceParsecs) &&
          object.distanceParsecs > 0,
        mass_solar:
          Number.isFinite(object.massSolar) && object.massSolar > 0 ? object.massSolar : null,
        mass_class: object.blackHole.massClass,
        activity: object.blackHole.activity,
        distance_pc:
          Number.isFinite(object.distanceParsecs) && object.distanceParsecs > 0
            ? object.distanceParsecs
            : null,
        distance_basis: object.blackHole.distanceBasis,
        host_galaxy_id: object.blackHole.hostGalaxyId,
        evidence: {
          massPolicy: "selected-point-estimate",
          massNote: object.blackHole.massNote,
          massUncertaintySolar: object.blackHole.massUncertaintySolar,
          distanceNote: object.blackHole.distanceNote,
          distanceBasis: object.blackHole.distanceBasis,
          sources: object.sources.map(({ label, url }) => ({ label, url })),
        },
      }))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
  };
  validateObjectQueryDataset(data);
  return data;
}

export function validateObjectQueryDataset(value: unknown): asserts value is ObjectQueryDataset {
  if (!value || typeof value !== "object") throw new Error("Invalid object catalogue.");
  const data = value as ObjectQueryDataset;
  if (
    data.schemaVersion !== 1 ||
    data.datasetId !== BLACK_HOLE_QUERY_DATASET_ID ||
    typeof data.snapshotId !== "string" ||
    !data.snapshotId ||
    !Array.isArray(data.objects) ||
    data.objects.length > 100_000
  )
    throw new Error("Unsupported object catalogue schema or size.");
  const sources = data.sources;
  if (
    !sources ||
    sources.catalogue !== "Atlas black-hole catalogue" ||
    typeof sources.catalogueRevision !== "string" ||
    !sources.catalogueRevision ||
    sources.contractVersion !== 1 ||
    sources.policyVersion !== "black-hole-point-estimates:1" ||
    typeof sources.coverage !== "string" ||
    !sources.coverage
  )
    throw new Error("Invalid object source metadata.");
  const ids = new Set<string>();
  for (const row of data.objects) {
    const evidence = row?.evidence;
    if (
      !row ||
      typeof row.id !== "string" ||
      !row.id ||
      ids.has(row.id) ||
      typeof row.name !== "string" ||
      !row.name ||
      !Array.isArray(row.aliases) ||
      row.aliases.some((alias) => typeof alias !== "string") ||
      row.object_kind !== "black-hole" ||
      typeof row.navigable !== "boolean" ||
      !["stellar-mass", "supermassive"].includes(row.mass_class) ||
      !["dormant", "accreting", "quiescent-nucleus"].includes(row.activity) ||
      !["individual-distance", "adopted-host-distance"].includes(row.distance_basis) ||
      typeof row.host_galaxy_id !== "string" ||
      ![row.mass_solar, row.distance_pc].every(
        (v) => v === null || (typeof v === "number" && Number.isFinite(v) && v > 0),
      ) ||
      !evidence ||
      evidence.massPolicy !== "selected-point-estimate" ||
      typeof evidence.massNote !== "string" ||
      typeof evidence.distanceNote !== "string" ||
      evidence.distanceBasis !== row.distance_basis ||
      !(
        evidence.massUncertaintySolar === null ||
        (Number.isFinite(evidence.massUncertaintySolar) && evidence.massUncertaintySolar >= 0)
      ) ||
      !Array.isArray(evidence.sources) ||
      evidence.sources.length < 1 ||
      evidence.sources.some(
        (source) =>
          typeof source.label !== "string" ||
          typeof source.url !== "string" ||
          !/^https:\/\//.test(source.url),
      )
    )
      throw new Error("Invalid or duplicate object query row or evidence.");
    ids.add(row.id);
  }
}
