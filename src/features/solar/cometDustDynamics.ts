import { Vector3 } from "three";

// Adapted from Miks Balodis and Gints Jasmonts, comet_tail_simulation,
// Physics.js, MIT license; see ../../labs/comet/UPSTREAM-LICENSE.txt.
export const COMET_SOLAR_MU_AU3_DAY2 = (1.32712440018e20 * 86400 ** 2) / 1.495978707e11 ** 3;
export interface OrbitalState {
  position: Vector3;
  velocity: Vector3;
}

function stumpffC(z: number) {
  if (Math.abs(z) < 1e-8) return 0.5 - z / 24 + (z * z) / 720 - z ** 3 / 40320;
  if (z > 0) return (1 - Math.cos(Math.sqrt(z))) / z;
  return (Math.cosh(Math.sqrt(-z)) - 1) / -z;
}
function stumpffS(z: number) {
  if (Math.abs(z) < 1e-8) return 1 / 6 - z / 120 + (z * z) / 5040 - z ** 3 / 362880;
  if (z > 0) {
    const root = Math.sqrt(z);
    return (root - Math.sin(root)) / root ** 3;
  }
  const root = Math.sqrt(-z);
  return (Math.sinh(root) - root) / root ** 3;
}

/** Universal-variable Kepler propagation for 0 <= beta <= 0.5 and this lab's time window. */
export function propagateDust(
  initial: OrbitalState,
  elapsedDays: number,
  beta: number,
): OrbitalState {
  if (elapsedDays === 0)
    return { position: initial.position.clone(), velocity: initial.velocity.clone() };
  const mu = COMET_SOLAR_MU_AU3_DAY2 * (1 - beta);
  if (!(mu > 0) || !Number.isFinite(elapsedDays))
    throw new RangeError("Unsupported dust propagation parameters");
  const r0 = initial.position.length(),
    v0 = initial.velocity.length();
  const radialVelocity = initial.position.dot(initial.velocity) / r0;
  const alpha = 2 / r0 - (v0 * v0) / mu;
  const sqrtMu = Math.sqrt(mu);
  let x = sqrtMu * Math.abs(alpha) * elapsedDays;
  let converged = false;
  for (let i = 0; i < 60; i++) {
    const z = alpha * x * x,
      c = stumpffC(z),
      s = stumpffS(z);
    const f =
      ((r0 * radialVelocity) / sqrtMu) * x * x * c +
      (1 - alpha * r0) * x ** 3 * s +
      r0 * x -
      sqrtMu * elapsedDays;
    const df =
      ((r0 * radialVelocity) / sqrtMu) * x * (1 - z * s) + (1 - alpha * r0) * x * x * c + r0;
    const dx = -f / df;
    x += dx;
    if (Math.abs(dx) < 1e-12) {
      converged = true;
      break;
    }
  }
  if (!converged || !Number.isFinite(x)) throw new Error("Dust orbit solver did not converge");
  const z = alpha * x * x,
    c = stumpffC(z),
    s = stumpffS(z);
  const f = 1 - ((x * x) / r0) * c,
    g = elapsedDays - (x ** 3 / sqrtMu) * s;
  const position = initial.position.clone().multiplyScalar(f).addScaledVector(initial.velocity, g);
  const r = position.length();
  const fdot = (sqrtMu / (r * r0)) * (z * s - 1) * x;
  const gdot = 1 - ((x * x) / r) * c;
  const velocity = initial.position
    .clone()
    .multiplyScalar(fdot)
    .addScaledVector(initial.velocity, gdot);
  return { position, velocity };
}
