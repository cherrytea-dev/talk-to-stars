import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const HORIZONS_API = "https://ssd.jpl.nasa.gov/api/horizons.api";
const OUTPUT = resolve("src/features/solar/data/spacecraftEphemerides.json");
const MISSIONS = [
  {
    id: "pioneer-10",
    command: "-23",
    start: "1972-03-04",
    stop: "2049-12-31",
    step: "10 d",
    extrapolateAfterCoverage: true,
  },
  {
    id: "pioneer-11",
    command: "-24",
    start: "1973-04-07",
    stop: "2049-12-31",
    step: "10 d",
    extrapolateAfterCoverage: true,
  },
  {
    id: "voyager-2",
    command: "-32",
    start: "1977-08-21",
    stop: "2049-12-31",
    step: "10 d",
    extrapolateAfterCoverage: true,
  },
  {
    id: "voyager-1",
    command: "-31",
    start: "1977-09-06",
    stop: "2049-12-31",
    step: "10 d",
    extrapolateAfterCoverage: true,
  },
  {
    id: "new-horizons",
    command: "-98",
    start: "2006-01-20",
    stop: "2049-12-31",
    step: "10 d",
    extrapolateAfterCoverage: true,
  },
  {
    id: "hubble",
    command: "-48",
    centre: "500@399",
    start: "2026-11-01",
    stop: "2026-12-01",
    step: "10 m",
    extrapolateAfterCoverage: false,
  },
  {
    id: "iss",
    command: "-125544",
    centre: "500@399",
    start: "2026-11-01",
    stop: "2026-12-01",
    step: "10 m",
    extrapolateAfterCoverage: false,
  },
  {
    id: "jwst",
    command: "-170",
    start: "2021-12-26",
    stop: "2031-11-08",
    step: "2 d",
    extrapolateAfterCoverage: false,
  },
];

const records = {};
for (const mission of MISSIONS) {
  const parameters = new URLSearchParams({
    format: "json",
    COMMAND: mission.command,
    OBJ_DATA: "NO",
    MAKE_EPHEM: "YES",
    EPHEM_TYPE: "VECTORS",
    CENTER: mission.centre ?? "500@10",
    START_TIME: mission.start,
    STOP_TIME: mission.stop,
    STEP_SIZE: mission.step,
    VEC_TABLE: "2",
    REF_PLANE: "ECLIPTIC",
    REF_SYSTEM: "J2000",
    OUT_UNITS: "KM-S",
    VEC_CORR: "NONE",
    CSV_FORMAT: "YES",
  });
  const response = await fetch(`${HORIZONS_API}?${parameters}`);
  if (!response.ok) throw new Error(`${mission.id}: Horizons returned ${response.status}`);
  const payload = await response.json();
  if (payload.error) throw new Error(`${mission.id}: ${payload.error}`);

  const block = payload.result.match(/\$\$SOE\s*([\s\S]*?)\s*\$\$EOE/)?.[1];
  if (!block) throw new Error(`${mission.id}: no vector block in Horizons response`);
  const samples = block
    .trim()
    .split("\n")
    .map((line) => line.split(",").map((value) => value.trim()))
    .map(([julianDate, , ...state]) => [Number(julianDate), ...state.slice(0, 6).map(Number)]);
  if (
    samples.some((sample) => sample.length !== 7 || sample.some((value) => !Number.isFinite(value)))
  ) {
    throw new Error(`${mission.id}: invalid state vector in Horizons response`);
  }
  records[mission.id] = {
    command: mission.command,
    centre: mission.centre ?? "500@10",
    step: mission.step,
    extrapolateAfterCoverage: mission.extrapolateAfterCoverage,
    samples,
  };
  console.log(`${mission.id}: ${samples.length} vectors`);
}

const output = {
  source: "NASA/JPL Horizons API",
  sourceUrl: "https://ssd.jpl.nasa.gov/horizons/",
  generatedAt: new Date().toISOString(),
  centre: "record-specific JPL Horizons centre",
  frame: "ECLIPJ2000",
  correction: "geometric / NONE",
  units: "km and km/s",
  interpolation: "cubic Hermite from record-specific position/velocity vectors",
  records,
};

await mkdir(dirname(OUTPUT), { recursive: true });
await writeFile(OUTPUT, `${JSON.stringify(output)}\n`);
