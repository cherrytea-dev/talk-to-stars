import type { BlackHoleMetadata } from "../cosmos/blackHoleTypes";
import type { GalacticLandmark } from "../cosmos/galacticLandmarks";
import { COMPACT_BINARY_RECORDS, compactSource, compactIdentity } from "./compactBinarySnapshot";
/** Catalogue classification must be secure before a new physical BH is admitted. */
export function getImportedBlackHoles(
  existing: readonly GalacticLandmark[],
): readonly (GalacticLandmark & {
  blackHole: BlackHoleMetadata;
  massSolar: number;
  physicalRadiusKm: number;
  landmarkType: "black-hole";
})[] {
  const names = new Set(existing.flatMap((o) => [o.id, o.name, ...o.aliases].map(compactIdentity)));
  return COMPACT_BINARY_RECORDS.flatMap((r) => {
    if (
      r.compactKind !== "black-hole" ||
      r.confidence !== "secure" ||
      !r.compactMassSolar ||
      !r.distanceParsecs ||
      r.raDegrees === null ||
      r.decDegrees === null ||
      [r.id, r.name, ...r.aliases].some((n) => names.has(compactIdentity(n)))
    )
      return [];
    const source = compactSource(r.sourceId);
    return [
      {
        id: `${r.id}:compact`,
        name: r.name,
        aliases: r.aliases,
        landmarkType: "black-hole" as const,
        raDegrees: r.raDegrees,
        decDegrees: r.decDegrees,
        distanceParsecs: r.distanceParsecs,
        arrivalDistanceParsecs: 0,
        massSolar: r.compactMassSolar,
        physicalRadiusKm:
          (2 * 6.6743e-11 * r.compactMassSolar * 1.98847e30) / (299792458 ** 2 * 1000),
        color: "#ffb26b",
        status: "Observed" as const,
        summary: `Catalogue black hole in ${r.name}; component membership and source reliability flags are retained separately.`,
        representation:
          "Physical-scale illustrative Schwarzschild disk, not a measured disk or companion surface; orientation is assumed. No jet or outburst reconstruction.",
        sources: [{ label: source.label, url: source.url }],
        blackHole: {
          hostGalaxyId: r.hostGalaxyId ?? "milky-way",
          hostGalaxyName: "Milky Way",
          massClass: "stellar-mass" as const,
          evidence: "binary-dynamics" as const,
          activity: "accreting" as const,
          massUncertaintySolar: null,
          massNote: `Catalogue Mx; source flag ${r.evidence.Mx_flag ?? "unspecified"}, reference ${r.evidence.Mx_ref ?? r.sourceRow}.`,
          distanceBasis: "individual-distance" as const,
          distanceNote: r.distanceBasis,
          positionEpoch: "J2000",
          positionNote: "Published binary direction; proper motion not propagated.",
          companion: r.spectralType ?? "Catalogue donor (properties incomplete)",
          orbitalPeriodDays: r.periodDays,
          referenceInclinationDegrees: 85,
        },
      },
    ];
  });
}
