import type {
  SystemOrbitRelation,
  SystemTopologyValue,
} from "../celestial/celestialSystemTopology";
import { AU_KM } from "../solar/solarUnits";
import { rocheVolumeRadius } from "./rocheGeometry";

interface BinaryOrbitParameters {
  compactMass: number | null;
  companionMass: number | null;
  periodDays: number | null;
  eccentricity?: number | null;
  modelledPeriod?: boolean;
  modelledEccentricity?: boolean;
  sourceId: string;
  compactNodeId?: string;
}

export function binarySeparationAu(totalMassSolar: number, periodDays: number) {
  return Math.cbrt(totalMassSolar * (periodDays / 365.25) ** 2);
}

export function companionRocheRadiusSolar(
  compactMass: number,
  companionMass: number,
  periodDays: number,
  filling: number,
) {
  return (
    (filling *
      rocheVolumeRadius(companionMass / compactMass) *
      binarySeparationAu(compactMass + companionMass, periodDays) *
      AU_KM) /
    695700
  );
}

export function binaryComponentOrbits({
  compactMass,
  companionMass,
  periodDays,
  eccentricity,
  modelledPeriod,
  modelledEccentricity,
  sourceId,
  compactNodeId = "compact",
}: BinaryOrbitParameters): SystemOrbitRelation[] {
  const value = (
    n: number,
    basis: SystemTopologyValue<number>["basis"],
  ): SystemTopologyValue<number> =>
    basis === "illustrative" ? { value: n, basis } : { value: n, basis, sourceId };
  return [compactNodeId, "donor"].map((orbiterId): SystemOrbitRelation => {
    const orbit: SystemOrbitRelation = {
      id: orbiterId + "-orbit",
      orbiterId,
      centreId: "inner-barycentre",
      binding: "bound",
      basis: "real",
      sourceId,
      geometry: { kind: "unknown" },
    };
    if (
      !compactMass ||
      !companionMass ||
      !periodDays ||
      periodDays <= 0 ||
      (eccentricity != null && (eccentricity < 0 || eccentricity >= 1))
    )
      return orbit;
    const total = compactMass + companionMass;
    const compact = orbiterId === compactNodeId;
    orbit.geometry = {
      kind: "keplerian",
      semimajorAxisAu: value(
        (binarySeparationAu(total, periodDays) * (compact ? companionMass : compactMass)) / total,
        "modelled",
      ),
      orbitalPeriodDays: value(periodDays, modelledPeriod ? "modelled" : "real"),
      eccentricity: value(
        eccentricity ?? 0,
        eccentricity == null ? "illustrative" : modelledEccentricity ? "modelled" : "real",
      ),
      meanAnomalyAtEpochDegrees: value(180, "illustrative"),
      argumentPeriapsisDegrees: value(compact ? 180 : 0, "illustrative"),
    };
    return orbit;
  });
}
