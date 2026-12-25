import { describe, expect, it } from "vitest";
import { events, apparentSpeed, heatRise, passage, ringLight, outerYears, reading } from "./events";
import { materializeCataloguedStellarSystem } from "../stellar/cataloguedStellarSystem";
import { graphics } from "./eventGraphics";
import { scenes } from "./eventScenes";

describe("Discovery events", () => {
  it("offers seven unique, dated reconstructions in reverse publication order", () => {
    expect(new Set(events.map((e) => e.id))).toEqual(
      new Set(["impact", "giant", "heat", "jet", "comet", "eclipse", "nursery"]),
    );
    expect(events.map((e) => e.date)).toEqual(
      events
        .map((e) => e.date)
        .sort()
        .reverse(),
    );
    for (const story of events) {
      expect(story.url).toMatch(/^https:\/\//);
      expect(story.views.length).toBeGreaterThan(1);
    }
  });
  it("routes the planet through its binary host and resolves both young planets", () => {
    const hot = events.find((e) => e.id === "heat")!;
    expect(materializeCataloguedStellarSystem(hot.systemId!)?.planets.map((p) => p.id)).toContain(
      hot.atlasId,
    );
    const young = events.find((e) => e.id === "nursery")!;
    expect(materializeCataloguedStellarSystem(young.atlasId!)?.planets.map((p) => p.name)).toEqual([
      "WISPIT 2 b",
      "WISPIT 2 c",
    ]);
  });
  it("preserves Kepler symmetry and delays the illustrative thermal peak", () => {
    expect(passage(0.5).au).toBeCloseTo(0.03138, 4);
    expect(passage(0).au).toBeCloseTo(passage(1).au, 8);
    expect(passage(0.25).z).toBeCloseTo(-passage(0.75).z, 8);
    expect(heatRise(0.52)).toBeCloseTo(610);
    expect(heatRise(0.5)).toBeLessThan(heatRise(0.52));
    expect(heatRise(1)).toBeLessThan(100);
    expect(outerYears).toBeCloseTo(414.1, 0);
  });
  it("separates the observer's projection from physical speed and ring transmission", () => {
    expect(apparentSpeed(17)).toBeCloseTo(4.96, 1);
    expect(apparentSpeed(90)).toBeCloseTo(0.985);
    expect(reading("jet", 0, 17, false)).toContain("0.985 c");
    expect([0, 0.5, 1].map(ringLight)).toEqual([1, 0.03, 1]);
  });
  for (const story of events)
    it(`seeks ${story.id} in every camera without replaying earlier frames`, () => {
      const g = graphics(),
        animate = scenes[story.id](g);
      function snapshot(t: number, view: string) {
        const pose = animate({ t, view, angle: 17, observed: true });
        const coordinates = [
          ...pose.eye,
          ...(pose.look ?? []),
          ...g.root.children.flatMap((m) => [...m.position.toArray(), ...m.scale.toArray()]),
        ];
        expect(coordinates.every(Number.isFinite)).toBe(true);
        return coordinates;
      }
      const before = snapshot(0.5, story.views[0]);
      for (const v of story.views)
        for (const [t] of [...story.moments, [1, "end"]] as [number, string][]) snapshot(t, v);
      expect(snapshot(0.5, story.views[0])).toEqual(before);
    });
});
