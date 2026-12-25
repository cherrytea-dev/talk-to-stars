import { describe, expect, it } from "vitest";
import { CONSTELLATION_NAMES, resolveConstellationName } from "./constellationNames";
import { CONSTELLATION_SKY_FIGURES } from "./constellationSkyFigures.generated";
import {
  buildGlobalNavigatorSearchTree,
  searchGlobalNavigatorTree,
} from "../../catalog/globalNavigatorSearch";

describe("shared multilingual constellation references", () => {
  it("covers all 88 existing figures and resolves every source-backed alias consistently", () => {
    expect(CONSTELLATION_NAMES).toHaveLength(88);
    expect(new Set(CONSTELLATION_NAMES.map((r) => r.id))).toEqual(
      new Set(CONSTELLATION_SKY_FIGURES.map((r) => r.id)),
    );
    for (const row of CONSTELLATION_NAMES)
      for (const alias of row.aliases)
        expect(resolveConstellationName(alias)).toBe(alias === "Compass" ? undefined : row.id);
    // The source uses Compass for both drawing compasses (Cir) and the mariner's compass (Pyx).
    // Without a language or instrument qualifier, exact resolution must remain ambiguous.
    expect(resolveConstellationName("Compass")).toBeUndefined();
  });
  it.each([
    ["Ориона", "Ori"],
    [" Орионе ", "Ori"],
    ["созвездие Орион", "Ori"],
    ["constellation Orion", "Ori"],
    ["Большой Медведицы", "UMa"],
    ["Ursa Major", "UMa"],
    ["La Grande Ourse", "UMa"],
    ["Grande Ourse", "UMa"],
    ["Osa Mayor", "UMa"],
    ["Velka medvedice", "UMa"],
    ["Großer Bär", "UMa"],
    ["Велика Ведмедиця", "UMa"],
    ["Льва", "Leo"],
    ["Малого Льва", "LMi"],
    ["Северной Короны", "CrB"],
    ["Южной Короны", "CrA"],
    ["TrA", "Tra"],
  ])("resolves %s to %s without relying on model translation", (name, id) =>
    expect(resolveConstellationName(name)).toBe(id),
  );
  it("does not turn smaller asterisms or unknown names into a full constellation", () => {
    for (const name of [
      "Big Dipper",
      "Большой Ковш",
      "Orion's Belt",
      "Hogwarts",
      "Andromeda Galaxy",
    ])
      expect(resolveConstellationName(name)).toBeUndefined();
  });
  it("reuses the same aliases in cross-scope Navigator search", () => {
    const tree = buildGlobalNavigatorSearchTree("solar", "key");
    for (const name of [
      "Ориона",
      "Большая Медведица",
      "Großer Bär",
      "Grande Ourse",
      "Velka medvedice",
    ]) {
      const id = resolveConstellationName(name)!;
      expect(searchGlobalNavigatorTree(tree, name).map((r) => r.node.entity.id)).toContain(
        `constellation-${id.toLowerCase()}`,
      );
    }
  });
});
