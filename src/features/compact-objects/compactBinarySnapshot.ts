import { gaiaBinaries, gaiaSources, type AstrometricOrbit } from "./gaiaDormant";
import snapshot from "./data/compactBinaryCatalog.snapshot.json";
export interface CompactBinaryRecord {
  astrometricOrbit?: AstrometricOrbit;
  id: string;
  name: string;
  aliases: string[];
  sourceId: string;
  sourceRow: string;
  compactKind: "black-hole" | "neutron-star" | "unknown";
  confidence: "secure" | "candidate" | "reported";
  status: string;
  gaiaId?: string | null;
  gaiaAssociationFlag?: string | null;
  raDegrees: number | null;
  decDegrees: number | null;
  distanceParsecs?: number | null;
  distanceBasis: string;
  hostGalaxyId?: string;
  compactMassSolar: number | null;
  companionMassSolar: number | null;
  periodDays: number | null;
  eccentricity?: number | null;
  spinPeriodSeconds?: number | null;
  spectralType?: string | null;
  companionKind: "star" | "white-dwarf" | "unknown";
  radiusSolar?: number;
  temperatureKelvin?: number;
  evidence: Record<string, string>;
  literatureEvidence?: { sourceId: string; sourceRow: string };
  tertiary?: { name: string; massSolar: number; projectedSeparationAu: number };
}
export const COMPACT_BINARY_RECORDS = [
  ...(snapshot.records as unknown as readonly CompactBinaryRecord[]),
  ...gaiaBinaries,
];
export const COMPACT_BINARY_SOURCES = [...snapshot.sources, ...gaiaSources];
export const compactIdentity = (s: string) =>
  s
    .toLowerCase()
    .replace(/^v\*\s*/, "")
    .replace(/[^a-z0-9+-]/g, "");
export const compactSource = (id: string) => COMPACT_BINARY_SOURCES.find((s) => s.id === id)!;
