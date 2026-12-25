import { BASE_CELESTIAL_SYSTEM_TOPOLOGIES } from "./baseCelestialTopologyRegistry";
import { createCelestialTopologyRegistry } from "./celestialTopologyRegistry";

export const CURRENT_CELESTIAL_SYSTEM_TOPOLOGIES = BASE_CELESTIAL_SYSTEM_TOPOLOGIES;

/** Eager curated systems. The generated exoplanet registry is loaded on demand. */
export const CURRENT_CELESTIAL_TOPOLOGY_REGISTRY = createCelestialTopologyRegistry(
  CURRENT_CELESTIAL_SYSTEM_TOPOLOGIES,
);
