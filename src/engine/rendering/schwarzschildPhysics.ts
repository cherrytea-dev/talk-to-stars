export function getSchwarzschildScales(massSolar: number) {
  if (!Number.isFinite(massSolar) || massSolar <= 0)
    throw new RangeError("Compact-object mass must be positive");
  const gravitationalMass = 6.6743e-11 * massSolar * 1.98847e30;
  return {
    massSolar,
    schwarzschildRadiusKm: (2 * gravitationalMass) / (299792458 ** 2 * 1000),
    gravitationalTimeSeconds: gravitationalMass / 299792458 ** 3,
  };
}
/** Schwarzschild null geodesics. Lengths are in Schwarzschild radii (Rs = 2GM/c²). */
export const SCHWARZSCHILD_RAY_STEPS = 640;
export const SCHWARZSCHILD_RAY_STEP = 0.025;
/** Finite static observer's local sky angle, including the gravitational lapse. */
export function schwarzschildImpactParameter(radiusRs: number, angleRadians: number) {
  return (radiusRs * Math.sin(angleRadians)) / Math.sqrt(1 - 1 / radiusRs);
}

/** RK4 for u'' = 1.5u² − u, u = 1/r. Mirrored by the portable TSL shader. */
export function stepSchwarzschildGeodesic(u: number, v: number, h = SCHWARZSCHILD_RAY_STEP) {
  const acceleration = (inverseRadius: number) => 1.5 * inverseRadius ** 2 - inverseRadius;
  const a = acceleration(u);
  const b = acceleration(u + (h * v) / 2);
  const c = acceleration(u + (h * (v + (h * a) / 2)) / 2);
  const d = acceleration(u + h * (v + (h * b) / 2));
  return {
    u: u + (h / 6) * (v + 2 * (v + (h * a) / 2) + 2 * (v + (h * b) / 2) + v + h * c),
    v: v + (h / 6) * (a + 2 * b + 2 * c + d),
  };
}

export function traceSchwarzschildRay(impactRs: number, observerRs = 100, boundaryRs = 1) {
  if (impactRs === 0) return { outcome: "intercepted" as const, phi: 0 };
  const angle = Math.asin((impactRs * Math.sqrt(1 - 1 / observerRs)) / observerRs);
  let u = 1 / observerRs;
  let v = Math.cos(angle) / impactRs;
  let phi = 0;
  for (let step = 0; step < SCHWARZSCHILD_RAY_STEPS; step++) {
    const h =
      v < 0
        ? SCHWARZSCHILD_RAY_STEP
        : Math.min(
            SCHWARZSCHILD_RAY_STEP,
            Math.max(0.00001, (u * 0.08) / Math.max(Math.abs(v), 0.00001)),
          );
    const next = stepSchwarzschildGeodesic(u, v, h);
    phi += h;
    if (next.u >= 1 / boundaryRs)
      return {
        outcome: "intercepted" as const,
        phi: phi - (h * (next.u - 1 / boundaryRs)) / (next.u - u),
      };
    if (next.u <= 0) {
      // Interpolate the final step to the asymptote instead of quantising deflection.
      return {
        outcome: "escaped" as const,
        phi: phi - h * (next.u / (next.u - u)),
      };
    }
    ({ u, v } = next);
  }
  return { outcome: "unresolved" as const, phi };
}
