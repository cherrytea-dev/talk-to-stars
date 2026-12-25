export type CatalogObjectType =
  | "star"
  | "planet"
  | "moon"
  | "dwarf-planet"
  | "comet"
  | "asteroid"
  | "trans-neptunian"
  | "spacecraft"
  | "derived-boundary"
  | "inferred-region";

export type ScientificStatus = "Observed" | "Derived" | "Inferred" | "Illustrative" | "Simulated";

export interface CatalogSource {
  label: string;
  url: string;
  kind: "primary" | "reference";
}

export interface CatalogObject {
  id: string;
  name: string;
  aliases: readonly string[];
  type: CatalogObjectType;
  physicalPositionKm: readonly [number, number, number];
  physicalRadiusKm: number;
  /** Rendering placeholder, not a measured physical radius. */
  physicalRadiusIsPlaceholder?: boolean;
  meanOrbitRadiusKm?: number;
  orbitalPeriodDays?: number;
  color: string;
  overviewRadius: number;
  arrivalDistanceDisplayUnits?: number;
  summary: string;
  facts: readonly string[];
  status: ScientificStatus;
  sources: readonly CatalogSource[];
}
