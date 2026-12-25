/** Stage-A contract. Source-published is deliberately not a claim of observed provenance. */
export const SCIENTIFIC_QUERY_CONTRACT_VERSION = 1;

export interface ScientificQueryField {
  table: "systems" | "planets";
  type: "integer" | "number";
  unit: "count" | "earth-radius";
  nullable: true;
  definition: string;
  provenanceResolution: "source-row" | "versioned-aggregation";
  operations: readonly ("eq" | "lt" | "gt" | "gte" | "lte" | "is-null" | "is-not-null")[];
}

export const SCIENTIFIC_QUERY_FIELDS = {
  catalogued_confirmed_planet_count: {
    table: "systems",
    type: "integer",
    unit: "count",
    nullable: true,
    definition:
      "Distinct catalogued planet IDs in the selected local cohort and an established Atlas system boundary: NASA confirmed exoplanets, plus the eight Solar System planets in the combined catalogue; null when membership is unresolved. Not the true undiscovered population or a renderer count.",
    provenanceResolution: "versioned-aggregation",
    operations: ["eq", "lt", "gt", "gte", "lte", "is-null", "is-not-null"],
  },
  radius_earth: {
    table: "planets",
    type: "number",
    unit: "earth-radius",
    nullable: true,
    definition:
      "NASA PSCompPars pl_rade before visualization fallback, or local Solar System physicalRadiusKm divided by the catalogue Earth's physicalRadiusKm. Source metadata identifies the Solar normalization. Per-value uncertainty and limit qualifiers are unavailable; observed-only filtering is unsupported.",
    provenanceResolution: "source-row",
    operations: ["eq", "lt", "gt", "gte", "lte", "is-null", "is-not-null"],
  },
} as const satisfies Record<string, ScientificQueryField>;

export type SystemMembershipBasis =
  | "curated-system"
  | "catalogue-hierarchy"
  | "source-single-host"
  | "unresolved-host"
  | "unresolved-multiple";

export function hasEstablishedSystemBoundary(basis: SystemMembershipBasis) {
  return basis !== "unresolved-host" && basis !== "unresolved-multiple";
}
