import { describe, expect, it, vi } from "vitest";
import { buildGlobalNavigatorSearchTree } from "../../catalog/globalNavigatorSearch";
import { SPACECRAFT_IDS } from "../solar/spacecraftEphemeris";
import { parseAiQueryPlan } from "./aiQueryContract";
import { presentAtlasGuide } from "./atlasGuide";
import { answerAtlasDestination, resolveAtlasDestination } from "./atlasDestination";
import { GUIDE_TOPICS, type DestinationPlan } from "./atlasGuideTopics";

const tree = buildGlobalNavigatorSearchTree("solar", "all");
const visit = (mention: string): DestinationPlan => ({
  kind: "destination",
  action: "visit",
  mention,
  searchName: mention,
  targetType: "any",
});

describe("reviewed atlas guide", () => {
  it.each(GUIDE_TOPICS)("accepts and presents %s in both chat languages", (topic) => {
    const plan = { kind: "guide", topic };
    expect(parseAiQueryPlan({ schemaVersion: 1, outcome: plan }, null)).toEqual(plan);
    expect(presentAtlasGuide(topic, "ru", tree).content).toMatch(/[а-яё]/i);
    expect(presentAtlasGuide(topic, "en", tree).content).not.toMatch(/[а-яё]/i);
  });
  it("uses the current spacecraft inventory and attaches navigable examples and reviewed sources", () => {
    expect(
      presentAtlasGuide("spacecraft", "en", tree)
        .targets?.map((t) => t.id)
        .sort(),
    ).toEqual([...SPACECRAFT_IDS].sort());
    for (const topic of ["scenic", "unusual"] as const) {
      const targets = presentAtlasGuide(topic, "ru", tree).targets!;
      expect(targets.length).toBeGreaterThan(1);
      expect(targets.every((t) => t.navigable)).toBe(true);
    }
    for (const topic of ["white-dwarf", "brown-dwarf", "black-hole"] as const)
      expect(presentAtlasGuide(topic, "ru", tree).source).toMatch(/^https:\/\/science.nasa.gov\//);
  });
  it("rejects unregistered articles and model-supplied flight IDs", () => {
    for (const outcome of [
      { kind: "guide", topic: "warp-drive" },
      { ...visit("Mars"), id: "saturn" },
      { ...visit("Mars"), action: "execute" },
    ])
      expect(() => parseAiQueryPlan({ schemaVersion: 1, outcome }, null)).toThrow();
  });
});

describe("named atlas destinations", () => {
  it.each([
    ["Покажи крабовую туманность", "крабовую туманность", "crab-nebula"],
    ["Покажи млечный пукть", "млечный пукть", "milky-way"],
    ["Покажи галактику Андромеды", "галактику Андромеды", "andromeda-galaxy"],
    [
      "Покажи черную дыру в центре Млечного Пути",
      "черную дыру в центре Млечного Пути",
      "sagittarius-a-star",
    ],
    ["Полетели к Марсу", "Марсу", "mars"],
    ["Fly to M31", "M31", "andromeda-galaxy"],
  ])("flies exactly once for %s", async (message, mention, id) => {
    const fly = vi.fn(async () => true);
    const signal = new AbortController().signal;
    await answerAtlasDestination(visit(mention), message, tree, "ru", signal, fly);
    expect(fly.mock.calls).toEqual([[id, signal]]);
  });
  it("finds a named star without moving the camera", () => {
    const plan = { ...visit("Proxima Centauri"), action: "find", targetType: "star" } as const;
    const answer = resolveAtlasDestination(plan, "найди такую зведу Proxima Centauri", tree);
    expect(answer.autoVisit).toBe(false);
    expect(answer.targets.map((t) => t.id)).toContain("gaia-proxima-centauri");
  });
  it("offers choices for ambiguous names, lazy catalogue records, and unknown or partial names", () => {
    const andromeda = resolveAtlasDestination(visit("Andromeda"), "Show Andromeda", tree);
    expect(andromeda.targets.map((t) => t.id)).toEqual(["andromeda-galaxy", "constellation-and"]);
    expect(andromeda.autoVisit).toBe(false);
    expect(resolveAtlasDestination(visit("Sgr A"), "Show Sgr A*", tree).targets[0].id).toBe(
      "sagittarius-a-star",
    );
    const record = resolveAtlasDestination(visit("WDS 00017-3059"), "Show WDS 00017-3059", tree);
    expect(record.targets[0]?.navigable).toBe(false);
    expect(record.autoVisit).toBe(false);
    expect(resolveAtlasDestination(visit("XYZZZ000"), "Show XYZZZ000", tree).targets).toEqual([]);
    for (const [message, mention] of [
      ["Don't show Mars", "Mars"],
      ["Show Mars and Saturn", "Saturn"],
      ["What is Saturn?", "Saturn"],
      ["Show Andromed", "Andromed"],
    ])
      expect(resolveAtlasDestination(visit(mention), message, tree).autoVisit, message).toBe(false);
  });
});
