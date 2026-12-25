import { Vector3 } from "three";
import { propagateDust } from "./cometDustDynamics";
import { AU_KM, DISPLAY_UNIT_KM } from "./solarUnits";
import { getCometState, type CometId } from "./cometEphemeris";

/** Illustrative emission history propagated through solar gravity and radiation pressure.
 * Returns world-oriented renderer offsets in display units; null means there is no
 * ephemeris for the whole 80-day emission window. Sizes/brightness are not calibrated.
 */
export function calculateCometDust(id: CometId, timeMs: number, count = 2500): Float32Array | null {
  const dayMs = 86_400_000;
  const current = getCometState(id, timeMs);
  if (!current || !getCometState(id, timeMs - 80 * dayMs)) return null;
  const now = new Vector3(...current.positionKm).divideScalar(AU_KM);
  let seed = 19371;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const result = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const age = random() * 80;
    const beta = 0.02 + 0.48 * random();
    const emitted = getCometState(id, timeMs - age * dayMs)!;
    const position = new Vector3(...emitted.positionKm).divideScalar(AU_KM);
    const velocity = new Vector3(...emitted.velocityKmPerSecond).multiplyScalar(86400 / AU_KM);
    const z = 2 * random() - 1,
      angle = 2 * Math.PI * random();
    const w = Math.sqrt(1 - z * z);
    const direction = new Vector3(w * Math.cos(angle), w * Math.sin(angle), z);
    velocity.addScaledVector(direction, (0.07 * Math.sqrt(beta) * 86400) / AU_KM);
    const offset = propagateDust({ position, velocity }, age, beta)
      .position.sub(now)
      .multiplyScalar(AU_KM / DISPLAY_UNIT_KM);
    result[3 * i] = offset.x;
    result[3 * i + 1] = offset.z;
    result[3 * i + 2] = -offset.y;
  }
  return result;
}
