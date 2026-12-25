import { describe, expect, it } from "vitest";

import {
  getSpacecraftEphemerisCoverage,
  getSpacecraftMissionLaunch,
  getSpacecraftState,
  getSpacecraftTrail,
  MISSION_REPLAY_SPACECRAFT_IDS,
} from "./spacecraftEphemeris";

describe("spacecraft ephemerides", () => {
  it("returns no spacecraft before launch coverage", () => {
    expect(getSpacecraftState("new-horizons", Date.parse("2005-01-01T00:00:00Z"))).toBeNull();
  });

  it("exposes each mission's launch-to-ephemeris coverage window", () => {
    const coverage = getSpacecraftEphemerisCoverage("voyager-2");
    expect(new Date(coverage.startTimeMs).toISOString()).toBe("1977-08-21T00:00:00.000Z");
    expect(coverage.endTimeMs).toBeGreaterThan(Date.parse("2031-01-01T00:00:00Z"));
  });

  it("keeps every sourced launch immediately before its first ephemeris sample", () => {
    for (const id of MISSION_REPLAY_SPACECRAFT_IDS) {
      const launch = getSpacecraftMissionLaunch(id);
      const coverage = getSpacecraftEphemerisCoverage(id);
      expect(launch.timeMs).toBeLessThan(coverage.startTimeMs);
      expect(coverage.startTimeMs - launch.timeMs).toBeLessThan(24 * 60 * 60 * 1_000);
      expect(launch.sourceUrl).toMatch(/^https:\/\//);
    }
  });

  it("does not extrapolate short-lived Earth-orbit TLE solutions", () => {
    for (const id of ["iss", "hubble"] as const) {
      const coverage = getSpacecraftEphemerisCoverage(id);
      expect(getSpacecraftState(id, coverage.startTimeMs)).not.toBeNull();
      expect(getSpacecraftState(id, coverage.endTimeMs)).not.toBeNull();
      expect(getSpacecraftState(id, coverage.endTimeMs + 1)).toBeNull();
    }
  });

  it("keeps Webb on its long-lived JPL flight trajectory", () => {
    const coverage = getSpacecraftEphemerisCoverage("jwst");
    expect(new Date(coverage.startTimeMs).toISOString()).toBe("2021-12-26T00:00:00.000Z");
    expect(coverage.endTimeMs).toBeGreaterThan(Date.parse("2031-01-01T00:00:00Z"));
  });

  it("interpolates a plausible current heliocentric state", () => {
    const state = getSpacecraftState("voyager-1", Date.parse("2026-11-09T00:00:00Z"));
    expect(state).not.toBeNull();
    expect(Math.hypot(...state!.positionKm) / 149_597_870.7).toBeGreaterThan(160);
    expect(Math.hypot(...state!.velocityKmPerSecond)).toBeGreaterThan(10);
  });

  it("builds a chronological trail ending at the current state", () => {
    const time = Date.parse("2026-11-09T00:00:00Z");
    const state = getSpacecraftState("new-horizons", time)!;
    const trail = getSpacecraftTrail("new-horizons", time, 365, 24);
    expect(trail).toHaveLength(24);
    expect(trail.at(-1)).toEqual(state.positionKm);
    expect(Math.hypot(...trail[0])).toBeLessThan(Math.hypot(...trail.at(-1)!));
  });
});
