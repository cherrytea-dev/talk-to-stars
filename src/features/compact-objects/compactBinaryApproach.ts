import { BLACK_HOLE_CATALOG, getBlackHoleSystemId } from "../cosmos/blackHoleCatalog";
import { COMPACT_BINARY_RECORDS, compactIdentity } from "./compactBinarySnapshot";
import { icrsDistanceToDisplayPosition } from "../stellar/coordinates";
import { AU_DISPLAY_UNITS } from "../solar/solarUnits";
/** Preserve discovery through canvas selection/free flight, independent of catalogue search. */
export const COMPACT_BINARY_APPROACH_ANCHORS = BLACK_HOLE_CATALOG.flatMap((hole) => {
  const ids = new Set([hole.id, hole.name, ...hole.aliases].map(compactIdentity));
  const r = COMPACT_BINARY_RECORDS.find((r) =>
    [r.id, r.name, ...r.aliases].some((n) => ids.has(compactIdentity(n))),
  );
  if (!r) return [];
  const axis =
    r.companionMassSolar && r.periodDays
      ? Math.cbrt((hole.massSolar + r.companionMassSolar) * (r.periodDays / 365.25) ** 2)
      : 0;
  return [
    {
      systemId: getBlackHoleSystemId(hole.id),
      objectIds: [hole.id],
      position: icrsDistanceToDisplayPosition(
        hole.raDegrees,
        hole.decDegrees,
        hole.distanceParsecs,
      ),
      radius:
        Math.max(0.01, axis * (1 + (r.eccentricity ?? 0)), r.tertiary?.projectedSeparationAu ?? 0) *
        AU_DISPLAY_UNITS,
    },
  ];
});
