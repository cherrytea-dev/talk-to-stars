import { getCometEphemerisCoverage, type CometId } from "./cometEphemeris";

const DAY = 86_400_000;
/** Representative perihelion passages within the pinned Horizons snapshots. */
const PERIHELION: Record<CometId, string> = {
  "67p": "2015-08-13T00:00:00Z",
  halley: "1986-02-09T00:00:00Z",
  encke: "2023-10-22T00:00:00Z",
  "hale-bopp": "1997-04-01T00:00:00Z",
  neowise: "2020-07-03T00:00:00Z",
  "3i-atlas": "2025-10-29T00:00:00Z",
};

export function cometReplayWindow(id: CometId) {
  const perihelion = Date.parse(PERIHELION[id]);
  const coverage = getCometEphemerisCoverage(id);
  return {
    perihelion,
    start: Math.max(perihelion - 120 * DAY, coverage.startTimeMs + 80 * DAY),
    end: Math.min(perihelion + 120 * DAY, coverage.endTimeMs),
  };
}
