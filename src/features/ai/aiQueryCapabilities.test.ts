import { describe, expect, it } from "vitest";
import { QUERY_CAPABILITY_MANIFEST } from "../query/queryCapabilities";
import { presentQueryCapabilities } from "./aiQueryCapabilities";

describe("registry-driven public chat help", () => {
  it("greets in the user's language and describes only executable domains", () => {
    const ru = presentQueryCapabilities(true, "ru");
    expect(ru.content).toContain("Добро пожаловать в Talk to Stars!");
    expect(ru.content).toContain("радиус планеты");
    expect(ru.content).toContain("Чёрные дыры: масса");
    expect(ru.options).toHaveLength(5);
    expect(ru.content).not.toMatch(/внешни|mass_solar|radius_earth/i);
    const en = presentQueryCapabilities(true, "en");
    expect(en.content).toContain("Welcome to Talk to Stars!");
    expect(en.content).toContain("Black holes: mass");
    expect(en.content).not.toMatch(/[а-яё]/i);
  });
  it("updates help and examples when executable fields, relations or entities disappear", () => {
    const manifest = structuredClone(QUERY_CAPABILITY_MANIFEST);
    delete manifest.fields.objects.mass_solar;
    delete manifest.fields.objects.distance_pc;
    manifest.relations = [];
    const help = presentQueryCapabilities(false, "en", manifest);
    expect(help.content.split("\n").find((line) => line.includes("Black holes:"))).not.toMatch(
      /Black holes: mass,|, distance,/i,
    );
    expect(help.content).not.toMatch(/planet radius/i);
    expect(help.options).toEqual([
      "Systems with four confirmed planets",
      "Pulsars with spin periods below 10 ms",
      "Show stars of the Orion constellation",
      "Multiple systems with the most components",
    ]);
    const { objects: _objects, ...entities } = manifest.entities;
    const systemsOnly = presentQueryCapabilities(false, "en", { ...manifest, entities });
    expect(systemsOnly.content).not.toContain("Black holes");
  });
});
