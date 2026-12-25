/** Display light curve, not recovered photometry or a shock-breakout simulation.
 * Historical visibility constraints: Omand et al., arXiv:2404.19017v2, section 2.2.
 * The five-day rise, interpolation and optical halo sizes are presentation choices.
 */
export function getCrabSupernovaFlash(ageDays: number) {
  const days = Math.max(0, ageDays);
  const rise = Math.min(1, days / 5);
  const peak = rise * rise * (3 - 2 * rise);
  const brightPhase = Math.exp(-Math.max(0, Math.min(days, 23) - 5) / 45);
  const tail = Math.exp(-Math.max(0, days - 23) / 70);
  const fade = Math.max(0, Math.min(1, (730 - days) / 80));
  const intensity = peak * brightPhase * tail * fade * fade * (3 - 2 * fade);
  const nearPeak = Math.max(0, 1 - Math.abs(days - 5) / 3);
  return {
    intensity,
    fieldGlare: 0.72 * nearPeak * nearPeak * (3 - 2 * nearPeak),
    // Optical glare footprints in reference field units, independent of gas expansion.
    coreSizeField: 0.006,
    haloSizeField: 0.035 * (0.65 + 0.35 * Math.sqrt(intensity)),
  };
}
