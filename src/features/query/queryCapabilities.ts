import { MULTIPLE_SYSTEM_QUERY_DATASET_ID, COMPONENT_KINDS } from "./multipleSystemQueryDataset";
import { CONSTELLATION_NAMES } from "../cosmos/constellationNames";
import { CONSTELLATION_QUERY_DATASET_ID } from "./constellationQueryDataset";
import { QUERY_DATASET_ID, EXOPLANET_QUERY_DATASET_ID } from "./queryDataset";
import { SCIENTIFIC_QUERY_FIELDS } from "./scientificQueryContract";

export const QUERY_REGISTRY_VERSION = "atlas-query-capabilities:6";
export const BLACK_HOLE_QUERY_DATASET_ID = "atlas-black-hole-objects";
export const PULSAR_QUERY_DATASET_ID = "atlas-atnf-objects";
export type QueryEntity =
  "systems" | "objects" | "pulsars" | "atnf" | "constellation_stars" | "multiple_systems";
export type QueryTable = QueryEntity | "planets";
export type ScalarOperator =
  "eq" | "contains" | "lt" | "gt" | "gte" | "lte" | "is-null" | "is-not-null";
interface FieldDefinition {
  type: "string" | "number" | "boolean";
  unit?: string;
  definition: string;
  label: string;
  values?: readonly string[];
  integer?: boolean;
  collection?: boolean;
  reference?: "constellation";
}
const identity = {
  id: { type: "string", label: "Identifier", definition: "Opaque canonical identity." },
  name: { type: "string", label: "Name", definition: "Canonical catalogue name." },
  navigable: {
    type: "boolean",
    label: "3D navigation",
    definition: "Navigation availability, not scientific existence.",
  },
} as const;
const pulsarFields = {
  ...identity,
  name: {
    ...identity.name,
    definition:
      "Canonical ATNF display name; eq also matches exact J/B/PSR aliases, ignoring case and repeated whitespace.",
  },
  object_kind: {
    label: "Object kind",
    type: "string",
    values: ["atnf-source"],
    definition: "One ATNF source record, not a physical system.",
  },
  is_pulsar: {
    label: "Pulsar classification",
    type: "boolean",
    definition:
      "Versioned policy includes ordinary rotation-powered, NRAD/HE and RRAT sources; AXP/XINS false; uncertain or unrecognized TYPE null. Not a radio-only guarantee.",
  },
  pulsar_class: {
    label: "Source class",
    type: "string",
    values: [
      "rotation-powered",
      "rrat",
      "magnetar",
      "thermal-isolated",
      "uncertain",
      "unclassified",
    ],
    definition: "ATNF TYPE mapping under the versioned classification policy.",
  },
  spin_period_s: {
    label: "Spin period",
    type: "number",
    unit: "second",
    definition:
      "Positive scientific spin period in seconds from ATNF P0/F0; unknown is null. Never the renderer animation period.",
  },
  spin_frequency_hz: {
    label: "Spin frequency",
    type: "number",
    unit: "hertz",
    definition: "Derived 1/P for the positive selected spin period, in Hz. Not orbital frequency.",
  },
  distance_pc: {
    label: "Distance",
    type: "number",
    unit: "parsec",
    definition:
      "ATNF adopted heliocentric estimate in pc under the pinned import policy; null if unavailable. May be a DM model or association estimate, not necessarily geometric.",
  },
  distance_basis: {
    label: "Distance basis",
    type: "string",
    values: [
      "independent",
      "parallax",
      "association-bounds",
      "dispersion-model-ymw16",
      "unavailable",
    ],
    definition: "Method of the selected ATNF distance; retain row evidence and qualifiers.",
  },
} as const;
const componentCount = (label: string, definition: string) => ({
  type: "number" as const,
  unit: "count",
  integer: true,
  label,
  definition,
});
export const QUERY_FIELDS = {
  multiple_systems: {
    ...identity,
    name: {
      ...identity.name,
      definition: "Canonical outer-system name; eq also matches exact catalogue aliases.",
    },
    component_count: componentCount(
      "Catalogue component count",
      "Source-reported outer-system components, including ordinary stars, white dwarfs, neutron stars, black holes AND brown dwarfs. Excludes planets, barycentres, subsystem aggregate light and navigation containers. Not a complete companion census.",
    ),
    resolved_component_count: componentCount(
      "Distinct identified components",
      "Unique identified source leaves; distinct from the reported count. Unresolved combined light counts once here, never as two invented identities.",
    ),
    ordinary_star_count: componentCount(
      "Ordinary star count",
      "Ordinary stars only; excludes remnants and brown dwarfs. Null unless every reported component has a supported classification.",
    ),
    white_dwarf_count: componentCount(
      "White dwarf count",
      "White dwarf components; null for incomplete classification.",
    ),
    neutron_star_count: componentCount(
      "Neutron star count",
      "Neutron star components; null for incomplete classification.",
    ),
    black_hole_count: componentCount(
      "Black hole count",
      "Black hole components; null for incomplete classification.",
    ),
    brown_dwarf_count: componentCount(
      "Brown dwarf count",
      "Brown dwarf components; null for incomplete classification. L spectral class alone does not establish substellar identity.",
    ),
    without_brown_dwarf_count: componentCount(
      "Stars and remnants count",
      "All stellar components excluding brown dwarfs; null for incomplete classification.",
    ),
    component_kinds: {
      type: "string",
      label: "Known component kinds",
      collection: true,
      values: COMPONENT_KINDS,
      definition:
        "Verified component types known to occur. contains supports presence despite unknown companions; absence/equality is not established for incomplete classifications.",
    },
    classification_complete: {
      type: "boolean",
      label: "Complete classification",
      definition:
        "Every reported component is separately identified and typed in this source projection. Not proof of an exhaustive companion census.",
    },
    membership_complete: {
      type: "boolean",
      label: "Complete source hierarchy",
      definition:
        "The source hierarchy accounts for its reported components. Independent of orbital reconstruction and completeness in nature.",
    },
    distance_pc: {
      type: "number",
      unit: "parsec",
      label: "Distance",
      definition: "Selected source system-anchor distance; null when unavailable.",
    },
  },
  constellation_stars: {
    ...identity,
    name: {
      ...identity.name,
      definition:
        "Canonical star name; eq also matches exact catalogue aliases, ignoring case and repeated whitespace.",
    },
    constellation_id: {
      type: "string",
      label: "Constellation",
      collection: true,
      reference: "constellation",
      values: CONSTELLATION_NAMES.map((c) => c.id),
      definition:
        "Set of Western line figures using this HIP star. Use contains with a canonical abbreviation or exact multilingual constellation-name alias. This is figure membership, not IAU sky-boundary membership or a physical system.",
    },
    distance_pc: {
      type: "number",
      unit: "parsec",
      label: "Distance",
      definition:
        "Existing quality-controlled catalogue distance in pc; independent for each star. Not a constellation distance.",
    },
  },
  systems: {
    ...identity,
    catalogued_confirmed_planet_count: {
      type: "number",
      unit: "count",
      label: "Confirmed planet count",
      integer: true,
      definition: SCIENTIFIC_QUERY_FIELDS.catalogued_confirmed_planet_count.definition,
    },
  },
  planets: {
    id: identity.id,
    system_id: {
      type: "string",
      label: "Identifier",
      definition: "Established canonical system membership; nullable.",
    },
    radius_earth: {
      type: "number",
      unit: "earth-radius",
      label: "Planet radius",
      definition: SCIENTIFIC_QUERY_FIELDS.radius_earth.definition,
    },
  },
  pulsars: pulsarFields,
  atnf: pulsarFields,
  objects: {
    ...identity,
    name: {
      label: "Name",
      type: "string",
      definition:
        "Canonical name; eq matches the name or an exact source alias, ignoring case and repeated whitespace. No fuzzy matching.",
    },
    object_kind: {
      label: "Object kind",
      type: "string",
      values: ["black-hole"],
      definition: "Physical object classification in this projection.",
    },
    mass_solar: {
      label: "Mass",
      type: "number",
      unit: "solar-mass",
      definition:
        "Selected catalogue point estimate in solar masses; not a lower confidence bound. Keep the accompanying mass note and source.",
    },
    mass_class: {
      label: "Mass class",
      type: "string",
      values: ["stellar-mass", "supermassive"],
      definition: "Classification published by the curated catalogue.",
    },
    activity: {
      label: "Activity",
      type: "string",
      values: ["dormant", "accreting", "quiescent-nucleus"],
      definition: "Catalogue activity classification, independent of visual effects.",
    },
    distance_pc: {
      label: "Distance",
      type: "number",
      unit: "parsec",
      definition:
        "Selected heliocentric distance in parsecs. Basis may be an individual measurement or an adopted host-galaxy distance.",
    },
    distance_basis: {
      label: "Distance basis",
      type: "string",
      values: ["individual-distance", "adopted-host-distance"],
      definition: "Basis of the selected distance; see row evidence.",
    },
    host_galaxy_id: {
      label: "Host galaxy",
      type: "string",
      definition: "Host galaxy identity; never a stellar component-membership relation.",
    },
  },
} as const satisfies Record<QueryTable, Record<string, FieldDefinition>>;
export type QueryField =
  | keyof typeof QUERY_FIELDS.systems
  | keyof typeof QUERY_FIELDS.objects
  | keyof typeof QUERY_FIELDS.pulsars
  | keyof typeof QUERY_FIELDS.constellation_stars
  | keyof typeof QUERY_FIELDS.multiple_systems;
export const QUERY_ENTITIES = {
  multiple_systems: {
    title: "Multiple stellar systems",
    rowKey: "multipleSystems",
    datasets: [MULTIPLE_SYSTEM_QUERY_DATASET_ID],
    defaultDataset: MULTIPLE_SYSTEM_QUERY_DATASET_ID,
    population: { op: "gte", field: "component_count", value: 2 },
    select: [
      "id",
      "name",
      "component_count",
      "resolved_component_count",
      "ordinary_star_count",
      "white_dwarf_count",
      "brown_dwarf_count",
      "neutron_star_count",
      "black_hole_count",
      "without_brown_dwarf_count",
      "component_kinds",
      "classification_complete",
      "membership_complete",
      "distance_pc",
      "navigable",
    ],
  },
  constellation_stars: {
    title: "Constellation figure stars",
    rowKey: "stars",
    datasets: [CONSTELLATION_QUERY_DATASET_ID],
    defaultDataset: CONSTELLATION_QUERY_DATASET_ID,
    select: ["id", "name", "constellation_id", "distance_pc", "navigable"],
  },
  pulsars: {
    title: "Pulsars (ATNF)",
    rowKey: "pulsars",
    population: { op: "eq", field: "is_pulsar", value: true },
    datasets: [PULSAR_QUERY_DATASET_ID],
    defaultDataset: PULSAR_QUERY_DATASET_ID,
    select: [
      "id",
      "name",
      "object_kind",
      "is_pulsar",
      "pulsar_class",
      "spin_period_s",
      "spin_frequency_hz",
      "distance_pc",
      "distance_basis",
      "navigable",
    ],
  },
  atnf: {
    title: "ATNF catalogue (all records)",
    rowKey: "pulsars",
    help: false,
    datasets: [PULSAR_QUERY_DATASET_ID],
    defaultDataset: PULSAR_QUERY_DATASET_ID,
    select: [
      "id",
      "name",
      "object_kind",
      "is_pulsar",
      "pulsar_class",
      "spin_period_s",
      "spin_frequency_hz",
      "distance_pc",
      "distance_basis",
      "navigable",
    ],
  },
  systems: {
    title: "Planetary systems",
    rowKey: "systems",
    datasets: [QUERY_DATASET_ID, EXOPLANET_QUERY_DATASET_ID],
    defaultDataset: QUERY_DATASET_ID,
    select: ["id", "name", "catalogued_confirmed_planet_count", "navigable"],
  },
  objects: {
    title: "Black holes",
    rowKey: "objects",
    datasets: [BLACK_HOLE_QUERY_DATASET_ID],
    defaultDataset: BLACK_HOLE_QUERY_DATASET_ID,
    select: [
      "id",
      "name",
      "object_kind",
      "mass_solar",
      "mass_class",
      "activity",
      "distance_pc",
      "distance_basis",
      "navigable",
    ],
  },
} as const;
export function queryFieldDefinition(
  table: QueryTable,
  field: string,
): FieldDefinition | undefined {
  const fields: Readonly<Record<string, FieldDefinition>> = QUERY_FIELDS[table];
  return Object.hasOwn(fields, field) ? fields[field] : undefined;
}
export function fieldOperators(definition: FieldDefinition): ScalarOperator[] {
  if (definition.collection) return ["contains", "is-null", "is-not-null"];
  return definition.type === "number"
    ? ["eq", "lt", "gt", "gte", "lte", "is-null", "is-not-null"]
    : ["eq", "is-null", "is-not-null"];
}
export const QUERY_CAPABILITY_MANIFEST = {
  version: QUERY_REGISTRY_VERSION,
  entities: QUERY_ENTITIES,
  fields: Object.fromEntries(
    Object.entries(QUERY_FIELDS).map(([table, fields]) => [
      table,
      Object.fromEntries(
        Object.entries(fields).map(([id, definition]) => [
          id,
          {
            ...definition,
            operators: fieldOperators(definition),
          },
        ]),
      ),
    ]),
  ),
  relations: [{ from: "systems", id: "planets", to: "planets", operator: "exists" }],
  extrema: {
    kinds: ["max", "min"],
    ties: "all",
    stage: "after-where-before-pagination",
    numericFieldsOnly: true,
    unknownValues: "excluded-and-disclosed",
  },
  booleanOperators: ["and", "or", "not"],
  scope: "local-only",
};
