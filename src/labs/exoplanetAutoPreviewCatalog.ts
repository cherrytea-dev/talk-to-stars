import {
  EXOPLANET_APPEARANCE_SOURCE,
  getAppearanceEvidence,
} from "../features/stellar/exoplanetAppearanceCatalog";
import { ADMITTED_EXOPLANET_CATALOG } from "../features/stellar/admittedExoplanetCatalog";
import { EXOMOON_SYSTEMS, type ExtrasolarBody } from "../features/stellar/exomoonCatalog";
import { ALL_KNOWN_EXOPLANETS } from "../features/stellar/stellarSystemCatalog";

// Imported dynamically only when the surface-review controls are mounted.
export const EXOPLANET_AUTO_PREVIEW_SOURCE = EXOPLANET_APPEARANCE_SOURCE;
export { getAppearanceEvidence };
export const EXOPLANET_AUTO_PREVIEW_PLANETS: readonly ExtrasolarBody[] = [
  ...EXOMOON_SYSTEMS.flatMap(({ host, moons }) => [host, ...moons]),
  ...ALL_KNOWN_EXOPLANETS,
  ...ADMITTED_EXOPLANET_CATALOG,
]
  .filter((planet) => !planet.fictional)
  .sort((a, b) => a.name.localeCompare(b.name));
