import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BLACK_HOLES_BY_ID } from "../cosmos/blackHoleCatalog";
import { findEventReplay } from "./eventReplay";
import {
  accretedCount,
  deepSpread,
  encounterKey,
  encounterTime,
  orbitTrack,
  readEncounter,
  STAR_RADIUS,
} from "./tidalEncounter";

describe("Tidal encounters", () => {
  it("resolves the illustrative destination separately from the model", () => {
    const event = findEventReplay("tidal-encounter")!;
    expect(BLACK_HOLES_BY_ID.get(event.setting!.anchor)?.massSolar).toBe(1400000);
    expect(event.comparison?.options).toHaveLength(3);
    expect(event.setting!.clock(90, 2)).toContain("Flyby");
    expect(event.setting!.clock(90, 0)).toContain("SPH");
  });
  it("places the intact pass outside the tidal radius and the deep pass outside capture", () => {
    const [wide, shallow, deep] = [0.4, 1, 5].map((b) => orbitTrack(b)(0).r);
    expect(wide).toBeGreaterThan(100 * STAR_RADIUS);
    expect(shallow).toBeLessThan(100 * STAR_RADIUS);
    expect(deep).toBeLessThan(shallow);
    expect(deep).toBeGreaterThan(4);
    expect(orbitTrack(1, -1)(26 * 86400).r).toBeLessThan(100);
    expect(orbitTrack(1, 1)(26 * 86400).r).toBeGreaterThan(10000);
  });
  it("keeps cumulative sink counts independent of the test particle trajectories", () => {
    expect(accretedCount(3350, 1)).toBe(0);
    expect(accretedCount(3351, 1)).toBeGreaterThan(0);
    expect(accretedCount(14 * 86400, 0)).toBe(0);
    expect(accretedCount(15 * 86400, 0)).toBe(1);
    expect(accretedCount(30 * 86400, 0)).toBe(190);
    expect(accretedCount(30 * 86400, 1)).toBe(3548);
    expect(accretedCount(31 * 86400, 1)).toBeUndefined();
    expect(accretedCount(0, 2)).toBeUndefined();
    expect(encounterKey(60, 1, false)).toHaveLength(3);
    expect(encounterKey(60, 1, true)).toHaveLength(1);
    expect(encounterKey(90, 1, false)[0].label).toBe("Cooler gas");
  });
  it("turns the bound flank around earlier in the deep run", () => {
    const frames = readEncounter(
      Uint8Array.from(readFileSync("public/assets/tidal/beta5.bin")).buffer,
    );
    const spread = deepSpread(frames[0], frames[1]);
    const deep = orbitTrack(5, -1, spread),
      shallow = orbitTrack(1, -1);
    expect(deep(10 * 86400).r).toBeLessThan(deep(9 * 86400).r);
    expect(shallow(10 * 86400).r).toBeGreaterThan(shallow(9 * 86400).r);
    expect(deep(17 * 86400).phi).toBeGreaterThan(2 * Math.PI);
    expect(orbitTrack(5, 1, spread)(17 * 86400).r).toBeGreaterThan(10000);
  });
  it("maps presentation seconds monotonically to the physical clock", () => {
    for (let i = 1; i <= 120; i++) expect(encounterTime(i)).toBeGreaterThan(encounterTime(i - 1));
    expect(encounterTime(30)).toBeCloseTo(0);
    expect(encounterTime(120) / 86400).toBeCloseTo(365);
  });
  it("reads each measured epoch and initial sphere from both archives", () => {
    for (const url of findEventReplay("tidal-encounter")!.setting!.files) {
      const frames = readEncounter(Uint8Array.from(readFileSync("public" + url)).buffer);
      expect(frames.map((f) => Math.round(f.day))).toEqual([
        0, 30, 60, 90, 120, 150, 180, 240, 300, 365,
      ]);
      expect(Math.hypot(...frames[0].origin)).toBeCloseTo(471.3, 0);
      for (const frame of frames) {
        expect(frame.samples.every(Number.isFinite)).toBe(true);
        expect(frame.samples.some((x, i) => i % 7 === 6 && x > 0)).toBe(true);
      }
    }
    expect(() => readEncounter(new ArrayBuffer(16))).toThrow();
  });
});
