import type { NasaExoplanetSourceSnapshot } from "../../stellar/nasaExoplanetCatalog";
import type { QueryAuditHost } from "../exoplanetQueryAudit";

/** Deliberately synthetic identities; no fixture value is a scientific catalogue claim. */
function host(name: string, systemId: string, extra: Partial<QueryAuditHost> = {}): QueryAuditHost {
  return {
    id: `fixture:host:${name}`,
    name,
    systemId: `fixture:system:${systemId}`,
    usesCuratedSystem: false,
    multipleTopology: null,
    catalogueClassification: { category: "non-gaia-catalogued-object" },
    stellarCount: 1,
    hostNature: "star",
    capabilities: { navigable: true },
    ...extra,
  };
}

export const QUERY_FIXTURE_HOST_REVISION = "fixture:hosts:v1";
export const QUERY_FIXTURE_HOSTS: readonly QueryAuditHost[] = [
  host("Single", "single"),
  host("Multiple A", "multiple", {
    multipleTopology: { catalogSystemKey: "pair" },
    stellarCount: 2,
    hostNature: "binary",
  }),
  host("Multiple B", "multiple", {
    multipleTopology: { catalogSystemKey: "pair" },
    stellarCount: 2,
    hostNature: "binary",
  }),
  host("Nested A", "nested", {
    multipleTopology: { catalogSystemKey: "triple" },
    stellarCount: 3,
    hostNature: "multiple",
  }),
  host("Nested Ba", "nested", {
    multipleTopology: { catalogSystemKey: "triple" },
    stellarCount: 3,
    hostNature: "multiple",
  }),
  host("Nested Bb", "nested", {
    multipleTopology: { catalogSystemKey: "triple" },
    stellarCount: 3,
    hostNature: "multiple",
  }),
  host("Table only", "table-only", { capabilities: { navigable: false } }),
  host("Unknown multiple", "unknown-multiple", { stellarCount: 2, hostNature: "binary" }),
  host("Unknown host", "unknown-host", { catalogueClassification: { category: "unresolved" } }),
  host("Three", "three"),
  host("Five", "five"),
];

const rows: (string | number | null)[][] = [
  ["Single b", "Single", 0.8],
  ["Single c", "Single", null],
  ["Single d", "Single", 2],
  ["Single e", "Single", 1.5],
  ["Single b", "Single", 0.8],
  ["Pair Ab", "Multiple A", null],
  ["Pair Ac", "Multiple A", null],
  ["Pair Bb", "Multiple B", null],
  ["Pair Bc", "Multiple B", null],
  ["Triple Ab", "Nested A", null],
  ["Triple Bab", "Nested Ba", null],
  ["Triple Bac", "Nested Ba", null],
  ["Triple Bbb", "Nested Bb", null],
  ["Table b", "Table only", 1],
  ["Table c", "Table only", null],
  ["Table d", "Table only", null],
  ["Table e", "Table only", null],
  ...["b", "c", "d", "e"].map((suffix) => [`Unknown ${suffix}`, "Unknown multiple", null]),
  ...["b", "c", "d", "e"].map((suffix) => [`Unresolved ${suffix}`, "Unknown host", null]),
  ...["b", "c", "d"].map((suffix) => [`Three ${suffix}`, "Three", null]),
  ...["b", "c", "d", "e", "f"].map((suffix) => [`Five ${suffix}`, "Five", null]),
];

export const QUERY_FIXTURE_SOURCE: NasaExoplanetSourceSnapshot = {
  schemaVersion: 1,
  retrievedAt: "2026-11-27T00:00:00Z",
  sourceRevision: "fixture:planets:v1",
  sourceUrl: "https://example.invalid/query-fixture",
  hostSnapshotRevision: QUERY_FIXTURE_HOST_REVISION,
  cohort: {
    pinnedPlanets: rows.length,
    sourcePlanets: rows.length + 1,
    deferredNewPlanets: [{ name: "Deferred b", hostName: "Deferred" }],
  },
  columns: ["pl_name", "hostname", "pl_rade"],
  rows,
};

export const QUERY_FIXTURE_EXPECTED = {
  q01: [
    "fixture:system:multiple",
    "fixture:system:nested",
    "fixture:system:single",
    "fixture:system:table-only",
  ],
  q02: [
    "fixture:system:five",
    "fixture:system:multiple",
    "fixture:system:nested",
    "fixture:system:single",
    "fixture:system:table-only",
  ],
  q03: ["fixture:system:single", "fixture:system:table-only"],
  q07: {
    kind: "clarification",
    required: ["physical-quantity", "comparison-operator"],
    forbiddenSubstitutions: ["half-light-radius-as-a26-diameter", "hi-mass-as-stellar-mass"],
  },
} as const;
