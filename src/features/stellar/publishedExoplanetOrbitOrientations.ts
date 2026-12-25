import type { ExoplanetValueBasis } from "./exoplanetImportPolicy";

export interface PublishedExoplanetOrbitOrientation {
  externalId: string;
  inclinationDegrees: number;
  longitudeAscendingNodeDegrees: number;
  basis: ExoplanetValueBasis;
  sourceUrl: string;
}

/**
 * Published 3D orbit solutions that are not retained by the compact NASA
 * import snapshot. Nodal longitudes may use a source-defined reference plane;
 * PH1 fixes the Aa-Ab node to zero and reports the planet's relative node.
 */
export const PUBLISHED_EXOPLANET_ORBIT_ORIENTATIONS: readonly PublishedExoplanetOrbitOrientation[] =
  Object.freeze([
    Object.freeze({
      externalId: "nea:pscomppars:ph1 b",
      inclinationDegrees: 90.05,
      longitudeAscendingNodeDegrees: 0.89,
      basis: "real" as const,
      sourceUrl: "https://arxiv.org/abs/1210.3612",
    }),
  ]);

export const PUBLISHED_EXOPLANET_ORBIT_ORIENTATIONS_BY_EXTERNAL_ID = new Map(
  PUBLISHED_EXOPLANET_ORBIT_ORIENTATIONS.map((orientation) => [
    orientation.externalId,
    orientation,
  ]),
);
