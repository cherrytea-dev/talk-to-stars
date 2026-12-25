export interface BlackHoleMetadata {
  candidate?: boolean;
  hostGalaxyId: string;
  hostGalaxyName: string;
  /** Navigation context; an unassigned group must not imply Local Group membership. */
  hostGalaxyGroupId?: string;
  massClass: "stellar-mass" | "supermassive";
  evidence:
    | "stellar-dynamics"
    | "binary-dynamics"
    | "astrometry-and-radial-velocities"
    | "horizon-imaging"
    | "radio-core-motion"
    | "maser-dynamics";
  activity: "dormant" | "accreting" | "quiescent-nucleus";
  massUncertaintySolar: number | null;
  massNote: string;
  distanceBasis: "individual-distance" | "adopted-host-distance";
  distanceNote: string;
  positionEpoch: string;
  positionNote: string;
  companion: string | null;
  orbitalPeriodDays: number | null;
  /** A display hypothesis, never a measured accretion-disk plane. */
  referenceInclinationDegrees: number;
}
