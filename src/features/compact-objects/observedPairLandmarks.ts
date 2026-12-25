import type { GalacticLandmark } from "../cosmos/galacticLandmarks";
import { BLACK_HOLE_PAIR_RECORDS } from "./blackHolePairCatalog";

/** Observation admission is independent of the confirmed physical black-hole inventory. */
export const OBSERVED_PAIR_LANDMARKS: readonly GalacticLandmark[] = BLACK_HOLE_PAIR_RECORDS.flatMap(
  (pair) => {
    const observation = pair.observation;
    if (!observation || !pair.distanceParsecs || pair.distanceParsecs <= 0) return [];
    return pair.components.map((component): GalacticLandmark => ({
      id: component.id,
      name: component.name,
      aliases: component.aliases,
      landmarkType: "radio-core",
      raDegrees: observation.anchor.raDegrees,
      decDegrees: observation.anchor.decDegrees,
      distanceParsecs: pair.distanceParsecs!,
      arrivalDistanceParsecs: pair.publishedSeparationParsecs * 2,
      color: "#8bd8ff",
      status: "Observed",
      summary: `${component.name}: observed radio core; candidate supermassive black hole. Individual mass unknown. ${pair.note}`,
      representation:
        "Symbolic radio-core marker with a constant screen size, not a stellar surface, accretion disk or event horizon. The static observed projection preserves source offsets in both display modes. No component masses or unique orbit inferred.",
      catalogueContext: {
        systemId: pair.id,
        hostGalaxyId: pair.host.id,
        hostGalaxyName: pair.host.name,
        galaxyGroupId: "unassigned-galaxy-group",
        positionNote: observation.registrationNote,
        distanceNote: observation.distanceNote,
      },
      sources: [
        { label: pair.source.label, url: pair.source.url },
        {
          label: "Bordeaux VLBI Image Database · ICRF3 S/X system direction",
          url: observation.anchor.sourceUrl,
        },
      ],
    }));
  },
);

export const OBSERVED_PAIR_LANDMARKS_BY_ID = new Map(OBSERVED_PAIR_LANDMARKS.map((o) => [o.id, o]));
