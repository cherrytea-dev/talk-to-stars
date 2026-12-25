/** Individually drawn catalogue stars, shared by curated, ATNF and Gaia layers.
 * Integrated sky/density backgrounds are not individual catalogue sources.
 */
export const STELLAR_MAX_VISIBLE_SOURCES = 10_000;

export function remainingStellarPointBudget(curatedCount: number, pulsarCount: number) {
  return Math.max(0, STELLAR_MAX_VISIBLE_SOURCES - curatedCount - pulsarCount);
}
