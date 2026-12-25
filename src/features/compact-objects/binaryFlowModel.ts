import type { BinaryMassTransfer, MassTransferMechanism } from "./binaryMassTransfer";
import { innerLagrangePoint } from "./rocheGeometry";

// Coordinates in both volumes are relative to the accretor. The donor-facing
// launch point is (-1, 0, 0) and +y is the angular momentum of the orbit.
export const FLOW_REFERENCES = {
  "roche-overflow": {
    label: "FITDisk · Dolence, Wood & Simpson",
    url: "https://faculty.tamuc.edu/mwood/fitdisk.html",
    description: "SPH snapshot of an overflowing cataclysmic binary",
    joinRadius: 0.22,
    load: () => import("./data/flow/fitdisk-startup.json"),
  },
  "focused-wind": {
    label: "Phantom · Malfait, Siess & Decin",
    url: "https://zenodo.org/records/13224218",
    description: "SPH snapshot of a slow AGB wind captured by a stellar companion",
    joinRadius: 0.055,
    load: () => import("./data/flow/phantom-v10e00.json"),
  },
} as const satisfies Record<
  MassTransferMechanism,
  {
    label: string;
    url: string;
    description: string;
    joinRadius: number;
    load: () => Promise<{
      default: {
        size: number[];
        lower: number[];
        upper: number[];
        samples: string;
        particles: number;
      };
    }>;
  }
>;

export function deriveBinaryFlow(
  relation: BinaryMassTransfer,
  donorRadius: number,
  schwarzschildFraction: number,
) {
  const reference = FLOW_REFERENCES[relation.mechanism];
  const launch =
    relation.mechanism === "roche-overflow"
      ? innerLagrangePoint(relation.donorToAccretorMassRatio)
      : donorRadius;
  const scale = 1 - launch;
  // A single uniform dilation includes the stream, its impact and the outer
  // disk. Only the unresolved accretor core needs an emissivity continuation.
  const diskRadius = reference.joinRadius * scale;
  const innerRs = 3;
  const outerRs = diskRadius / schwarzschildFraction;
  return { reference, scale, diskRadius, innerRs, outerRs, innerFraction: innerRs / outerRs };
}
