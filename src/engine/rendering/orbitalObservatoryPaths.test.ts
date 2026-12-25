import { describe, expect, it } from "vitest";

import { BEPICOLOMBO_ORBIT_INSERTION_TIME_MS } from "../../features/solar/bepiColomboMission";
import { getSpacecraftEphemerisCoverage } from "../../features/solar/spacecraftEphemeris";
import {
  buildSpacecraftMotionPathSamples,
  buildSpacecraftTrajectorySamples,
} from "./spacecraftTrajectoryTrail";
import {
  buildOrbitalObservatoryGuide,
  getActiveSpacecraftMotionPath,
  getSpacecraftMotionPaths,
  getSpacecraftMotionTrailDurationDays,
  shouldShowOrbitalObservatoryPath,
} from "./orbitalObservatoryPaths";

describe("orbital observatory paths", () => {
  it("builds an expanded Earth-centred ISS guide", () => {
    const coverage = getSpacecraftEphemerisCoverage("iss");
    const currentDay = (coverage.endTimeMs - coverage.startTimeMs) / 86_400_000 / 2;
    const guide = buildOrbitalObservatoryGuide(
      "iss",
      buildSpacecraftTrajectorySamples("iss"),
      currentDay,
      true,
    )!;

    expect(guide.centreId).toBe("earth");
    expect(guide.points.length).toBe(257);
    expect(
      Math.max(
        ...guide.points.slice(1).map((point, index) => point.distanceTo(guide.points[index])),
      ),
    ).toBeLessThan(0.01);
    expect(Math.max(...guide.points.map((point) => point.length()))).toBeLessThan(0.25);
    expect(Math.min(...guide.points.map((point) => point.length()))).toBeGreaterThan(0.18);
    const timeMs = coverage.startTimeMs + currentDay * 86_400_000;
    const path = getActiveSpacecraftMotionPath("iss", timeMs, false)!;
    expect(path).toMatchObject({ kind: "orbit", centreId: "earth" });
    expect(getSpacecraftMotionTrailDurationDays(path, "iss", timeMs, 30)).toBeCloseTo(
      (92.68 / 1_440) * 0.72,
    );
  });

  it("does not build a guide or motion trail for Webb", () => {
    const coverage = getSpacecraftEphemerisCoverage("jwst");
    const currentDay = (Date.parse("2026-11-14T00:00:00Z") - coverage.startTimeMs) / 86_400_000;
    const guide = buildOrbitalObservatoryGuide(
      "jwst",
      buildSpacecraftTrajectorySamples("jwst"),
      currentDay,
      true,
    );

    expect(guide).toBeNull();
    expect(
      buildOrbitalObservatoryGuide(
        "jwst",
        buildSpacecraftTrajectorySamples("jwst"),
        currentDay,
        false,
      ),
    ).toBeNull();
    expect(getSpacecraftMotionPaths("jwst")).toEqual([]);
  });

  it("uses BepiColombo's Mercury-relative trail after insertion outside mission replay", () => {
    const id = "bepicolombo";
    const insertion = BEPICOLOMBO_ORBIT_INSERTION_TIME_MS;
    const earlyOrbit = Date.parse("2026-11-23T12:00:00Z");
    const laterOrbit = Date.parse("2026-12-01T12:00:00Z");
    expect(getActiveSpacecraftMotionPath(id, insertion - 1, false)?.kind).toBe("trajectory");
    expect(getActiveSpacecraftMotionPath(id, insertion, true)?.kind).toBe("trajectory");
    const path = getActiveSpacecraftMotionPath(id, insertion, false)!;
    expect(path).toMatchObject({ kind: "orbit", centreId: "mercury" });

    const { startTimeMs, samples } = buildSpacecraftMotionPathSamples(id, path);
    expect(startTimeMs).toBe(insertion);
    expect(samples.length).toBeGreaterThan(800);
    expect(Math.max(...samples.map(({ position }) => position.length()))).toBeLessThan(0.07);
    expect(
      Math.max(...samples.map(({ overviewPosition }) => overviewPosition!.length())),
    ).toBeLessThan(0.15);
    expect(getSpacecraftMotionTrailDurationDays(path, id, earlyOrbit, 30)).toBeGreaterThan(2);
    expect(getSpacecraftMotionTrailDurationDays(path, id, laterOrbit, 30)).toBeLessThan(1);
  });

  it("shows Earth observatory paths locally and all observatory paths at L2", () => {
    const base = {
      humanMadeObjectsVisible: true,
      localStellarSystemId: "sun",
      localSystemId: "earth",
    };
    expect(
      shouldShowOrbitalObservatoryPath({ ...base, atlasLevel: "planetary", centreId: "earth" }),
    ).toBe(true);
    expect(
      shouldShowOrbitalObservatoryPath({ ...base, atlasLevel: "planetary", centreId: "sun" }),
    ).toBe(false);
    expect(
      shouldShowOrbitalObservatoryPath({ ...base, atlasLevel: "body", centreId: "mercury" }),
    ).toBe(false);
    expect(
      shouldShowOrbitalObservatoryPath({
        ...base,
        atlasLevel: "body",
        centreId: "mercury",
        localSystemId: "mercury",
      }),
    ).toBe(true);
    expect(
      shouldShowOrbitalObservatoryPath({ ...base, atlasLevel: "solar", centreId: "sun" }),
    ).toBe(true);
  });
});
