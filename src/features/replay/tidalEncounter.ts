import { AU_KM } from "../solar/solarUnits";
import accretion from "./tidalAccretion.json";

// Display seconds -> seconds relative to the model periapsis. Interpolate in
// asinh(time) so that hours near the turn get as much attention as later months.
const DAY = 86400;
const keys = [
  [0, -7 * 3600],
  [12, -1800],
  [23, -120],
  [30, 0],
  [37, 120],
  [42, 900],
  [50, 3 * 3600],
  [60, DAY],
  [68, 10 * DAY],
  [74, 26 * DAY],
  [78, 30 * DAY],
  [81, 32 * DAY],
  [86, 60 * DAY],
  [94, 90 * DAY],
  [108, 180 * DAY],
  [114, 257 * DAY],
  [120, 365 * DAY],
  [136, 365 * DAY],
];
// Shape-preserving Hermite interpolation in transformed coordinates.
// Shared slopes avoid a sudden change in speed at a clock or camera key.
function curve(points: number[][], encode: (v: number) => number, decode: (v: number) => number) {
  const values = points.map(([, y]) => encode(y));
  const slopes = points.slice(1).map(([x], i) => (values[i + 1] - values[i]) / (x - points[i][0]));
  const tangents = values.map((_, i) => {
    if (!i) return slopes[0];
    if (i === slopes.length) return slopes[i - 1];
    const a = slopes[i - 1],
      b = slopes[i];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (time: number) => {
    const end = points.findIndex(([x]) => x >= time);
    if (end < 0) return points[points.length - 1][1];
    if (end === 0 || time === points[end][0]) return points[end][1];
    const i = end - 1,
      h = points[end][0] - points[i][0];
    const f = (time - points[i][0]) / h;
    return decode(
      values[i] +
        (values[end] - values[i]) * f * f * (3 - 2 * f) +
        h * f * (1 - f) * ((1 - f) * tangents[i] - f * tangents[end]),
    );
  };
}

export const encounterTime = curve(
  keys,
  (v) => Math.asinh(v / 300),
  (v) => 300 * Math.sinh(v),
);
export const BRIDGE_START = 68;
export const BRIDGE_END = 78;

// Only the wall-clock pace differs. Seeks and comparison switches retain the
// same physical epoch. The wide pass takes hours to turn instead of minutes.
const pace = [
  [
    [0, 3.5],
    [12, 3],
    [24, 5],
    [37, 5],
    [44, 2.8],
    [60, 3.8],
    [68, 2.5],
    [78, 2.3],
    [94, 4],
    [114, 3.5],
    [120, 3],
    [136, 4],
  ],
  [
    [0, 3.5],
    [15, 3],
    [22, 2.1],
    [30, 2.4],
    [40, 2.1],
    [52, 4],
    [60, 3.5],
    [68, 2],
    [78, 2.2],
    [94, 3.6],
    [114, 3],
    [120, 2.6],
    [136, 3.5],
  ],
  [
    [0, 2.6],
    [7, 2],
    [12, 3.5],
    [18, 12],
    [25, 30],
    [36, 30],
    [42, 4],
    [46, 2],
    [52, 2.5],
    [60, 8],
    [74, 14],
    [120, 12],
    [128, 5],
    [136, 7],
  ],
].map((points) => curve(points, Math.log, Math.exp));

export function encounterPace(seconds: number, variant: number) {
  return pace[variant](seconds);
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
      : seconds < BRIDGE_START
        ? "Orbit model"
        : seconds < BRIDGE_END
          ? "Model → SPH"
          : "Price et al. · SPH";
  return clock + " · " + source + (seconds >= 120 ? " · Frozen" : "");
}

// Only the sink total is known. Particle indices do not persist across dumps.
export function accretedCount(time: number, variant: number) {
  const run = accretion[variant];
  if (!run || time > 30 * DAY + 1) return undefined;
  let left = 0,
    right = run.changes.length;
  while (left < right) {
    const i = (left + right) >> 1;
    if (run.changes[i][0] <= time) left = i + 1;
    else right = i;
  }
  return left ? run.changes[left - 1][1] : 0;
}

export function encounterKey(seconds: number, variant: number) {
  const count = accretedCount(encounterTime(seconds), variant);
  return count === undefined
    ? []
    : [{ color: "#98aebd", label: count.toLocaleString("en-US") + " / 4.19M crossed 5 Rg" }];
}

// Each overview shot uses one physical scale. Its ruler measures a distance
// in the focal plane, in AU for the model mass of one million Suns.
const RG_SECONDS = 4.92553565;
const RG_PER_AU = AU_KM / (RG_SECONDS * 299_792.458);
const shots = [
  { range: 38, au: 0.1 },
  { range: 185, au: 0.5 },
  { range: 980, au: 2 },
  { range: 5400, au: 10 },
  { range: 36000, au: 100 },
  { range: 260000, au: 500 },
];
export const fixedEncounterViews = shots.map(({ au }, index) => ({
  view: 5 + index,
  label: au + " AU",
}));
// Camera distance in gravitational radii. The central turn and the
// handoff each have a fixed frame. Never resize from the current gas bounds.
const overview = [115, 21, 670].map((turn, index) => {
  const deep = index === 1;
  const pass =
    index === 2
      ? [
          [0, turn],
          [51, turn],
          [55, 1210],
          [60, 2560],
          [66, 8080],
          [70, 14500],
          [74, 20900],
          [81, 20900],
          [86, 33000],
          [94, 42100],
          [108, 65900],
          [113, 81100],
          [120, 97500],
        ]
      : [
          [0, 925],
          [7, 425],
          [12, deep ? 175 : 210],
          [18, deep ? 66 : 135],
          [23, turn],
          [37, turn],
          [40, deep ? 61 : 134],
          [42, deep ? 115 : 151],
          [45, deep ? 240 : 221],
          [50, 695],
          [55, 1490],
          [60, 3360],
          [66, 11300],
          [68, 15800],
          [70, 21300],
          [72, 26600],
          [74, 28900],
          [81, 28900],
          [86, 44400],
          [94, deep ? 60600 : 59100],
          [100, deep ? 76700 : 73400],
          [108, deep ? 110000 : 100000],
          [114, deep ? 147000 : 132000],
          [120, deep ? 212000 : 186000],
        ];
  // Pull back from the frozen year-end field to one common comparison frame.
  return curve(
    [...pass, [121, pass[pass.length - 1][1]], [135, 470000], [136, 470000]],
    Math.log,
    Math.exp,
  );
});

export function encounterShot(t: number, variant: number, view: number) {
  const fixed = shots[view - 5];
  const range = fixed?.range ?? overview[variant](t);
  const au = fixed?.au ?? (range * 0.265) / RG_PER_AU;
  return {
    range,
    ruler: { label: fixed ? au + " AU" : formatAU(au), worldLength: (7 * au * RG_PER_AU) / range },
  };
}

function formatAU(au: number) {
  return Number(au.toPrecision(3)).toLocaleString("en-US", { maximumFractionDigits: 5 }) + " AU";
}

export function encounterDistance(radius: number, gas: boolean) {
  return (gas ? "Half the gas within " : "Star distance · ") + formatAU(radius / RG_PER_AU);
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
const RT = 47.13;
export const STAR_RADIUS = RT / 100;
const shallowSpread = 0.5 * ((2 * Math.PI * RG_SECONDS) / (26 * DAY)) ** (2 / 3);
export function orbitTrack(beta: number, offset = 0, spread = shallowSpread, across = 0) {
  const turning = RT / beta;
  // Initial angular momentum of a Newtonian parabolic pass.
  const peri = (turning * (1 + Math.sqrt(1 - 8 / turning))) / 2;
  const energy = 1 + offset * spread;
  // Small variations across the stellar cross-section change the deflection
  // angle. Solve for the outer turning point in the effective potential.
  const l2 =
    2 *
    turning *
    (1 + ((offset + across * Math.sqrt(Math.max(0, beta - 1))) * STAR_RADIUS) / RT) ** 2;
  let r0 = peri;
  for (let i = 0; i < 6; i++) {
    const potential = (1 - 2 / r0) * (1 + l2 / (r0 * r0));
    const slope = (2 / (r0 * r0)) * (1 - l2 / r0 + (3 * l2) / (r0 * r0));
    r0 -= (potential - energy * energy) / slope;
  }
  const acceleration = (r: number) => (-1 + (l2 / r) * (1 - 3 / r)) / (r * r);
  let r = r0,
    v = 0,
    phi = 0,
    time = 0;
  const samples = [0, r, 0];
  // Continue the reference orbit off screen at the widest ruler.
  while (time <= (offset === 0 ? 365 * 300 : 31) * DAY) {
    const step = 0.006 * r ** 1.5;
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

// Fit the high-energy flank to the first post-encounter dump. A percentile
// avoids letting a few shocked ejecta set the energy of the whole stream.
// The mirrored bound side is a model assumption, independent of sink counts.
export function deepSpread(initial: EncounterFrame, month: EncounterFrame) {
  const ranks: number[] = [],
    radii: number[] = [];
  for (let i = 0; i < initial.samples.length; i += 7) {
    ranks.push(initial.samples[i + 2] / STAR_RADIUS);
    const s = month.samples;
    if (s[i + 6] > 0) radii.push(Math.hypot(s[i], s[i + 1], s[i + 2]));
  }
  const upper = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(0.99 * a.length)];
  const offset = upper(ranks),
    radius = upper(radii);
  const elapsed = month.day * DAY - accretion[1].periSeconds;
  let low = 0,
    high = 0.001;
  for (let i = 0; i < 16; i++) {
    const mid = (low + high) / 2;
    if (orbitTrack(5, offset, mid)(elapsed).r < radius) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

export function initialEpoch(variant: number) {
  return -(accretion[variant]?.periSeconds ?? 7 * 3600);
}

// Snapshots are independent samplings. Match their radial mass distributions,
// without pairing individual parcels or propagating velocities for months.
export function radialField(frame: EncounterFrame) {
  const s = frame.samples;
  const radii = new Float64Array(s.length / 7);
  const indices: number[] = [];
  for (let i = 0; i < radii.length; i++) {
    const k = 7 * i;
    if (s[k + 6] === 0) continue;
    radii[i] = Math.hypot(s[k], s[k + 1], s[k + 2]);
    indices.push(i);
  }
  indices.sort((a, b) => radii[a] - radii[b]);
  const ordered = Float64Array.from(indices, (i) => radii[i]);
  return { samples: s, indices, ordered };
}
export type RadialField = ReturnType<typeof radialField>;

function quantile(values: Float64Array, fraction: number) {
  const index = fraction * (values.length - 1);
  const lo = Math.floor(index);
  return values[lo] + (index - lo) * (values[Math.min(lo + 1, values.length - 1)] - values[lo]);
}

// Derivatives in gravitational radii/day at a fixed enclosed mass fraction.
// Use the harmonic mean of agreeing slopes and stop at local extrema.
export function snapshotFields(run: EncounterFrame[]) {
  const fields = run.map(radialField);
  return fields.map((field, i) => {
    const { ordered } = field;
    const slopes = new Float64Array(ordered.length);
    // Dump zero is the centred stellar seed, outside the radial series.
    if (i > 0) {
      for (let j = 0; j < ordered.length; j++) {
        const q = j / (ordered.length - 1);
        const slope = (k: number) =>
          (quantile(fields[k].ordered, q) - ordered[j]) / (run[k].day - run[i].day);
        const a = slope(i === 1 ? i + 1 : i - 1);
        const b = slope(i === fields.length - 1 ? i - 1 : i + 1);
        slopes[j] = a * b <= 0 ? 0 : (2 * a * b) / (a + b);
      }
    }
    return { ...field, slopes };
  });
}

type Profile = RadialField & { slopes?: Float64Array };

// Transport both layers to a shared radius without pairing gas particles.
// A signed interval lets either endpoint be the source of the angular field.
export function placeField(
  field: Profile,
  other: Profile,
  fraction: number,
  scale: number,
  out: Float32Array,
  otherScale = scale,
  interval = 0,
) {
  const { samples, indices, ordered } = field;
  const cubic = interval && field.slopes && other.slopes;
  const f = fraction;
  const blend = cubic ? f * f * (3 - 2 * f) : f;
  let enclosed = 0;
  let median = 0;
  for (let rank = 0; rank < indices.length; rank++) {
    const i = indices[rank],
      k = i * 7;
    const q = rank / Math.max(1, ordered.length - 1);
    const d = ordered[rank];
    const target = quantile(other.ordered, q);
    const correction = cubic
      ? interval * f * (1 - f) * ((1 - f) * field.slopes![rank] - f * quantile(cubic, q))
      : 0;
    const radius = (d * (1 - blend) + correction) * scale + target * blend * otherScale;
    const factor = d > 0 ? radius / d : 0;
    out[3 * i] = samples[k] * factor;
    out[3 * i + 1] = samples[k + 2] * factor;
    out[3 * i + 2] = -samples[k + 1] * factor;
    if (radius <= 100 * RG_PER_AU * scale) enclosed++;
    if (rank === Math.floor(indices.length / 2)) median = radius / scale;
  }
  return { median, enclosed: enclosed / indices.length };
}

export function distanceMeter(radius: number) {
  const ratio = radius / RT;
  // The deep pass starts just outside ten tidal radii.
  const extent = 11;
  if (ratio > extent) return;
  return {
    label: ratio.toFixed(2) + " × tidal radius",
    fraction: ratio / extent,
    marker: 1 / extent,
  };
}

// Two fields can agree in radius but have
// slightly different deflection angles. Register the dense stream in
// equal-mass shells, leaving diffuse ejecta and measured endpoints alone.
export function alignStream(
  a: RadialField,
  left: Float32Array,
  b: RadialField,
  right: Float32Array,
  fraction: number,
) {
  if (fraction <= 0 || fraction >= 1) return;
  const bins = Math.min(48, a.indices.length, b.indices.length);
  if (!bins) return;
  function directions(field: RadialField, xyz: Float32Array) {
    const sums = new Float64Array(2 * bins);
    for (let i = 0; i < field.indices.length; i++) {
      const k = 3 * field.indices[i],
        x = xyz[k],
        z = xyz[k + 2];
      const bin = 2 * Math.floor((i * bins) / field.indices.length);
      const r = Math.sqrt(x * x + z * z + xyz[k + 1] ** 2);
      if (r === 0) continue;
      sums[bin] += x / r;
      sums[bin + 1] += z / r;
    }
    return sums;
  }
  const u = directions(a, left),
    v = directions(b, right);
  const shifts = Float64Array.from({ length: bins }, (_, i) => {
    const j = i * 2;
    const dot = u[j] * v[j] + u[j + 1] * v[j + 1];
    const cross = u[j] * v[j + 1] - u[j + 1] * v[j];
    const coherence = (dot * bins * bins) / (a.indices.length * b.indices.length);
    const weight = Math.max(0, Math.min(1, (coherence - 0.6) / 0.3));
    return weight * Math.atan2(cross, dot);
  });
  function rotate(field: RadialField, xyz: Float32Array, weight: number) {
    for (let i = 0; i < field.indices.length; i++) {
      const q = Math.max(0, ((i + 0.5) * bins) / field.indices.length - 0.5),
        lo = Math.floor(q);
      const angle =
        weight * (shifts[lo] + (q - lo) * (shifts[Math.min(lo + 1, bins - 1)] - shifts[lo]));
      const k = 3 * field.indices[i],
        x = xyz[k],
        z = xyz[k + 2];
      const c = Math.cos(angle),
        s = Math.sin(angle);
      xyz[k] = x * c - z * s;
      xyz[k + 2] = x * s + z * c;
    }
  }
  rotate(a, left, fraction);
  rotate(b, right, fraction - 1);
}
