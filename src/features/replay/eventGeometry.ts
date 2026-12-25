/** Excess path to an observer at infinity on +Z, in local model units. */
export function echoDelay(x: number, y: number, z: number) {
  return Math.hypot(x, y, z) - z;
}

/** Fourth-root inspiral with a finite contact radius. Phase integrates r^(-3/2). */
export function inspiralFrame(seconds: number) {
  const u = Math.max(0, 1 - seconds / 10);
  const a = 0.43 ** 4,
    b = 2.1 ** 4 - a;
  const radius = (a + b * u) ** 0.25;
  const phase = (44 * ((a + b) ** 0.625 - (a + b * u) ** 0.625)) / b;
  return { radius, phase };
}

/** Linearized shadow axis (Earth radii) around 18:00 TDT, 8 April 2024.
 * Fred Espenak, NASA GSFC. See the event source for the Besselian elements.
 * The centre-line sky demonstration stretches a few minutes around greatest eclipse. */
export function eclipseFrame(seconds: number) {
  const offset = seconds - 14;
  const hours =
    0.308 +
    offset * 0.012 +
    Math.sign(offset) * Math.max(0, Math.abs(offset) - 4) ** 2 * (offset < 0 ? 0.016 : 0.044);
  return {
    x: -0.31816 + 0.51171 * hours,
    y: 0.21975 + 0.27096 * hours,
    declination: ((7.586 + 0.01484 * hours) * Math.PI) / 180,
    hourAngle: ((89.591 + 15.004 * hours - 70.6 / 240) * Math.PI) / 180,
    separation: offset * (0.033 + 0.008 * offset ** 2),
  };
}
