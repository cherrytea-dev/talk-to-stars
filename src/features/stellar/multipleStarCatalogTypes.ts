/** Offline evidence; a component row may describe unresolved light from a subsystem. */
export interface MultipleStarComponent {
  label: string;
  /** Canonical object identity, independent of later cross-reference enrichment. */
  objectId?: string;
  hip?: number;
  hd?: number;
  gaiaDr3?: string;
  aliases: readonly string[];
  spectralType?: string;
  massSolar?: number;
  apparentMagnitude?: number;
  magnitudeBand?: "Gaia G" | "Johnson V";
}

export interface MultipleStarSubsystem {
  unsupportedOrbit?: boolean;
  parent: string;
  primary: string;
  secondary: string;
  primaryMassSolar?: number;
  secondaryMassSolar?: number;
  periodDays?: number;
  relativeAxisAu?: number;
  axisBasis?: "real" | "modelled";
  eccentricity?: number;
  inclinationDegrees?: number;
  ascendingNodeDegrees?: number;
  argumentPeriapsisDegrees?: number;
  epochJulianDate?: number;
  positionAngleDegrees?: number;
  orbitReference?: string;
}

export interface StellarSourceBinding {
  objectId: string;
  nodeId: string;
  kind: "body" | "unresolved-subsystem";
}

export interface MultipleStarRecord {
  id: string;
  wds: string;
  name: string;
  aliases: readonly string[];
  source: "msc" | "wds" | "orb6";
  grade?: number;
  declaredStarCount: number;
  anchor?: { raDegrees: number; decDegrees: number; distanceParsecs: number };
  anchorLabel: string;
  components: readonly MultipleStarComponent[];
  subsystems: readonly MultipleStarSubsystem[];
  bindings: readonly StellarSourceBinding[];
  capabilities: import("./cataloguedStellarSystemTypes").StellarSystemCapabilities;
}

export interface StellarSourceIdentity {
  sourceId: string;
  systemId: string;
  nodeId: string;
  kind: "body" | "unresolved-subsystem";
  evidence: "wds-gaia-dr3" | "20pc-gaia-edr3";
}

export type StellarSourceResolution =
  | { status: "matched"; identity: StellarSourceIdentity }
  | { status: "ambiguous"; candidates: readonly StellarSourceIdentity[] }
  | { status: "unmatched" };

export interface MultipleStarSnapshot {
  schemaVersion: 2;
  sources: Readonly<Record<string, { url: string; sha256: string }>>;
  systems: readonly MultipleStarRecord[];
  sourceIdentities: readonly StellarSourceIdentity[];
  ambiguousSourceIdentities: readonly {
    sourceId: string;
    candidates: readonly StellarSourceIdentity[];
  }[];
}
