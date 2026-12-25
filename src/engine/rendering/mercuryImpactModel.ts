import { MathUtils, Vector3 } from "three";

export const MERCURY_IMPACT_REFERENCE = {
  video: "https://vimeo.com/77504026",
  paper: "https://doi.org/10.1038/ngeo2189",
  targetMassEarth: 0.85,
  impactorMassEarth: 0.25,
  impactSpeedEscape: 3.25,
  angleDegrees: 34,
} as const;

export const MERCURY_IMPACT_PHASES = [
  { label: "Approach", progress: 0 },
  { label: "First contact", progress: 0.31 },
  { label: "Mantle stripped", progress: 0.65 },
  { label: "Separation", progress: 1 },
] as const;

const CONTACT = MERCURY_IMPACT_PHASES[1].progress;
const SOURCE_ORIGIN_X = 640;
const SOURCE_ORIGIN_Y = 359;
const PIXELS_PER_UNIT = 11;

type BodyTrace = readonly [x: number, y: number, radiusX: number, radiusY: number, tilt: number];
type StreamTrace = readonly [x: number, y: number, halfWidth: number];
type WakeTrace = readonly [StreamTrace, StreamTrace, StreamTrace, StreamTrace];

interface ReferenceFrame {
  progress: number;
  venus: BodyTrace;
  mercury: BodyTrace;
  targetWake?: WakeTrace;
  silicates?: WakeTrace;
  iron?: WakeTrace;
}

// Traced on the authors' 1280 × 720 movie projection. Trace positions and widths
// are in source pixels. The three flows mark the upper wake, broad lower
// silicate sheet and narrow iron stream. Out-of-plane thickness is authored.
const frames: readonly ReferenceFrame[] = [
  { progress: 0, venus: [622.5, 369, 11, 11, 0], mercury: [699, 329.5, 7.7, 7.7, 0] },
  { progress: 0.17, venus: [631, 363, 11, 11, 0], mercury: [669, 350, 7.6, 7.6, 0] },
  { progress: 0.25, venus: [634, 361, 11, 11, 0], mercury: [662, 355, 7.6, 7.6, 0] },
  { progress: 0.29, venus: [635, 360, 11, 11, 0], mercury: [657, 358, 7.6, 7.6, 0] },
  { progress: CONTACT, venus: [636, 359.5, 11, 11, 0], mercury: [654.6, 359.5, 7.6, 7.6, 0] },
  { progress: 0.35, venus: [637, 359, 11, 11, 0], mercury: [650, 363, 7.4, 8.0, -25] },
  {
    progress: 0.41,
    venus: [640, 356, 11, 10.5, 22],
    mercury: [641, 368, 5.2, 8, 24],
    targetWake: [
      [641, 362, 4],
      [644, 366, 3.5],
      [640, 371, 2.5],
      [637, 375, 0],
    ],
    silicates: [
      [646, 357, 0],
      [646, 366, 3.5],
      [641, 372, 5],
      [634, 377, 0],
    ],
    iron: [
      [646, 362, 0],
      [644, 367, 1.6],
      [641, 371, 1.5],
      [638, 374, 0],
    ],
  },
  {
    progress: 0.48,
    venus: [646, 352, 13.5, 11.5, 20],
    mercury: [628, 381, 1.5, 2.6, 28],
    targetWake: [
      [647, 356, 8],
      [638, 367, 5.3],
      [626, 380, 4],
      [611, 392, 0],
    ],
    silicates: [
      [652, 352, 0],
      [641, 371, 5.5],
      [625, 388, 8],
      [611, 386, 0],
    ],
    iron: [
      [641, 365, 0],
      [634, 373, 1.8],
      [627, 383, 1.8],
      [619, 388, 0],
    ],
  },
  {
    progress: 0.56,
    venus: [651.5, 346.5, 14.8, 11.5, 25],
    mercury: [594, 415, 0.8, 1.1, 25],
    targetWake: [
      [650, 350, 8],
      [631, 371, 6],
      [602, 391, 8],
      [576, 406, 0],
    ],
    silicates: [
      [662, 345, 0],
      [632, 383, 9.5],
      [596, 421, 12],
      [572, 405, 0],
    ],
    iron: [
      [620, 374, 0],
      [611, 390, 1.55],
      [599, 409, 1.8],
      [587, 418, 0],
    ],
  },
  {
    progress: 0.65,
    venus: [657, 341, 14, 11.5, 22],
    mercury: [574, 435, 0.3, 0.6, 30],
    targetWake: [
      [654, 345, 6.5],
      [628, 372, 6],
      [587, 405, 11],
      [550, 427, 0],
    ],
    silicates: [
      [670, 341, 0],
      [627, 396, 12],
      [570, 447, 13],
      [541, 421, 0],
    ],
    iron: [
      [608, 384, 0],
      [598, 404, 1.55],
      [583, 424, 2.15],
      [566, 436, 0],
    ],
  },
  {
    progress: 0.74,
    venus: [663, 334.5, 13, 11, -32],
    mercury: [552, 456, 0.2, 0.4, 30],
    targetWake: [
      [659, 339, 5.5],
      [624, 369, 6.5],
      [575, 403, 13],
      [523, 436, 0],
    ],
    silicates: [
      [679, 338, 0],
      [624, 398, 14.5],
      [550, 475, 15],
      [509, 441, 0],
    ],
    iron: [
      [593, 394, 0],
      [581, 419, 1.7],
      [563, 445, 1.85],
      [545, 458, 0],
    ],
  },
  {
    progress: 0.82,
    venus: [673, 325, 12, 14, 38],
    mercury: [516, 485, 0.2, 0.3, 33],
    targetWake: [
      [668, 332, 5],
      [631, 363, 6],
      [600, 390, 12],
      [547, 429, 0],
    ],
    silicates: [
      [687, 327, 0],
      [610, 415, 17],
      [514, 514, 15.5],
      [475, 485, 0],
    ],
    iron: [
      [568, 418, 0],
      [553, 448, 1.35],
      [534, 472, 1.8],
      [507, 489, 0],
    ],
  },
  {
    progress: 0.9,
    venus: [682, 318, 12, 14.5, 10],
    mercury: [485, 518, 0.2, 0.3, 31],
    targetWake: [
      [675, 322, 4.7],
      [634, 352, 6.5],
      [599, 388, 13],
      [565, 420, 0],
    ],
    silicates: [
      [696, 320, 0],
      [602, 431, 19],
      [474, 554, 15],
      [439, 526, 0],
    ],
    iron: [
      [548, 433, 0],
      [526, 466, 1.4],
      [507, 490, 1.6],
      [481, 518, 0],
    ],
  },
  {
    progress: 1,
    venus: [694.5, 302.5, 13.5, 10.5, -24],
    mercury: [435, 558, 0.2, 0.3, 30],
    targetWake: [
      [686, 306, 4.8],
      [652, 327, 6.5],
      [621, 353, 10],
      [574, 401, 0],
    ],
    silicates: [
      [708, 306, 0],
      [557, 478, 19],
      [448, 583, 19],
      [419, 579, 0],
    ],
    iron: [
      [496, 484, 0],
      [478, 509, 1.2],
      [450, 541, 1.55],
      [434, 561, 0],
    ],
  },
];

const wakeKeys = ["targetWake", "silicates", "iron"] as const;

function createBody() {
  return { center: new Vector3(), radii: new Vector3(1, 1, 1), tilt: 0 };
}

export function createMercuryImpactFrame() {
  return {
    venus: createBody(),
    mercury: createBody(),
    wakes: wakeKeys.map(() => Array.from({ length: 4 }, () => new Vector3())),
    focus: new Vector3(),
    halfExtent: new Vector3(),
    stripping: 0,
    shock: 0,
    wakeEnergy: 0,
  };
}

export type MercuryImpactFrame = ReturnType<typeof createMercuryImpactFrame>;

function readBody(a: BodyTrace, b: BodyTrace, mix: number, body: ReturnType<typeof createBody>) {
  const x = MathUtils.lerp(a[0], b[0], mix);
  const y = MathUtils.lerp(a[1], b[1], mix);
  const radiusX = MathUtils.lerp(a[2], b[2], mix);
  const radiusY = MathUtils.lerp(a[3], b[3], mix);
  body.center.set(
    (x - SOURCE_ORIGIN_X) / PIXELS_PER_UNIT,
    (SOURCE_ORIGIN_Y - y) / PIXELS_PER_UNIT,
    0,
  );
  body.radii.set(radiusX, radiusY, Math.sqrt(radiusX * radiusY)).divideScalar(PIXELS_PER_UNIT);
  body.tilt = -MathUtils.degToRad(MathUtils.lerp(a[4], b[4], mix));
}

export function sampleMercuryImpact(progress: number, frame: MercuryImpactFrame) {
  const phase = MathUtils.clamp(progress, 0, 1);
  const next = frames.findIndex((key) => key.progress >= phase && key.progress > 0);
  const a = frames[next - 1];
  const b = frames[next];
  const mix = (phase - a.progress) / (b.progress - a.progress);
  readBody(a.venus, b.venus, mix, frame.venus);
  readBody(a.mercury, b.mercury, mix, frame.mercury);
  frame.stripping = MathUtils.smoothstep(phase, 0.35, 0.53);
  frame.shock =
    MathUtils.smoothstep(phase, CONTACT - 0.018, 0.37) *
    (1 - 0.86 * MathUtils.smoothstep(phase, 0.41, 0.76));
  frame.wakeEnergy =
    MathUtils.smoothstep(phase, 0.35, 0.47) * (1 - 0.76 * MathUtils.smoothstep(phase, 0.64, 1));

  let minX = Math.min(frame.venus.center.x - 1, frame.mercury.center.x - 0.75);
  let minY = Math.min(frame.venus.center.y - 1, frame.mercury.center.y - 0.75);
  let maxX = Math.max(frame.venus.center.x + 1, frame.mercury.center.x + 0.75);
  let maxY = Math.max(frame.venus.center.y + 1, frame.mercury.center.y + 0.75);

  wakeKeys.forEach((key, index) => {
    frame.wakes[index].forEach((knot, i) => {
      const first = a[key]?.[i] ?? [a.mercury[0], a.mercury[1], 0];
      const second = b[key]?.[i] ?? [b.mercury[0], b.mercury[1], 0];
      knot.set(
        (MathUtils.lerp(first[0], second[0], mix) - SOURCE_ORIGIN_X) / PIXELS_PER_UNIT,
        (SOURCE_ORIGIN_Y - MathUtils.lerp(first[1], second[1], mix)) / PIXELS_PER_UNIT,
        MathUtils.lerp(first[2], second[2], mix) / PIXELS_PER_UNIT,
      );
      if (frame.wakeEnergy > 0) {
        minX = Math.min(minX, knot.x - knot.z);
        minY = Math.min(minY, knot.y - knot.z);
        maxX = Math.max(maxX, knot.x + knot.z);
        maxY = Math.max(maxY, knot.y + knot.z);
      }
    });
  });
  frame.focus.set((minX + maxX) / 2, (minY + maxY) / 2, 0);
  frame.halfExtent.set((maxX - minX) / 2, (maxY - minY) / 2, 0);
  return frame;
}
