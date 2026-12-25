import type { FlightSnapshot } from "../engine/state/urlState";
import { KNOWN_STELLAR_SYSTEMS_BY_ID } from "../features/stellar/stellarSystemCatalog";
import { CONSTELLATION_FIGURE_STELLAR_OBJECTS } from "../features/cosmos/constellationSkyFigures";

/** L3 starts with the canonical HIP figure vertices; legacy named duplicates stay data-only. */
export function getInitialStellarRuntimeObjects() {
  return [...CONSTELLATION_FIGURE_STELLAR_OBJECTS];
}

/** An explicit catalogue selection can add planets to a built-in stellar host. */
export function getInitialCataloguedSystemId(snapshot: FlightSnapshot | null) {
  if (snapshot?.cataloguedSystemId) return snapshot.cataloguedSystemId;
  const hostId = snapshot?.hostChain?.stellarSystemId;
  return hostId && !KNOWN_STELLAR_SYSTEMS_BY_ID.has(hostId) ? hostId : undefined;
}
