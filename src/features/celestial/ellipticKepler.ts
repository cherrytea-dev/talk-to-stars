const TAU = 2 * Math.PI;

/** Elliptic Kepler equation, bracketed for every 0 <= e < 1, including near-parabolic orbits. */
export function solveEllipticKepler(meanAnomaly: number, eccentricity: number) {
  if (
    !Number.isFinite(meanAnomaly) ||
    !Number.isFinite(eccentricity) ||
    eccentricity < 0 ||
    eccentricity >= 1
  ) {
    throw new RangeError("Elliptic Kepler motion requires a finite anomaly and 0 <= e < 1");
  }
  const mean = ((((meanAnomaly + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  if (mean === 0 || eccentricity === 0) return mean;
  let lower = -Math.PI;
  let upper = Math.PI;
  let anomaly = eccentricity < 0.8 ? mean : Math.sign(mean) * Math.PI;
  for (let iteration = 0; iteration < 100; iteration += 1) {
    const residual = anomaly - eccentricity * Math.sin(anomaly) - mean;
    if (Math.abs(residual) < 2e-15) return anomaly;
    if (residual > 0) upper = anomaly;
    else lower = anomaly;
    const next = anomaly - residual / (1 - eccentricity * Math.cos(anomaly));
    anomaly = next > lower && next < upper ? next : (lower + upper) / 2;
  }
  throw new Error("Elliptic Kepler solver failed to converge");
}
