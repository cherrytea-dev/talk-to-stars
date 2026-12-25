/** Curated stable-record link for the extended Sagittarius dwarf. The UNGC
 * abbreviated alias was not caught by the original name-key deduplication.
 * Both source rows are retained; Atlas adopts McConnachie's centre/distance.
 */
export const LOCAL_VOLUME_IDENTITY_REDIRECTS: ReadonlyMap<string, string> = new Map([
  ["ungc-sag-dsph", "mcconnachie-sagittarius-dsph"],
]);

export const LOCAL_VOLUME_MERGED_ALIASES: ReadonlyMap<string, readonly string[]> = new Map([
  ["mcconnachie-sagittarius-dsph", ["Sag dSph", "Sgr dSph", "NAME Sgr dSph", "ungc-sag-dsph"]],
]);

export function resolveGalaxyIdentity(id: string) {
  return LOCAL_VOLUME_IDENTITY_REDIRECTS.get(id) ?? id;
}
