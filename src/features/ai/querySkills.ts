import multipleInstructions from "./skills/multiple-systems";
import constellationInstructions from "./skills/constellation-stars";
import pulsarInstructions from "./skills/pulsar-objects";
import planetaryInstructions from "./skills/planetary-systems";
import blackHoleInstructions from "./skills/black-hole-objects";
import { QUERY_ENTITIES, QUERY_FIELDS, type QueryEntity } from "../query/queryCapabilities";

export const AI_QUERY_PROMPT_VERSION = "atlas-query-planner:14";
export const QUERY_SKILLS = [
  {
    id: "multiple-systems",
    version: 2,
    entity: "multiple_systems",
    requiredFields: [
      "component_count",
      "ordinary_star_count",
      "brown_dwarf_count",
      "black_hole_count",
      "component_kinds",
      "classification_complete",
      "navigable",
    ],
    caseIds: [
      "MULT-01",
      "MULT-02",
      "MULT-04",
      "MULT-05",
      "MULT-08",
      "MULT-09",
      "MULT-10",
      "MULT-11",
      "BH-SYS-01",
      "BH-SYS-02",
      "BH-SYS-03",
    ],
    instructions: multipleInstructions,
  },
  {
    id: "constellation-stars",
    version: 2,
    entity: "constellation_stars",
    requiredFields: ["name", "constellation_id", "distance_pc", "navigable"],
    caseIds: ["CONST-FIG-01", "CONST-FIG-02", "CONST-FIG-03", "CONST-FIG-04", "CONST-FIG-05"],
    instructions: constellationInstructions,
  },
  {
    id: "planetary-systems",
    version: 4,
    entity: "systems",
    requiredFields: ["catalogued_confirmed_planet_count", "name", "navigable"],
    caseIds: ["Q01", "Q02", "Q03"],
    instructions: planetaryInstructions,
  },
  {
    id: "pulsar-objects",
    version: 2,
    entity: "pulsars",
    requiredFields: [
      "name",
      "navigable",
      "is_pulsar",
      "pulsar_class",
      "spin_period_s",
      "spin_frequency_hz",
      "distance_pc",
      "distance_basis",
    ],
    caseIds: [
      "PSR-OBJ-01",
      "PSR-OBJ-02",
      "PSR-OBJ-03",
      "PSR-OBJ-04",
      "PSR-OBJ-05",
      "PSR-OBJ-07",
      "PSR-OBJ-08",
    ],
    instructions: pulsarInstructions,
  },
  {
    id: "black-hole-objects",
    version: 5,
    entity: "objects",
    requiredFields: [
      "object_kind",
      "mass_solar",
      "mass_class",
      "activity",
      "distance_pc",
      "distance_basis",
      "name",
    ],
    caseIds: [
      "BH-OBJ-01",
      "BH-OBJ-02",
      "BH-OBJ-03",
      "BH-OBJ-04",
      "BH-OBJ-05",
      "BH-OBJ-06",
      "BH-OBJ-07",
      "CROSS-04",
    ],
    instructions: blackHoleInstructions,
  },
] as const;

/** Trusted application modules cannot advertise fields absent from the executable registry. */
export function enabledQuerySkills() {
  for (const skill of QUERY_SKILLS) {
    if (!Object.hasOwn(QUERY_ENTITIES, skill.entity)) throw new Error("Unknown skill entity.");
    for (const field of skill.requiredFields)
      if (!Object.hasOwn(QUERY_FIELDS[skill.entity as QueryEntity], field))
        throw new Error(`Skill ${skill.id} requires an unavailable field: ${field}.`);
  }
  return QUERY_SKILLS;
}
