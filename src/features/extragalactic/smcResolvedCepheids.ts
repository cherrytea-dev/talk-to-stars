import { Vector3 } from "three/webgpu";

import { icrsDistanceToDisplayPosition } from "../stellar/coordinates";
import snapshotJson from "./data/smcResolvedCepheids.snapshot.json";

export type SmcCepheidMode = "F" | "1O";
export type SmcCepheidRelation = "F-short" | "F-long" | "1O";

export interface SmcResolvedCepheid {
  id: string;
  ogleId: string;
  mode: SmcCepheidMode;
  raDegrees: number;
  decDegrees: number;
  periodDays: number;
  vMagnitude: number;
  ksMagnitude: number;
  wesenheitVKsMagnitude: number;
  distanceParsecs: number;
  relation: SmcCepheidRelation;
  residualMagnitude: number;
}

interface SmcResolvedCepheidSnapshot {
  schemaVersion: 1;
  snapshotId: string;
  generatedAt: string | null;
  sources: {
    vmc: {
      catalogue: "J/MNRAS/472/808/table2";
      title: string;
      catalogueDoi: string;
      publicationDoi: string;
      sha256: string;
    };
    ogle: {
      catalogue: "J/AcA/65/297";
      title: string;
      catalogueDoi: string;
      identitySha256: string;
      photometrySha256: string;
    };
  };
  method: {
    tracer: "Classical Cepheids";
    population: string;
    centre: {
      raDegrees: number;
      decDegrees: number;
      distanceParsecs: number;
    };
    wesenheitDefinition: string;
    distanceDefinition: string;
    individualUncertaintyParsecs: number;
    qualityCutSigma: number;
    caveat: string;
  };
  summary: {
    inputVmcRecords: number;
    records: number;
    modes: Record<SmcCepheidMode, number>;
    rejected: Record<string, number>;
    minimumDistanceParsecs: number;
    maximumDistanceParsecs: number;
    medianDistanceParsecs: number;
  };
  records: SmcResolvedCepheid[];
}

export const SMC_RESOLVED_CEPHEID_SNAPSHOT = snapshotJson as SmcResolvedCepheidSnapshot;
export const SMC_RESOLVED_CEPHEIDS: readonly SmcResolvedCepheid[] =
  SMC_RESOLVED_CEPHEID_SNAPSHOT.records;
export const SMC_RESOLVED_CEPHEID_UNCERTAINTY_PARSECS =
  SMC_RESOLVED_CEPHEID_SNAPSHOT.method.individualUncertaintyParsecs;
export const SMC_RESOLVED_CEPHEID_CENTRE = SMC_RESOLVED_CEPHEID_SNAPSHOT.method.centre;

export function getSmcResolvedCepheidPosition(record: SmcResolvedCepheid, output = new Vector3()) {
  return icrsDistanceToDisplayPosition(
    record.raDegrees,
    record.decDegrees,
    record.distanceParsecs,
    output,
  );
}

export function getSmcResolvedCepheidCentrePosition(output = new Vector3()) {
  return icrsDistanceToDisplayPosition(
    SMC_RESOLVED_CEPHEID_CENTRE.raDegrees,
    SMC_RESOLVED_CEPHEID_CENTRE.decDegrees,
    SMC_RESOLVED_CEPHEID_CENTRE.distanceParsecs,
    output,
  );
}
