import { Vector3 } from "three";
import {
  COMET_SOLAR_MU_AU3_DAY2 as MU,
  propagateDust,
} from "../../features/solar/cometDustDynamics";
export { propagateDust } from "../../features/solar/cometDustDynamics";

// Adapted from Miks Balodis and Gints Jasmonts, comet_tail_simulation,
// Physics.js and Comet.js, MIT license; see UPSTREAM-LICENSE.txt and study notes.
// This narrowly scoped elliptic / positive-mu implementation uses AU and days.
const ECCENTRICITY = 0.64090813;
const PERIHELION_AU = 1.24326564;
export const DUST_AU_TO_SCENE = 30;
export const DUST_WINDOW_DAYS = 80;

export interface OrbitalState {
  position: Vector3;
  velocity: Vector3;
}

export function cometState(daysFromPerihelion: number): OrbitalState {
  const a = PERIHELION_AU / (1 - ECCENTRICITY);
  const n = Math.sqrt(MU / a ** 3);
  const mean = n * daysFromPerihelion;
  let eccentric = mean;
  for (let i = 0; i < 50; i++) {
    const delta =
      (eccentric - ECCENTRICITY * Math.sin(eccentric) - mean) /
      (1 - ECCENTRICITY * Math.cos(eccentric));
    eccentric -= delta;
    if (Math.abs(delta) < 1e-13) break;
  }
  const c = Math.cos(eccentric),
    s = Math.sin(eccentric);
  const root = Math.sqrt(1 - ECCENTRICITY ** 2);
  const edot = n / (1 - ECCENTRICITY * c);
  return {
    position: new Vector3(a * (c - ECCENTRICITY), a * root * s, 0),
    velocity: new Vector3(-a * s * edot, a * root * c * edot, 0),
  };
}

// Relative coordinates use the actual instantaneous anti-solar and tangential axes.
// Ejection and size distributions are assumed for this exploratory view.
export function makeDustSnapshot(daysFromPerihelion: number, count = 5000): Float32Array {
  let seed = 19371;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const current = cometState(daysFromPerihelion);
  const radial = current.position.clone().normalize();
  const tangent = new Vector3(-radial.y, radial.x, 0);
  const positions = new Float32Array(count * 3);
  const metresPerSecondToAuPerDay = 86400 / 1.495978707e11;
  for (let i = 0; i < count; i++) {
    const age = random() * DUST_WINDOW_DAYS;
    const beta = 0.02 + 0.48 * random();
    const emitted = cometState(daysFromPerihelion - age);
    const cosTheta = 2 * random() - 1,
      azimuth = 2 * Math.PI * random();
    const width = Math.sqrt(1 - cosTheta * cosTheta);
    const direction = new Vector3(width * Math.cos(azimuth), width * Math.sin(azimuth), cosTheta);
    emitted.velocity.addScaledVector(direction, 70 * Math.sqrt(beta) * metresPerSecondToAuPerDay);
    const offset = propagateDust(emitted, age, beta).position.sub(current.position);
    positions[i * 3] = offset.dot(radial) * DUST_AU_TO_SCENE;
    positions[i * 3 + 1] = -offset.dot(tangent) * DUST_AU_TO_SCENE;
    positions[i * 3 + 2] = offset.z * DUST_AU_TO_SCENE;
  }
  return positions;
}
