import { createAtlasTransition, type AtlasTransition } from "../../features/atlas/atlasLevels";

// The background changes across the outer Solar System rather than near the
// planets: about 1,200–20,000 AU in the current display coordinate system.
export const ATLAS_BLEND_START_DISTANCE = 180_000;
export const ATLAS_BLEND_END_DISTANCE = 3_000_000;
export const ATLAS_BLEND_HALF_LIFE_SECONDS = 0.22;

export function smootherstep(value: number) {
  const clamped = Math.min(Math.max(value, 0), 1);
  return clamped * clamped * clamped * (clamped * (clamped * 6 - 15) + 10);
}

export function atlasBlendForDistance(
  distance: number,
  startDistance = ATLAS_BLEND_START_DISTANCE,
  endDistance = ATLAS_BLEND_END_DISTANCE,
) {
  if (!Number.isFinite(distance) || distance <= startDistance) return 0;
  if (distance >= endDistance) return 1;
  if (startDistance <= 0 || endDistance <= startDistance) return distance >= endDistance ? 1 : 0;

  const logStart = Math.log(startDistance);
  const logEnd = Math.log(endDistance);
  const progress = (Math.log(distance) - logStart) / (logEnd - logStart);
  return smootherstep(progress);
}

export function dampAtlasBlend(
  current: number,
  target: number,
  elapsedSeconds: number,
  halfLifeSeconds = ATLAS_BLEND_HALF_LIFE_SECONDS,
) {
  if (!Number.isFinite(current) || !Number.isFinite(target)) return 0;
  if (elapsedSeconds <= 0) return Math.min(Math.max(current, 0), 1);
  if (halfLifeSeconds <= 0) return Math.min(Math.max(target, 0), 1);

  const response = 1 - Math.exp((-Math.LN2 * elapsedSeconds) / halfLifeSeconds);
  return Math.min(Math.max(current + (target - current) * response, 0), 1);
}

export function dampAtlasTransition(
  transition: AtlasTransition,
  targetProgress: number,
  elapsedSeconds: number,
  halfLifeSeconds = ATLAS_BLEND_HALF_LIFE_SECONDS,
) {
  return createAtlasTransition(
    transition.from,
    transition.to,
    dampAtlasBlend(transition.progress, targetProgress, elapsedSeconds, halfLifeSeconds),
  );
}

export function mix(start: number, end: number, amount: number) {
  return start + (end - start) * Math.min(Math.max(amount, 0), 1);
}

export function getAtlasSkyOpacities(
  visual: boolean,
  solarStellarWeight: number,
  stellarGalacticWeight: number,
) {
  const solarToStellar = Math.min(Math.max(solarStellarWeight, 0), 1);
  const stellarToGalactic = Math.min(Math.max(stellarGalacticWeight, 0), 1);
  const stellarOpacity = visual ? 0.62 : 0.82;

  return {
    gaiaSky: mix(1, stellarOpacity, solarToStellar) * (1 - stellarToGalactic),
    deepSpace: (visual ? 1 : 0.78) * stellarToGalactic,
  };
}
