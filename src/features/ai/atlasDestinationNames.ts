import type { DestinationPlan } from "./atlasGuideTopics";

/** Explicit multilingual identities. Keep the star in Sgr A* and catalogue component suffixes. */
const aliases: Record<string, readonly string[]> = {
  "crab-nebula": [
    "Crab Nebula",
    "Крабовая туманность",
    "Крабовую туманность",
    "Крабовидную туманность",
    "Крабовидной туманности",
  ],
  "milky-way": ["Milky Way", "Млечный Путь", "Млечный пукть", "Млечному Пути"],
  "andromeda-galaxy": [
    "Andromeda Galaxy",
    "галактика Андромеды",
    "галактику Андромеды",
    "галактике Андромеды",
  ],
  "sagittarius-a-star": [
    "Sagittarius A*",
    "Sgr A*",
    "Стрелец A*",
    "Стрелец А*",
    "чёрная дыра в центре Млечного Пути",
    "чёрную дыру в центре Млечного Пути",
    "чёрной дыре в центре Млечного Пути",
    "black hole at the centre of the Milky Way",
    "black hole at the center of the Milky Way",
  ],
  sun: ["Sun", "Солнце", "Солнцу"],
  mercury: ["Меркурий", "Меркурию"],
  venus: ["Венера", "Венеру", "Венере"],
  jupiter: ["Юпитер", "Юпитеру"],
  uranus: ["Уран", "Урану"],
  neptune: ["Нептун", "Нептуну"],
  saturn: ["Сатурн", "Сатурну"],
  mars: ["Марс", "Марсу"],
  earth: ["Земля", "Землю", "Земле"],
  moon: ["Луна", "Луну", "Луне"],
};
export const normalizeName = (name: string) =>
  name.trim().replace(/\s+/gu, " ").toLowerCase().replaceAll("ё", "е");

const identities = new Map(
  Object.entries(aliases).flatMap(([id, names]) =>
    [id.replaceAll("-", " "), ...names].map((name) => [normalizeName(name), id] as const),
  ),
);
export function namedDestinationId(name: string) {
  return identities.get(normalizeName(name));
}

/** Read the entire destination of a single direct imperative, keeping qualifiers and component suffixes. */
export function visitMention(message: string): string | undefined {
  const match = message
    .trim()
    .replace(/[.!?]+$/u, "")
    .match(
      /^(?:(?:пожалуйста|please)[, ]+)?(?:(?:давай |давайте )?(?:полетели|летим|полети|лети|слетай|перелети|покажи(?: мне)?)(?: (?:к|ко|на|в))?|(?:let['’]s |can (?:you|we) )?(?:go to|fly to|visit|show(?: me)?|take me to)(?: the)?)\s+(.+)$/iu,
    );
  return match?.[1].trim();
}

/** Common named visits have a complete local interpretation and need no model call. */
export function knownVisitPlan(message: string): DestinationPlan | undefined {
  const mention = visitMention(message);
  if (!mention || !namedDestinationId(mention)) return;
  return { kind: "destination", action: "visit", mention, searchName: mention, targetType: "any" };
}
