import { createAtlasTransition, type AtlasLevel } from "./atlasLevels";

/** Resolved spatial regions use the existing L3/L2 scales without becoming stellar systems.
 * Bounds describe source coverage and remain independent of simulation time and selection.
 */
export function resolveLocalStructureFrame(
  level: AtlasLevel,
  active: boolean,
  distance: number,
  referenceRadius: number,
) {
  if (!Number.isFinite(distance) || referenceRadius <= 0) return null;
  const radii = distance / referenceRadius;
  if (radii > (active ? 10 : 8)) return null;
  const interior = radii <= (active && level === "solar" ? 1.5 : 1.1);
  const nextLevel = interior ? "solar" : "stellar";
  const transition =
    radii > 6
      ? createAtlasTransition("stellar", "galactic", smooth((radii - 6) / 4))
      : createAtlasTransition("solar", "stellar", smooth((radii - 1.1) / 0.4));
  return { level: nextLevel as "solar" | "stellar", transition };
}

function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}
