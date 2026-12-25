// Display seconds -> seconds relative to the model periapsis. Interpolate in
// asinh(time) so that hours near the turn get as much attention as later months.
const DAY = 86400;
const keys = [
  [0, -7 * 3600],
  [12, -1800],
  [22, -300],
  [30, 0],
  [39, 900],
  [50, 3 * 3600],
  [60, DAY],
  [74, 26 * DAY],
  [78, 30 * DAY],
  [86, 60 * DAY],
  [94, 90 * DAY],
  [108, 180 * DAY],
  [120, 365 * DAY],
];
export function encounterTime(seconds: number) {
  const end = keys.findIndex((k) => k[0] >= seconds);
  if (end < 0) return keys[keys.length - 1][1];
  if (!end) return keys[0][1];
  const [a, x] = keys[end - 1],
    [b, y] = keys[end];
  const f = (seconds - a) / (b - a);
  return 300 * Math.sinh((1 - f) * Math.asinh(x / 300) + f * Math.asinh(y / 300));
}
export function encounterLabel(seconds: number, variant: number) {
  const t = encounterTime(seconds);
  const a = Math.abs(t);
  const clock =
    (t < 0 ? "−" : "+") +
    (a < 60
      ? a.toFixed(0) + " s"
      : a < 3600
        ? (a / 60).toFixed(1) + " min"
        : a < DAY
          ? (a / 3600).toFixed(1) + " h"
          : (a / DAY).toFixed(1) + " d");
  const source =
    variant === 2
      ? "Flyby model"
      : seconds < 74
        ? "Orbit model"
        : seconds < 78
          ? "Model → SPH"
          : "Price et al. · SPH";
  return clock + " · " + source;
}

export type EncounterFrame = { day: number; origin: number[]; samples: Float32Array };
export function readEncounter(buffer: ArrayBuffer): EncounterFrame[] {
  const data = new DataView(buffer);
  const count = data.getUint32(4, true),
    frames = data.getUint32(8, true);
  if (
    data.getUint32(0) !== 0x54444531 ||
    frames !== 10 ||
    count !== 24576 ||
    data.byteLength !== 12 + frames * (16 + count * 10)
  )
    throw new Error("Invalid tidal encounter data");
  let offset = 12;
  return Array.from({ length: frames }, () => {
    const day = data.getFloat32(offset, true);
    const origin = [4, 8, 12].map((i) => data.getFloat32(offset + i, true));
    offset += 16;
    const samples = new Float32Array(count * 7);
    for (let i = 0; i < samples.length; i += 7, offset += 10) {
      for (let j = 0; j < 3; j++) {
        samples[i + j] = Math.sinh(data.getInt16(offset + 2 * j, true) / 2000);
        samples[i + 3 + j] = Math.sinh(data.getInt8(offset + 6 + j) / 25) / 100;
      }
      samples[i + 6] = data.getUint8(offset + 9) / 255;
    }
    return { day, origin, samples };
  });
}

// Schwarzschild timelike orbits in GM/c², GM/c³, integrated in proper time.
// r'' = -1/r² + L²/r³ - 3L²/r⁴. Use a time-symmetric radial step,
// midpoint quadrature for azimuth and coordinate time. The stellar centre
// has E=1. Debris energies approximate a frozen-in spread at the tidal radius.
const RG_SECONDS = 4.92553565;
const RT = 47.13;
export const STAR_RADIUS = RT / 100;
export function orbitTrack(beta: number, offset = 0) {
  const turning = RT / beta;
  // Initial angular momentum of a Newtonian parabolic pass.
  const peri = (turning * (1 + Math.sqrt(1 - 8 / turning))) / 2;
  const r0 = peri + offset * STAR_RADIUS;
  // Normalize the impulse so that the most bound material returns in
  // roughly 26 days in the shallow model (Price et al., section 3).
  const energy = 1 + offset * 0.5 * ((2 * Math.PI * RG_SECONDS) / (26 * DAY)) ** (2 / 3);
  const l2 = r0 * r0 * ((energy * energy) / (1 - 2 / r0) - 1);
  const acceleration = (r: number) => (-1 + (l2 / r) * (1 - 3 / r)) / (r * r);
  let r = r0,
    v = 0,
    phi = 0,
    time = 0;
  const samples = [0, r, 0];
  while (time <= (offset === 0 ? 366 : 31) * DAY) {
    const step = 0.012 * r ** 1.5;
    v += (acceleration(r) * step) / 2;
    const middle = r + (v * step) / 2;
    phi += (Math.sqrt(l2) * step) / (middle * middle);
    time += (step * energy * RG_SECONDS) / (1 - 2 / middle);
    r += v * step;
    v += (acceleration(r) * step) / 2;
    samples.push(time, r, phi);
  }
  return (seconds: number) => {
    const t = Math.abs(seconds);
    let lo = 0,
      hi = samples.length / 3 - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (samples[3 * mid] < t) lo = mid;
      else hi = mid;
    }
    const a = 3 * lo,
      b = 3 * hi;
    const f = Math.min(1, (t - samples[a]) / (samples[b] - samples[a]));
    return {
      r: samples[a + 1] * (1 - f) + samples[b + 1] * f,
      phi: Math.sign(seconds) * (samples[a + 2] * (1 - f) + samples[b + 2] * f),
    };
  };
}
