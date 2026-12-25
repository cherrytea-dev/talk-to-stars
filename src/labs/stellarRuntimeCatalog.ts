import { CONSTELLATION_FIGURE_STELLAR_OBJECTS } from "../features/cosmos/constellationSkyFigures";

/** L3 starts with the canonical HIP figure vertices; legacy named duplicates stay data-only. */
export function getInitialStellarRuntimeObjects() {
  return [...CONSTELLATION_FIGURE_STELLAR_OBJECTS];
}
