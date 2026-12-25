import type { CatalogObject } from "../../catalog/types";
import { getCometState, type CometId } from "./cometEphemeris";

const HORIZONS = "https://ssd.jpl.nasa.gov/horizons/";
const records: readonly {
  id: CometId;
  name: string;
  aliases: string[];
  radiusKm: number;
  summary: string;
  facts: string[];
  nasa: string;
}[] = [
  {
    id: "67p",
    name: "67P/Churyumov–Gerasimenko",
    aliases: ["67P", "Churyumov-Gerasimenko", "Чурюмова — Герасименко"],
    radiusKm: 2,
    summary: "A Jupiter-family comet visited by Rosetta and Philae.",
    facts: [
      "Rosetta orbited the nucleus and Philae landed in 2014.",
      "The 67P nucleus shape derives from Rosetta NAVCAM; the orbit is a bounded Horizons ephemeris.",
    ],
    nasa: "67p-churyumov-gerasimenko",
  },
  {
    id: "halley",
    name: "1P/Halley",
    aliases: ["1P", "Halley", "комета Галлея"],
    radiusKm: 5,
    summary: "The famous periodic comet on a retrograde orbit.",
    facts: [
      "The mean orbital period is about 76 years.",
      "The nucleus was observed by spacecraft during the 1986 apparition.",
    ],
    nasa: "1p-halley",
  },
  {
    id: "encke",
    name: "2P/Encke",
    aliases: ["2P", "Encke", "комета Энке"],
    radiusKm: 2.4,
    summary: "A short-period comet and the parent of the Taurid meteor stream.",
    facts: ["Its orbital period is approximately 3.3 years."],
    nasa: "2p-encke",
  },
  {
    id: "hale-bopp",
    name: "C/1995 O1 (Hale–Bopp)",
    aliases: ["Hale-Bopp", "Hale Bopp", "Хейла — Боппа", "Хейла-Боппа"],
    radiusKm: 30,
    summary: "A bright long-period comet observed in 1997.",
    facts: [
      "Passed perihelion on 1 April 1997.",
      "Its elongated orbit and nucleus size are estimates; its close-up shape is illustrative.",
    ],
    nasa: "c-1995-o1-hale-bopp",
  },
  {
    id: "neowise",
    name: "C/2020 F3 (NEOWISE)",
    aliases: ["NEOWISE", "C/2020 F3", "Неовайз"],
    radiusKm: 0,
    summary: "A bright long-period comet seen in 2020.",
    facts: ["The nucleus was not resolved; its size and close-up shape are uncertain."],
    nasa: "c-2020-f3-neowise",
  },
  {
    id: "3i-atlas",
    name: "3I/ATLAS",
    aliases: ["3I", "3I ATLAS", "C/2025 N1", "3И Атлас"],
    radiusKm: 0,
    summary: "An interstellar comet following an unbound trajectory through the Solar System.",
    facts: [
      "Its hyperbolic orbit is not a closed orbit around the Sun.",
      "The nucleus size and close-up shape remain uncertain.",
    ],
    nasa: "3i-atlas",
  },
];

export const COMET_OBJECTS: readonly CatalogObject[] = records.map((record) => ({
  id: record.id,
  name: record.name,
  aliases: record.aliases,
  type: "comet",
  physicalPositionKm: getCometState(record.id, Date.UTC(2026, 11, 1))!.positionKm,
  physicalRadiusKm: record.radiusKm || 1,
  physicalRadiusIsPlaceholder: record.radiusKm === 0,
  // Illustrative charcoal-dark, dust-covered surface; not a measured colour for each nucleus.
  color: "#45413e",
  overviewRadius: 0.012,
  arrivalDistanceDisplayUnits: 0.08,
  summary: record.summary,
  facts: [
    ...record.facts,
    "Horizons positions are interpolated within the dated local ephemeris; they are unavailable outside its coverage.",
  ],
  status: "Derived",
  sources: [
    { label: "NASA/JPL Horizons", url: HORIZONS, kind: "primary" },
    {
      label: "NASA comet information",
      url: `https://science.nasa.gov/solar-system/comets/${record.nasa}/`,
      kind: "reference",
    },
  ],
}));
