import { describe, expect, it } from "vitest";
import { COMET_IDS, getCometState } from "./cometEphemeris";
import { cometReplayWindow } from "./cometReplay";
import { calculateCometDust } from "./cometDust";

const DAY = 86_400_000;
describe("comet flyby replays", () => {
  it.each(COMET_IDS)("keeps %s's replay and its dust history inside the ephemeris", (id) => {
    const { start, end, perihelion } = cometReplayWindow(id);
    expect(start).toBeLessThan(perihelion);
    expect(end).toBeGreaterThan(perihelion);
    expect(getCometState(id, start - 80 * DAY)).not.toBeNull();
    expect(getCometState(id, end)).not.toBeNull();
    for (const time of [start, perihelion, end]) {
      const dust = calculateCometDust(id, time, 500);
      expect(dust).not.toBeNull();
      expect(Array.from(dust!).every(Number.isFinite)).toBe(true);
    }
  });
});
