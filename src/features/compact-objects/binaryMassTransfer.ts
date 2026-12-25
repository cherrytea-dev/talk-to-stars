import type { CelestialSystemTopology } from "../celestial/celestialSystemTopology";

export type MassTransferMechanism = "roche-overflow" | "focused-wind";

export interface BinaryMassTransfer {
  mechanism: MassTransferMechanism;
  donorId: string;
  accretorId: string;
  donorNodeId: string;
  accretorNodeId: string;
  centreNodeId: string;
  periodDays: number;
  donorToAccretorMassRatio: number;
  separationAu: number;
  source: { label: string; url: string };
}

export const MASS_TRANSFER_LABELS = {
  "roche-overflow": "Roche-lobe overflow",
  "focused-wind": "Focused stellar wind",
} satisfies Record<MassTransferMechanism, string>;

// Literature admission is per pair. X-ray activity or proximity alone cannot select a mechanism.
const evidenceByRecord: Readonly<Record<string, Pick<BinaryMassTransfer, "mechanism" | "source">>> =
  {
    "xrb:fortin-lmxb:v404cyg-f87e7469": {
      mechanism: "roche-overflow",
      source: {
        label: "King (1993)",
        url: "https://academic.oup.com/mnras/article/260/1/L5/1010809",
      },
    },
    "xrb:fortin-lmxb:kvuma-2fad73e2": {
      mechanism: "roche-overflow",
      source: {
        label: "Khargharia et al. (2013)",
        url: "https://doi.org/10.1088/0004-6256/145/1/21",
      },
    },
    "xrb:fortin-hmxb:cygx-1-24572c82": {
      mechanism: "focused-wind",
      source: {
        label: "Miškovičová et al. (2010)",
        url: "https://ntrs.nasa.gov/citations/20110007118",
      },
    },
  };

export const TRANSFER_RECORD_IDS = Object.keys(evidenceByRecord);

export function getCompactBinaryTransfer(recordId: string, topology: CelestialSystemTopology) {
  const evidence = evidenceByRecord[recordId];
  if (!evidence) return undefined;
  const donor = topology.nodes.find((n) => n.id === "donor");
  const accretor = topology.nodes.find((n) => n.id === "compact");
  const orbit = topology.orbits.find((o) => o.orbiterId === donor?.id);
  const companionOrbit = topology.orbits.find((o) => o.orbiterId === accretor?.id);
  if (
    donor?.kind !== "body" ||
    donor.bodyKind !== "star" ||
    !donor.objectId ||
    accretor?.kind !== "body" ||
    !accretor.objectId ||
    orbit?.geometry.kind !== "keplerian" ||
    companionOrbit?.geometry.kind !== "keplerian" ||
    orbit.centreId !== companionOrbit.centreId
  )
    return undefined;
  const periodDays = orbit.geometry.orbitalPeriodDays?.value;
  const donorAxis = orbit.geometry.semimajorAxisAu?.value;
  const compactAxis = companionOrbit.geometry.semimajorAxisAu?.value;
  if (!donorAxis || !compactAxis || donorAxis <= 0 || compactAxis <= 0) return undefined;
  if (!periodDays || periodDays <= 0) return undefined;
  return {
    ...evidence,
    donorId: donor.objectId,
    accretorId: accretor.objectId,
    donorNodeId: donor.id,
    accretorNodeId: accretor.id,
    centreNodeId: orbit.centreId,
    periodDays,
    donorToAccretorMassRatio: compactAxis / donorAxis,
    separationAu: compactAxis + donorAxis,
  } satisfies BinaryMassTransfer;
}
