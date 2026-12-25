import type { MultipleStarRecord } from "../stellar/multipleStarCatalogTypes";
import {
  componentCounts,
  type ComponentKind,
  type MultipleSystemQueryRow,
} from "./multipleSystemQueryDataset";

/** Classifications require source evidence; renderer fallbacks and ambiguous L spectra are not science. */
export function sourceComponentKind(
  spectral: string | undefined,
  reviewed?: ComponentKind,
): ComponentKind {
  if (reviewed) return reviewed;
  const s = spectral?.trim().toUpperCase() ?? "";
  if (!s || /[?+:]/.test(s)) return "unknown";
  if (/^(WD|D[ABCOQXZ])(?:[0-9.]|$)/.test(s)) return "white-dwarf";
  if (/^[OBAFGKM][0-9.]/.test(s) || /^W[CNOR][0-9.]/.test(s)) return "star";
  return "unknown";
}
export function projectMultipleStarRecord(
  record: MultipleStarRecord,
  reviewed: ReadonlyMap<string, ComponentKind> = new Map(),
): MultipleSystemQueryRow {
  const aggregates = new Set(
    record.subsystems.map((s) => s.parent).filter((p) => p !== "*" && p !== "t"),
  );
  const leaves = [
    ...new Set(
      record.subsystems
        .flatMap((s) => [s.primary, s.secondary])
        .filter((id) => !aggregates.has(id)),
    ),
  ];
  const members: [string, ComponentKind][] = leaves.map((label) => {
    const component = record.components.find((c) => c.label === label);
    const id = component?.objectId ?? `msc:${record.wds}:${label}`;
    return [id, sourceComponentKind(component?.spectralType, reviewed.get(id))];
  });
  // Distinct identities outrank raw source rows; contradictory counts stay unknown.
  const unique = [...new Map(members).entries()];
  const total = unique.length > record.declaredStarCount ? null : record.declaredStarCount;
  return {
    id: record.id,
    name: record.name,
    aliases: [...record.aliases],
    navigable: record.capabilities.spatialNavigation,
    component_count: total,
    ...componentCounts(unique, total),
    membership_complete: record.capabilities.topology === "complete" && unique.length === total,
    distance_pc: record.anchor?.distanceParsecs ?? null,
    evidence: {
      sourceKey: record.source,
      sourceRecord: record.id,
      declaredCount: record.declaredStarCount,
      members: unique,
    },
  };
}
