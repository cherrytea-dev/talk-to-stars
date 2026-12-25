import type { BlackHoleObject } from "../cosmos/blackHoleCatalog";
import { BLACK_HOLE_PAIR_RECORDS, type BlackHolePairRecord } from "./blackHolePairCatalog";

/** Only securely classified, individually measured components become physical targets. */
export function getPairedBlackHoles(
  records: readonly BlackHolePairRecord[] = BLACK_HOLE_PAIR_RECORDS,
): readonly BlackHoleObject[] {
  return records.flatMap((pair) =>
    pair.components.flatMap((component): BlackHoleObject[] => {
      if (
        component.confidence !== "secure" ||
        !component.mass ||
        !component.position ||
        !pair.distanceParsecs ||
        !Number.isFinite(pair.distanceParsecs) ||
        pair.distanceParsecs <= 0 ||
        !Number.isFinite(component.mass.solar) ||
        component.mass.solar <= 0 ||
        !Number.isFinite(component.position.raDegrees) ||
        component.position.raDegrees < 0 ||
        component.position.raDegrees >= 360 ||
        !Number.isFinite(component.position.decDegrees) ||
        Math.abs(component.position.decDegrees) > 90
      )
        return [];
      const massSolar = component.mass.solar;
      return [
        {
          id: component.id,
          name: component.name,
          aliases: component.aliases,
          landmarkType: "black-hole",
          ...component.position,
          distanceParsecs: pair.distanceParsecs,
          arrivalDistanceParsecs: 0,
          physicalRadiusKm: (2 * 6.6743e-11 * massSolar * 1.98847e30) / (299_792_458 ** 2 * 1000),
          massSolar,
          color: component.activity === "accreting" ? "#ffb26b" : "#9ebbd5",
          status: "Observed",
          summary: `${component.name}. ${pair.note}`,
          representation:
            "Published nuclear position at an adopted host distance. Component depth is unresolved. The physical-scale Schwarzschild illustration uses the existing black-hole renderer; disk orientation and plasma appearance are illustrative. No host surface or nuclear stellar population is inferred.",
          blackHole: {
            hostGalaxyId: pair.host.id,
            hostGalaxyName: pair.host.name,
            hostGalaxyGroupId: "unassigned-galaxy-group",
            massClass: massSolar >= 1_000_000 ? "supermassive" : "stellar-mass",
            evidence: component.evidence,
            activity: component.activity,
            massUncertaintySolar: null,
            massNote: component.mass.note,
            distanceBasis: "adopted-host-distance",
            distanceNote: `Adopted ${pair.distanceParsecs / 1e6} Mpc literature host distance; individual depth is unresolved.`,
            positionEpoch: "J2000",
            positionNote: `${pair.source.label}, ${pair.source.locator}. Static observed projection; no orbital propagation.`,
            companion: pair.components
              .filter((c) => c.id !== component.id)
              .map((c) => c.name)
              .join("; "),
            orbitalPeriodDays: null,
            referenceInclinationDegrees: 85,
          },
          sources: [{ label: pair.source.label, url: pair.source.url }],
        },
      ];
    }),
  );
}
