import type { NeutronStarRecord } from "../../src/features/neutron-stars/neutronStarCatalog";
export function parseAtnfDatabase(text: string): { version: string; records: NeutronStarRecord[] };
export function atnfUncertainty(tokens: string[] | undefined): number | null;
export function selectAtnfDistance(fields: Record<string, string[]>): NeutronStarRecord["distance"];
export function equatorialPosition(
  fields: Record<string, string[]>,
): Pick<NeutronStarRecord, "raDegrees" | "decDegrees" | "positionBasis">;
