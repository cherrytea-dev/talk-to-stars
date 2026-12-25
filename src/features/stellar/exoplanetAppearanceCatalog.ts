import snapshot from "./data/exoplanetAppearanceEvidence.snapshot.json";
import {
  decodeAppearanceEvidence,
  type AppearanceEvidenceSnapshot,
  type AppearanceMeasurement,
  type ExoplanetAppearanceEvidence,
} from "./exoplanetAppearanceEvidence";
import { resolveExoplanetAppearance } from "./exoplanetAppearancePolicy";
import type { AssetDisplayMode } from "../solar/assetManifest";
import type { ExtrasolarBody } from "./exomoonCatalog";

/** Shared, lazy evidence chunk for the Atlas and Visual Lab. */
export const EXOPLANET_APPEARANCE_SOURCE = snapshot as AppearanceEvidenceSnapshot;
export const EXOPLANET_APPEARANCE_EVIDENCE = decodeAppearanceEvidence(EXOPLANET_APPEARANCE_SOURCE);

const unavailable: AppearanceMeasurement = {
  value: null,
  errorPlus: null,
  errorMinus: null,
  limit: null,
  origin: "unknown",
  referenceUrl: null,
};

/** Keep conditional radius fits separate from the confirmed-planet NASA snapshot. */
export function getAppearanceEvidence(
  body: ExtrasolarBody,
): ExoplanetAppearanceEvidence | undefined {
  if (!("radiusErrors" in body)) return EXOPLANET_APPEARANCE_EVIDENCE.get(body.name);
  return {
    radius: {
      value: body.radiusEarth,
      errorMinus: -body.radiusErrors[0],
      errorPlus: body.radiusErrors[1],
      limit: 0,
      origin: "published-fit",
      referenceUrl: body.sourceUrl,
    },
    mass: unavailable,
    massProvenance: "unknown",
    equilibriumTemperature: unavailable,
  };
}

export function getCataloguedExoplanetAppearance(
  planet: ExtrasolarBody,
  mode: AssetDisplayMode = "visual",
) {
  return resolveExoplanetAppearance(planet, getAppearanceEvidence(planet), mode);
}
