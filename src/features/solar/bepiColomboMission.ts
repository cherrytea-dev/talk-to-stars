import data from "./data/bepiColomboEphemeris.json";

export const BEPICOLOMBO_ID = "bepicolombo" as const;
export const BEPICOLOMBO_FACTS_URL =
  "https://www.esa.int/articles/about-us/directorates/science/bepicolombo/bepicolombo-factsheet";
export const BEPICOLOMBO_ARRIVAL_URL =
  "https://www.esa.int/articles/about-us/directorates/science/bepicolombo/latest-updates-bepicolombo-s-arrival-at-mercury";
export const BEPICOLOMBO_GEOMETRY_URL = "https://www.esa.int/media/bepicolombo-exploded-view";
export const BEPICOLOMBO_SEPARATION_URL =
  "https://www.esa.int/articles/about-us/directorates/operations/bepicolombo-begins-mercury-arrival-with-mtm-separation-success";
export const BEPICOLOMBO_LAUNCH_TIME_MS = Date.UTC(2018, 9, 20, 1, 45, 28);
// ESA's published planned separation time. The signal confirming it arrived later.
export const BEPICOLOMBO_MTM_SEPARATION_TIME_MS = Date.UTC(2026, 8, 3, 12);
export const BEPICOLOMBO_MTM_SEPARATION_ANIMATION_MS = 30 * 60_000;
export const BEPICOLOMBO_ORBIT_INSERTION_TIME_MS = data.insertionTimeMs;
export const BEPICOLOMBO_REPLAY_END_TIME_MS = data.replayEndTimeMs;
