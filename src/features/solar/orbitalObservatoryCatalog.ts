import type { CatalogObject } from "../../catalog/types";
import { getSpacecraftState, type SpacecraftId } from "./spacecraftEphemeris";

export const ORBITAL_OBSERVATORY_SNAPSHOT_ISO = "2026-11-14T00:00:00.000Z";

const JPL_HORIZONS_URL = "https://ssd.jpl.nasa.gov/horizons/";
const NASA_ISS_URL = "https://www.nasa.gov/international-space-station/";
const NASA_HUBBLE_URL = "https://science.nasa.gov/mission/hubble/";
const NASA_WEBB_URL = "https://science.nasa.gov/mission/webb/";

export const ORBITAL_OBSERVATORY_IDS = [
  "iss",
  "hubble",
  "jwst",
] as const satisfies readonly SpacecraftId[];

export function isOrbitalObservatoryId(id: string) {
  return (ORBITAL_OBSERVATORY_IDS as readonly string[]).includes(id);
}

function snapshotPosition(id: SpacecraftId) {
  const state = getSpacecraftState(id, Date.parse(ORBITAL_OBSERVATORY_SNAPSHOT_ISO));
  if (!state) throw new Error(`Missing JPL Horizons state for ${id}`);
  return state.positionKm;
}

export const ORBITAL_OBSERVATORY_OBJECTS: readonly CatalogObject[] = [
  {
    id: "iss",
    name: "International Space Station",
    aliases: ["ISS", "Zarya"],
    type: "spacecraft",
    physicalPositionKm: snapshotPosition("iss"),
    physicalRadiusKm: 0.055,
    color: "#9ed7ff",
    overviewRadius: 0.008,
    arrivalDistanceDisplayUnits: 0.08,
    summary: "The continuously occupied orbital laboratory in low Earth orbit.",
    facts: [
      "JPL Horizons concatenates public two-line elements for the station; the bundled snapshot is not extrapolated outside its declared coverage.",
      "The close model is an official NASA asset; its configuration is a representative visualization rather than live assembly telemetry.",
    ],
    status: "Derived",
    sources: [
      { label: "JPL Horizons trajectory", url: JPL_HORIZONS_URL, kind: "primary" },
      { label: "NASA International Space Station", url: NASA_ISS_URL, kind: "primary" },
    ],
  },
  {
    id: "hubble",
    name: "Hubble Space Telescope",
    aliases: ["HST", "Hubble"],
    type: "spacecraft",
    physicalPositionKm: snapshotPosition("hubble"),
    physicalRadiusKm: 0.0066,
    color: "#c7dcff",
    overviewRadius: 0.004,
    arrivalDistanceDisplayUnits: 0.06,
    summary: "NASA and ESA's flagship ultraviolet, visible, and near-infrared observatory.",
    facts: [
      "JPL Horizons derives the orbit from concatenated public two-line elements and warns that future propagation is reliable only for days.",
      "The displayed attitude is a deterministic viewing aid, not reconstructed pointing telemetry.",
    ],
    status: "Derived",
    sources: [
      { label: "JPL Horizons trajectory", url: JPL_HORIZONS_URL, kind: "primary" },
      { label: "NASA Hubble mission", url: NASA_HUBBLE_URL, kind: "primary" },
    ],
  },
  {
    id: "jwst",
    name: "James Webb Space Telescope",
    aliases: ["JWST", "Webb"],
    type: "spacecraft",
    physicalPositionKm: snapshotPosition("jwst"),
    physicalRadiusKm: 0.011,
    color: "#f4c96e",
    overviewRadius: 0.006,
    arrivalDistanceDisplayUnits: 0.12,
    summary: "The infrared observatory flying a halo orbit around the Sun–Earth L2 region.",
    facts: [
      "The bundled Sun-centred ECLIPJ2000 state vectors come from the JPL Horizons flight trajectory.",
      "The deterministic Sun/Earth-facing attitude preserves the broad thermal orientation but is not mission attitude telemetry.",
    ],
    status: "Derived",
    sources: [
      { label: "JPL Horizons trajectory", url: JPL_HORIZONS_URL, kind: "primary" },
      { label: "NASA Webb mission", url: NASA_WEBB_URL, kind: "primary" },
    ],
  },
];
