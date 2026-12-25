export const MULTIPLE_SYSTEM_QUERY_DATASET_ID = "atlas-multiple-systems";
export const COMPONENT_KINDS = [
  "star",
  "white-dwarf",
  "brown-dwarf",
  "neutron-star",
  "black-hole",
  "unknown",
] as const;
export type ComponentKind = (typeof COMPONENT_KINDS)[number];
export const COMPONENT_COUNT_FIELDS = [
  "ordinary_star_count",
  "white_dwarf_count",
  "brown_dwarf_count",
  "neutron_star_count",
  "black_hole_count",
  "without_brown_dwarf_count",
] as const;
export type ComponentCountField = (typeof COMPONENT_COUNT_FIELDS)[number];
export interface MultipleSystemEvidence {
  sourceKey: string;
  sourceRecord: string;
  referenceKeys?: string[];
  declaredCount: number | null;
  members: [string, ComponentKind][];
  sources?: { label: string; url: string }[];
}
export interface MultipleSystemQueryRow extends Record<ComponentCountField, number | null> {
  id: string;
  name: string;
  aliases: string[];
  navigable: boolean;
  component_count: number | null;
  resolved_component_count: number;
  component_kinds: ComponentKind[];
  membership_complete: boolean;
  classification_complete: boolean;
  distance_pc: number | null;
  evidence: MultipleSystemEvidence;
}
export interface MultipleSystemQueryDataset {
  schemaVersion: 1;
  datasetId: typeof MULTIPLE_SYSTEM_QUERY_DATASET_ID;
  snapshotId: string;
  sources: {
    systemCounts: string;
    catalogueRevision: string;
    contractVersion: 1;
    policyVersion: "catalogued-stellar-components:1";
    coverage: string;
    references: Record<string, { label: string; url: string }>;
  };
  multipleSystems: MultipleSystemQueryRow[];
}
export function componentCounts(
  members: readonly (readonly [string, ComponentKind])[],
  total: number | null,
): Pick<
  MultipleSystemQueryRow,
  ComponentCountField | "classification_complete" | "component_kinds" | "resolved_component_count"
> {
  const unique = new Map(members);
  if (unique.size !== members.length) throw new Error("Duplicate physical component identity.");
  const kinds = [...new Set(unique.values())].sort();
  const complete = total !== null && total === unique.size && !kinds.includes("unknown");
  const count = (kind: ComponentKind) =>
    complete ? members.filter((m) => m[1] === kind).length : null;
  return {
    classification_complete: complete,
    component_kinds: kinds,
    resolved_component_count: unique.size,
    ordinary_star_count: count("star"),
    white_dwarf_count: count("white-dwarf"),
    brown_dwarf_count: count("brown-dwarf"),
    neutron_star_count: count("neutron-star"),
    black_hole_count: count("black-hole"),
    without_brown_dwarf_count: complete ? total! - count("brown-dwarf")! : null,
  };
}
export function validateMultipleSystemQueryDataset(
  value: unknown,
): asserts value is MultipleSystemQueryDataset {
  const data = value as MultipleSystemQueryDataset;
  if (
    !data ||
    data.schemaVersion !== 1 ||
    data.datasetId !== MULTIPLE_SYSTEM_QUERY_DATASET_ID ||
    !data.snapshotId ||
    data.sources?.policyVersion !== "catalogued-stellar-components:1" ||
    data.sources.contractVersion !== 1 ||
    !data.sources.systemCounts ||
    !data.sources.coverage ||
    !data.sources.catalogueRevision ||
    !data.sources.references ||
    !Array.isArray(data.multipleSystems) ||
    data.multipleSystems.length > 20_000
  )
    throw new Error("Invalid multiple-system catalogue.");
  const ids = new Set<string>();
  const count = (n: unknown) =>
    n === null || (typeof n === "number" && Number.isSafeInteger(n) && n >= 0);
  for (const row of data.multipleSystems) {
    if (
      !row ||
      typeof row.id !== "string" ||
      !row.id ||
      ids.has(row.id) ||
      typeof row.name !== "string" ||
      !row.name ||
      !Array.isArray(row.aliases) ||
      row.aliases.some((a) => typeof a !== "string") ||
      typeof row.navigable !== "boolean" ||
      typeof row.membership_complete !== "boolean" ||
      !count(row.component_count) ||
      !Number.isSafeInteger(row.resolved_component_count) ||
      row.resolved_component_count < 0 ||
      !(
        row.distance_pc === null ||
        (typeof row.distance_pc === "number" &&
          Number.isFinite(row.distance_pc) &&
          row.distance_pc > 0)
      ) ||
      !row.evidence ||
      !Object.hasOwn(data.sources.references, row.evidence.sourceKey) ||
      typeof row.evidence.sourceRecord !== "string" ||
      !count(row.evidence.declaredCount) ||
      row.evidence.referenceKeys?.some((key) => !Object.hasOwn(data.sources.references, key)) ||
      !Array.isArray(row.evidence.members) ||
      row.evidence.members.some(
        (m) =>
          !Array.isArray(m) ||
          m.length !== 2 ||
          typeof m[0] !== "string" ||
          !m[0] ||
          !COMPONENT_KINDS.includes(m[1]),
      )
    )
      throw new Error("Invalid multiple-system row.");
    const expected = componentCounts(row.evidence.members, row.component_count);
    if (
      Object.entries(expected).some(
        ([key, v]) =>
          JSON.stringify(row[key as keyof MultipleSystemQueryRow]) !== JSON.stringify(v),
      ) ||
      (row.membership_complete && row.resolved_component_count !== row.component_count)
    )
      throw new Error("Inconsistent multiple-system count evidence.");
    ids.add(row.id);
  }
  for (const ref of Object.values(data.sources.references))
    if (!ref.label || !/^https:\/\//.test(ref.url))
      throw new Error("Invalid multiple-system source.");
}
