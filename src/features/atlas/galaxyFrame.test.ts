import { describe, expect, it } from "vitest";
import {
  getGalaxyFrameDistances,
  getGalaxyFrameEntryLevel,
  resolveGalaxyFrame,
} from "./galaxyFrame";
import { PARSEC_DISPLAY_UNITS } from "../stellar/coordinates";

const pc = PARSEC_DISPLAY_UNITS;
const m31 = { id: "andromeda-galaxy", diameter: 54_000 * pc, distance: 35_000 * pc };
const mw = { id: "milky-way", diameter: 30_000 * pc, distance: 765_000 * pc };

describe("spatial galaxy host frames", () => {
  it("enters Andromeda with the Milky Way as the previous host, independently of selection", () => {
    expect(resolveGalaxyFrame("local-group", "milky-way", [mw, m31])).toEqual(m31);
    for (const id of [
      "triangulum-galaxy",
      "large-magellanic-cloud",
      "m81-pilot",
      "mcconnachie-m32",
    ]) {
      const galaxy = { id, diameter: 100, distance: 60 };
      expect(resolveGalaxyFrame("local-group", "milky-way", [mw, galaxy])).toEqual(galaxy);
    }
  });

  it("retains the current host through hysteresis and exits at its own extent", () => {
    const overlap = { ...m31, distance: 50_000 * pc };
    expect(resolveGalaxyFrame("galactic", m31.id, [overlap, mw])).toEqual(overlap);
    expect(resolveGalaxyFrame("local-group", m31.id, [overlap, mw])).toBeNull();
    expect(
      resolveGalaxyFrame("galactic", m31.id, [{ ...m31, distance: 54_000 * pc }, mw]),
    ).toBeNull();
  });

  it("prefers an enclosing host and does not let a small satellite steal its active frame", () => {
    const satellite = { id: "mcconnachie-andromeda-i", diameter: 1000 * pc, distance: 600 * pc };
    expect(resolveGalaxyFrame("galactic", m31.id, [satellite, m31])).toEqual(m31);
    expect(resolveGalaxyFrame("local-group", "milky-way", [m31, satellite])).toEqual(satellite);
  });

  it("preserves Milky Way and SMC boundaries and descends one level at a time", () => {
    expect(getGalaxyFrameDistances("milky-way", 1)).toEqual({
      enterDistance: 700_000_000_000,
      exitDistance: 950_000_000_000,
    });
    expect(getGalaxyFrameDistances("small-magellanic-cloud", 1)).toEqual({
      enterDistance: 24_000 * PARSEC_DISPLAY_UNITS,
      exitDistance: 32_000 * PARSEC_DISPLAY_UNITS,
    });
    expect(getGalaxyFrameEntryLevel("galaxy-cluster")).toBe("local-volume");
    expect(getGalaxyFrameEntryLevel("local-volume")).toBe("local-group");
    expect(getGalaxyFrameEntryLevel("local-group")).toBe("galactic");
  });

  it("does not intercept local systems or invent interiors for symbolic markers", () => {
    for (const level of ["solar", "stellar", "planetary", "body"] as const)
      expect(resolveGalaxyFrame(level, "milky-way", [m31])).toBeNull();
    expect(resolveGalaxyFrame("local-group", "milky-way", [{ ...m31, diameter: 0 }])).toBeNull();
  });
});
