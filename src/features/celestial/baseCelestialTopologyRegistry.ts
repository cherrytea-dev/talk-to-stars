import { EXOMOON_TOPOLOGIES } from "../stellar/exomoonCatalog";
import { authorMode } from "../../app/authorMode";
import { MEOWSA_SYSTEM_TOPOLOGY } from "../fictional/meowsaSystemTopology";
import { SOLAR_CELESTIAL_TOPOLOGIES } from "../solar/solarSystemTopology";
import { SCIENTIFIC_STELLAR_SYSTEM_TOPOLOGIES } from "../stellar/knownStellarSystemTopologies";
import { createCelestialTopologyRegistry } from "./celestialTopologyRegistry";

/** Curated systems that exist independently of the generated exoplanet-host catalogue. */
export const BASE_CELESTIAL_SYSTEM_TOPOLOGIES = [
  ...SOLAR_CELESTIAL_TOPOLOGIES,
  ...EXOMOON_TOPOLOGIES,
  ...SCIENTIFIC_STELLAR_SYSTEM_TOPOLOGIES,
  ...(authorMode ? [MEOWSA_SYSTEM_TOPOLOGY] : []),
] as const;

export const BASE_CELESTIAL_TOPOLOGY_REGISTRY = createCelestialTopologyRegistry(
  BASE_CELESTIAL_SYSTEM_TOPOLOGIES,
);
