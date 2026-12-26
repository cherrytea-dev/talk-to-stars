import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BLACK_HOLES_BY_ID } from "../cosmos/blackHoleCatalog";
import { findEventReplay } from "./eventReplay";
import {
  accretedCount,
  alignStream,
  deepSpread,
  encounterKey,
  encounterShot,
  radialField,
  snapshotFields,
  placeField,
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
    expect(encounterKey(60, 1)).toHaveLength(1);
    expect(encounterKey(60, 2)).toEqual([]);
    expect(encounterKey(90, 1)).toEqual([]);
  });
  it("interpolates mass shells without moving unrelated samples backwards in time", () => {
    function field(radii: number[]) {
      return radialField({
        day: 0,
        origin: [0, 0, 0],
        samples: Float32Array.from(radii.flatMap((r) => [r, 0, 0, -1, 0, 0, r === 0 ? 0 : 1])),
      });
    }
    const a = field([30, 10, 0, 20]),
      b = field([50, 20]);
    const out = new Float32Array(12);
    for (const f of [0, 0.25, 0.5, 0.75, 1]) {
      placeField(a, b, f, 1, out);
      expect([out[0], out[3], out[9]]).toEqual([30 + 20 * f, 10 + 10 * f, 20 + 15 * f]);
      placeField(b, a, 1 - f, 1, out);
      expect([out[0], out[3]]).toEqual([30 + 20 * f, 10 + 10 * f]);
    }
  });
  it("matches the shell speed across dumps and stops at a reversal", () => {
    const fields = snapshotFields(
      [0, 10, 40, 60, 55].map((r, i) => ({
        day: 30 * i,
        origin: [0, 0, 0],
        samples: Float32Array.from([r, 0, 0, 0, 0, 0, 1, 2 * r, 0, 0, 0, 0, 0, 1]),
      })),
    );
    const radius = (i: number, f: number) => {
      const out = new Float32Array(6);
      placeField(fields[i], fields[i + 1], f, 1, out, 1, 30);
      const reverse = new Float32Array(6);
      placeField(fields[i + 1], fields[i], 1 - f, 1, reverse, 1, -30);
      expect(reverse).toEqual(out);
      return out[0];
    };
    expect(radius(1, 1)).toBe(40);
    expect(40 - radius(1, 0.999)).toBeCloseTo(radius(2, 0.001) - 40, 3);
    expect(radius(2, 0.999)).toBeCloseTo(60, 3);
    expect(radius(3, 0.001)).toBeCloseTo(60, 3);
  });
  it("eases out after the turn and holds the 70 AU ruler through the full expansion", () => {
    for (const variant of [0, 1, 2]) {
      const range = (t: number) => encounterShot(t, variant, 0).range;
      let worst = 0;
      for (let i = 1; i <= 120 * 30; i++) {
        worst = Math.max(worst, Math.abs(Math.log(range(i / 30) / range((i - 1) / 30))));
      }
      expect(worst).toBeLessThan(0.02);
      expect(encounterShot(72, variant, 0).ruler.label).toBe("70 AU");
      for (let t = 38; t <= 72; t++) expect(range(t)).toBeGreaterThanOrEqual(range(t - 1));
      for (const [start, end] of [
        [23, 37],
        [72, 120],
      ]) {
        for (let t = start; t <= end; t++) expect(range(t)).toBeCloseTo(range(start), 7);
      }
    }
  });
  it("matches the same physical shell during the model to archive handoff", () => {
    const field = (r: number) =>
      radialField({ day: 0, origin: [0, 0, 0], samples: Float32Array.of(r, 0, 0, 0, 0, 0, 1) });
    const a = field(8),
      b = field(20),
      out = new Float32Array(3);
    for (const f of [0, 0.25, 0.5, 0.75, 1]) {
      placeField(a, b, f, 1, out, 0.5);
      expect(out[0]).toBeCloseTo(8 + 2 * f);
      placeField(b, a, 1 - f, 0.5, out, 1);
      expect(out[0]).toBeCloseTo(8 + 2 * f);
    }
  });
  it("registers coherent directions without changing radii or measured endpoints", () => {
    const field = radialField({
      day: 0,
      origin: [0, 0, 0],
      samples: Float32Array.of(5, 0, 0, 0, 0, 0, 1),
    });
    const a = Float32Array.of(5, 0, 0),
      b = Float32Array.of(Math.cos(0.2) * 5, 0, Math.sin(0.2) * 5);
    const source = b.slice();
    alignStream(field, a, field, b, 1);
    expect(b).toEqual(source);
    alignStream(field, a, field, b, 0.5);
    expect(Math.hypot(...a)).toBeCloseTo(5, 5);
    expect(Math.hypot(...b)).toBeCloseTo(5, 5);
    expect(a[2]).toBeCloseTo(b[2], 5);
    expect(Math.atan2(a[2], a[0])).toBeCloseTo(0.1, 5);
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
    expect(encounterTime(136)).toBe(encounterTime(120));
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
