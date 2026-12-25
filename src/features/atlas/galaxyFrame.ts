import type { AtlasLevel } from "./atlasLevels";
import { PARSEC_DISPLAY_UNITS } from "../stellar/coordinates";

export interface GalaxyFrameCandidate {
  id: string;
  diameter: number;
  distance: number;
}

/** Preserve the established Milky Way/SMC boundaries; other hosts scale
 * their local navigation frame to the catalogue/model extent. */
export function getGalaxyFrameDistances(id: string, diameter: number) {
  if (id === "milky-way") return { enterDistance: 700_000_000_000, exitDistance: 950_000_000_000 };
  if (id === "small-magellanic-cloud")
    return {
      enterDistance: 24_000 * PARSEC_DISPLAY_UNITS,
      exitDistance: 32_000 * PARSEC_DISPLAY_UNITS,
    };
  return { enterDistance: diameter * 0.75, exitDistance: diameter };
}

/** Spatial membership never depends on which object is selected. Retaining
 * the current host through the overlap avoids flicker around its boundary.
 * A symbolic marker with no extent cannot define a galaxy interior. */
export function resolveGalaxyFrame(
  level: AtlasLevel,
  currentGalaxyId: string,
  candidates: Iterable<GalaxyFrameCandidate>,
): GalaxyFrameCandidate | null {
  if (!["galactic", "local-group", "local-volume", "galaxy-cluster"].includes(level)) return null;
  let nearest: GalaxyFrameCandidate | null = null;
  let nearestFraction = Infinity;
  for (const candidate of candidates) {
    if (
      !Number.isFinite(candidate.diameter) ||
      candidate.diameter <= 0 ||
      !Number.isFinite(candidate.distance) ||
      candidate.distance < 0
    )
      continue;
    const { enterDistance, exitDistance } = getGalaxyFrameDistances(
      candidate.id,
      candidate.diameter,
    );
    if (
      level === "galactic" &&
      candidate.id === currentGalaxyId &&
      candidate.distance < exitDistance
    )
      return candidate;
    const fraction = candidate.distance / enterDistance;
    if (fraction <= 1 && fraction < nearestFraction) {
      nearest = candidate;
      nearestFraction = fraction;
    }
  }
  return nearest;
}

/** Keep semantic descent adjacent even for a cold camera inside a distant host. */
export function getGalaxyFrameEntryLevel(level: AtlasLevel): AtlasLevel {
  if (level === "galaxy-cluster") return "local-volume";
  if (level === "local-volume") return "local-group";
  return "galactic";
}
