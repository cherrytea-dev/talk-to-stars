/** Stable content IDs available to the planner. Only the application supplies the answers. */
export const GUIDE_TOPICS = [
  "object-types",
  "provenance",
  "unusual",
  "scenic",
  "spacecraft",
  "white-dwarf",
  "brown-dwarf",
  "black-hole",
  "neutron-star",
  "pulsar",
  "supernova-remnant",
] as const;
export type GuideTopic = (typeof GUIDE_TOPICS)[number];

export interface DestinationPlan {
  kind: "destination";
  action: "find" | "visit";
  targetType: "star" | "any";
  mention: string;
  searchName: string;
}

export const GUIDE_INSTRUCTIONS = `First distinguish atlas guide questions and named destinations from scientific population queries.
Use guide with one registered topic for an overview of represented object types, whether the atlas objects are real (provenance), subjective unusual or scenic recommendations, available human spacecraft, or a definition of a registered astronomical term. Resolve short follow-ups from the conversation. Never return a glossary entry for a scientific filter or invent an article for an unrelated term.
For a single named destination use destination. "Show" and "fly to" request visit; finding a named star requests find. Preserve established scientific record lookups: finding a named pulsar, black hole or planetary system in its supported scientific domain uses query with the name filter unless the user asks to travel or show it in the scene. Copy the full identifying phrase from the user as mention, preserving spelling. Give the conventional catalogue name as searchName, retaining component letters, numbers and punctuation. Examples include the Crab Nebula, the Milky Way, the Andromeda Galaxy and Sagittarius A* (the black hole at the centre of the Milky Way). Keep a bare ambiguous name ambiguous. For star-specific requests use targetType=star. Only an explicit request to move or show a destination can request visit. A general recommendation, a definition or a population search never authorizes a flight. If several distinct destinations are requested, ask which to visit first. If a guide topic covers only part of a mixed request, clarify. All other requests follow the scientific query rules below.`;
