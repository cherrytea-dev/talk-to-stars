import snapshot from "./data/constellationNames.snapshot.json" with { type: "json" };

export interface ConstellationName {
  id: string;
  latinName: string;
  englishName: string;
  localized: Record<string, string>;
  aliases: string[];
}
export const CONSTELLATION_NAMES: readonly ConstellationName[] = snapshot.constellations;
export const CONSTELLATION_NAMES_BY_ID = new Map(CONSTELLATION_NAMES.map((row) => [row.id, row]));
export const CONSTELLATION_NAMES_SOURCE = snapshot.source;

/** Exact reference normalization, not fuzzy NLP or a physical-membership inference. */
export function normalizeConstellationName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .trim()
    .replace(/^(?:constellation\s+|созвезди[ея]\s+|the\s+|la\s+|le\s+|les\s+|l['’])/u, "")
    .replace(/[’']/g, "")
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const candidates = new Map<string, Set<string>>();
for (const row of CONSTELLATION_NAMES) {
  for (const alias of [row.id, row.latinName, ...row.aliases]) {
    const key = normalizeConstellationName(alias);
    const ids = candidates.get(key) ?? new Set<string>();
    ids.add(row.id);
    candidates.set(key, ids);
  }
}
export function resolveConstellationName(value: string): string | undefined {
  const ids = candidates.get(normalizeConstellationName(value));
  return ids?.size === 1 ? [...ids][0] : undefined;
}
export function constellationSearchAliases(id: string): string[] {
  const row = CONSTELLATION_NAMES_BY_ID.get(id);
  return row ? [...new Set([...row.aliases, ...row.aliases.map(normalizeConstellationName)])] : [];
}
