import type { CatalogObject } from "../catalog/types";
import { SOLAR_OBJECTS_BY_ID } from "../features/solar/solarCatalog";
import type { ExtrasolarBody } from "../features/stellar/exomoonCatalog";

export type PlanetaryComparisonBody = CatalogObject | ExtrasolarBody;

/** Object uses physical diameters, independent of display scale and orbital magnification. */
export function planetaryDiameterComparison(body: PlanetaryComparisonBody) {
  const solar = "type" in body;
  if (solar && (body.physicalRadiusIsPlaceholder || body.id === "earth")) return null;
  if (!solar && body.radiusBasis === "illustrative") return null;
  const satellite = solar
    ? body.type === "moon"
    : "orbitCentreKind" in body && body.orbitCentreKind === "planet";
  const earth = SOLAR_OBJECTS_BY_ID.get("earth")!;
  const reference = satellite && body.id !== "moon" ? SOLAR_OBJECTS_BY_ID.get("moon")! : earth;
  const radiusKm = solar ? body.physicalRadiusKm : body.radiusEarth * earth.physicalRadiusKm;
  if (!Number.isFinite(radiusKm) || radiusKm <= 0) return null;
  return { reference: reference.name, ratio: radiusKm / reference.physicalRadiusKm };
}

/** Keep a common scale until the smaller glyph needs its own magnified frame. */
export function diameterComparison(ratio: number, reference: string, object: string) {
  const max = Math.max(1, ratio);
  const a = 72 / max;
  const b = (72 * ratio) / max;
  const small = Math.min(a, b);
  const zoom = small > 0 && small < 8 ? Math.ceil(24 / small) : 1;
  const label =
    zoom === 1
      ? "Shared linear diameter scale"
      : (a < b ? reference : object) +
        " shown at " +
        zoom.toLocaleString("en-US") +
        "× magnification";
  return { reference: a < b ? a * zoom : a, object: b < a ? b * zoom : b, label };
}

export function formatDiameterRatio(value: number) {
  return value > 0 && value < 0.01 ? Number(value.toPrecision(3)).toString() : value.toFixed(2);
}
