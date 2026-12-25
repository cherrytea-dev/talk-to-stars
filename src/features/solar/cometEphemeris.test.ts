import { describe, expect, it } from "vitest";
import {
  COMET_IDS,
  getCometEphemerisCoverage,
  getCometPathInterval,
  getCometState,
} from "./cometEphemeris";
import { AU_KM } from "./solarUnits";

describe("JPL comet ephemerides", () => {
  it("covers all six candidates without extrapolating beyond sourced dates", () => {
    expect(COMET_IDS).toHaveLength(6);
    for (const id of COMET_IDS) {
      const coverage = getCometEphemerisCoverage(id);
      expect(getCometState(id, coverage.startTimeMs)).not.toBeNull();
      expect(getCometState(id, coverage.endTimeMs)).not.toBeNull();
      expect(getCometState(id, coverage.startTimeMs - 1000)).toBeNull();
      expect(getCometState(id, coverage.endTimeMs + 1000)).toBeNull();
      expect(getCometState(id, Date.parse("2026-12-01T00:00:00Z"))).not.toBeNull();
    }
  });
  it("places 67P and Hale–Bopp near their observed perihelion distances", () => {
    const radius = (id: "67p" | "hale-bopp", date: string) =>
      Math.hypot(...getCometState(id, Date.parse(date))!.positionKm) / AU_KM;
    expect(radius("67p", "2015-08-13T00:00:00Z")).toBeCloseTo(1.24, 1);
    expect(radius("hale-bopp", "1997-04-01T00:00:00Z")).toBeCloseTo(0.89, 1);
  });
  it("keeps daily interpolation near Encke's perihelion close to a separate Horizons sample", () => {
    // Horizons 2023-10-22 12:00 TDB, 2026-12-01 retrieval, km in ECLIPJ2000.
    const expected = [-48014796.02650148, 16553968.46623413, -1233607.105231205];
    const actual = getCometState("encke", Date.parse("2023-10-22T12:00:00Z"))!.positionKm;
    expect(Math.hypot(...actual.map((value, i) => value - expected[i]))).toBeLessThan(30);
  });
  it("shows 3I/ATLAS receding after its 2025 perihelion", () => {
    const r = (date: string) =>
      Math.hypot(...getCometState("3i-atlas", Date.parse(date))!.positionKm);
    expect(r("2026-12-01T00:00:00Z")).toBeGreaterThan(r("2025-10-30T00:00:00Z"));
  });
  it.each([
    ["67p", "2016-01-01", 5, 8],
    ["encke", "2022-01-01", 2.5, 4],
  ] as const)(
    "shows one sourced revolution of %s containing the selected date",
    (id, iso, minYears, maxYears) => {
      const time = Date.parse(iso);
      const interval = getCometPathInterval(id, time);
      const years = (interval.endTimeMs - interval.startTimeMs) / (365.25 * 86400_000);
      expect(interval.startTimeMs).toBeLessThan(time);
      expect(interval.endTimeMs).toBeGreaterThan(time);
      expect(years).toBeGreaterThan(minYears);
      expect(years).toBeLessThan(maxYears);
    },
  );
  it("keeps long-period and unbound tracks as finite sourced arcs", () => {
    for (const id of ["halley", "hale-bopp", "neowise", "3i-atlas"] as const)
      expect(getCometPathInterval(id, Date.parse("2026-01-01"))).toEqual(
        getCometEphemerisCoverage(id),
      );
  });
});
