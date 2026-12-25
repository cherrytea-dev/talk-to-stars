import { Vector3 } from "three/webgpu";
import { calculatePlanetPositionById } from "../../features/solar/jplApproximate";
import { SOLAR_OBJECTS_BY_ID } from "../../features/solar/solarCatalog";
import {
  getSpacecraftEncounterPlanet,
  type Vector3Tuple,
  type SpacecraftId,
} from "../../features/solar/spacecraftEphemeris";
import { DISPLAY_UNIT_KM } from "../../features/solar/solarUnits";

/** Place a sourced encounter relative to the planet that Atlas actually renders. */
export function getSpacecraftEncounterDisplayPositions(
  id: SpacecraftId,
  timeMs: number,
  positionKm: Vector3Tuple,
) {
  const encounter = getSpacecraftEncounterPlanet(id, timeMs);
  if (!encounter || encounter.weight === 0) return null;
  const planet = SOLAR_OBJECTS_BY_ID.get(encounter.id);
  const atlasPosition = calculatePlanetPositionById(encounter.id, new Date(timeMs));
  if (!planet || !atlasPosition) return null;

  const position = new Vector3(...positionKm);
  const relative = position.clone().sub(new Vector3(...encounter.positionKm));
  position.addScaledVector(
    new Vector3(...atlasPosition).sub(new Vector3(...encounter.positionKm)),
    encounter.weight,
  );

  // Keep the altitude above the enlarged Visual surface continuous with the cruise path.
  const distance = relative.length();
  const radiusKm = planet.physicalRadiusKm;
  const visualRadiusKm = planet.overviewRadius * DISPLAY_UNIT_KM;
  const fade = Math.max(0, 1 - distance / 2_000_000);
  const lift = (visualRadiusKm - radiusKm) * Math.min(distance / radiusKm, 1) * fade;
  const overviewPosition = position
    .clone()
    .addScaledVector(relative.normalize(), lift * encounter.weight);
  return { position, overviewPosition };
}
