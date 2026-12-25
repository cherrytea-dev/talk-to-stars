import { MODEL_START_ISO, MODEL_END_ISO } from "../features/solar/jplApproximate";
import { getCurrentSystemExomoons } from "../features/celestial/currentCelestialSystemSelectors";
import { GALACTIC_CENTRE_CATALOG } from "../features/galactic-centre/galacticCentreCatalog";
import { CRAB_START_MS, CRAB_END_MS } from "../features/cosmos/crabNebulaEvolution";
import { CRAB_NEBULA, CRAB_SITELLE } from "../features/cosmos/crabNebula";
import { STORM_58 } from "../features/stellar/exomoonCatalog";
import { findEventReplay } from "../features/replay/eventReplay";

const atlasScenes = [
  {
    id: CRAB_NEBULA.id,
    views: ["Gas", "Pulsar"],
    startTimeMs: CRAB_START_MS,
    endTimeMs: CRAB_END_MS,
    sourceUrl: [
      CRAB_SITELLE.paperUrl,
      CRAB_NEBULA.sourceUrl,
      "https://www.atnf.csiro.au/research/pulsar/psrcat/",
    ].join("\n"),
    note: [
      CRAB_SITELLE.source,
      CRAB_NEBULA.credit,
      "Kinematic 3D reconstruction with projected Hubble colours. Illustrative flash, expansion history and slowed radio beams. Pulsar distance and depth are uncertain. ATNF Pulsar Catalogue, Manchester et al. (2005).",
    ].join("\n"),
  },
  {
    id: "sagittarius-a-star",
    views: ["Orbit"],
    startTimeMs: Date.parse(MODEL_START_ISO),
    endTimeMs: Date.parse(MODEL_END_ISO),
    sourceUrl: GALACTIC_CENTRE_CATALOG.sources
      .map((s) => s.label + " https://doi.org/" + s.doi)
      .join("\n"),
    note: "Catalogue S-star orbits. Accelerated Keplerian motion, compressed brightness and illustrative Schwarzschild disc with plasma slowed 30,000 times relative to the orbits. The camera travels through the model.",
  },
  {
    id: STORM_58.id,
    views: ["Orbit"],
    startTimeMs: Date.parse(MODEL_START_ISO),
    endTimeMs: Date.parse(MODEL_END_ISO),
    sourceUrl: STORM_58.sourceUrl,
    note: "Three unconfirmed STORM 58 exomoon candidates. Illustrative phase, circular orbits, surface maps and scarlet cloud wisps on the host. Each light curve shows one candidate separately from a distant +X observer, assuming a uniform disc. It is not measured photometry. Screaming Brain Studios Planet Texture Pack 1 (CC0).",
  },
];

type Point = [number, number, number];
type Pose = { eye: Point; target: Point; fov: number; roll?: number };
type Shot = {
  duration: number;
  eventTime?: [number, number];
  epochs?: [string, string];
  travel?: "log" | "linear" | "spline";
  view?: string;
  alternate?: boolean | number;
  from?: Pose;
  to?: Pose;
  caption?: string;
  transit?: string;
  offset?: number;
};
type Movie = { scene: string; credit?: string; shots: Shot[] };

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
function point(p: Point) {
  return Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
}
function validPose(p: Pose) {
  return (
    p &&
    point(p.eye) &&
    point(p.target) &&
    p.eye.some((value, axis) => value !== p.target[axis]) &&
    Number.isFinite(p.roll ?? 0) &&
    Number.isFinite(p.fov) &&
    p.fov >= 10 &&
    p.fov <= 110
  );
}
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
function interpolate(a: Pose, b: Pose, u: number, log: boolean) {
  const vector = (start: Point, end: Point) =>
    start.map((value, i) => mix(value, end[i], u)) as Point;
  const eye = vector(a.eye, b.eye);
  const target = vector(a.target, b.target);
  const distance = (p: Pose) => Math.hypot(...p.eye.map((x, i) => x - p.target[i]));
  const length = Math.hypot(...eye.map((x, i) => x - target[i]));
  check(length > 0.000001, "Camera intersects its target");
  if (log) {
    const radius = Math.exp(mix(Math.log(distance(a)), Math.log(distance(b)), u));
    for (let i = 0; i < 3; i++) eye[i] = target[i] + ((eye[i] - target[i]) * radius) / length;
  }
  return { eye, target, fov: mix(a.fov, b.fov, u), roll: mix(a.roll ?? 0, b.roll ?? 0, u) };
}

// Connected shots share key velocities. Interpolate the look direction separately
// from log distance so a long push-in cannot concentrate a pan into its last frame.
function cameraKey(pose: Pose, time: number) {
  const offset = pose.eye.map((x, i) => x - pose.target[i]);
  const radius = Math.hypot(...offset);
  return [
    time,
    ...pose.target,
    ...offset.map((x) => x / radius),
    Math.log(radius),
    pose.fov,
    pose.roll ?? 0,
  ];
}

type Segment = { from: number[]; to: number[]; span: number };

function spline(
  segment: Segment,
  before: Segment | undefined,
  after: Segment | undefined,
  u: number,
) {
  const { from, to, span } = segment;
  // A harmonic mean gives a monotone cubic, including flat holds and reversals.
  const rate = (s: Segment, i: number) => (s.to[i] - s.from[i]) / s.span;
  function tangent(a: number, b: number) {
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  }
  const [timeMs, x, y, z, dx, dy, dz, logRadius, fov, roll] = from.map((value, i) => {
    const speed = rate(segment, i);
    const start = before ? tangent(rate(before, i), speed) : i === 0 ? speed : 0;
    const end = after ? tangent(speed, rate(after, i)) : i === 0 ? speed : 0;
    return (
      mix(value, to[i], u * u * (3 - 2 * u)) + span * u * (1 - u) * ((1 - u) * start - u * end)
    );
  });
  const length = Math.hypot(dx, dy, dz);
  check(length > 1e-6, "Ambiguous camera direction");
  const k = Math.exp(logRadius) / length;
  const pose: Required<Pose> = {
    eye: [x + dx * k, y + dy * k, z + dz * k],
    target: [x, y, z],
    fov,
    roll,
  };
  return { timeMs, pose };
}

// Integer edit boundaries. Event seconds are presentation offsets in the shared replay.
export function compileMovie(input: unknown, fps: number) {
  const movie = input as Movie;
  const local = findEventReplay(movie?.scene);
  const event = local ?? atlasScenes.find((item) => item.id === movie?.scene);
  check(event, "Unknown studio scene");
  check(Number.isInteger(fps) && fps > 0 && fps <= 120, "Invalid frame rate");
  check(Array.isArray(movie.shots) && movie.shots.length, "Empty movie");
  check(movie.credit === undefined || typeof movie.credit === "string", "Invalid credit");
  let frames = 0;
  const shots = movie.shots.map((shot, index) => {
    const error = "Invalid shot " + (index + 1);
    check(shot && typeof shot === "object", error);
    const count = Math.round(shot.duration * fps);
    check(
      Number.isFinite(shot.duration) &&
        Number.isSafeInteger(count) &&
        Math.abs(shot.duration * fps - count) < 1e-8 &&
        count > 0,
      error + " duration",
    );
    const range = local ? shot.eventTime : shot.epochs;
    check(
      Array.isArray(range) && range.length === 2 && !(shot.eventTime && shot.epochs),
      error + " time range",
    );
    const times = range.map((value) => {
      if (local) return typeof value === "number" ? value * 1000 : NaN;
      if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value)
      )
        return NaN;
      const ms = Date.parse(value);
      return Number.isFinite(ms) &&
        new Date(ms).toISOString() === value.replace(/(T\d{2}:\d{2}:\d{2})Z$/, "$1.000Z")
        ? ms
        : NaN;
    });
    check(
      times.every(
        (t) =>
          Number.isFinite(t) &&
          t >= ("startTimeMs" in event ? event.startTimeMs : 0) &&
          t <= event.endTimeMs,
      ),
      error + " time",
    );
    check(local || shot.from, error + " needs a camera");
    check(
      shot.travel === undefined ||
        shot.travel === "log" ||
        shot.travel === "linear" ||
        (shot.travel === "spline" && !local && shot.from && shot.to && count > 1),
      error + " travel",
    );
    const moon =
      shot.transit === undefined
        ? undefined
        : getCurrentSystemExomoons(event.id).find((m) => m.id === shot.transit);
    check(shot.transit === undefined || (moon && times[0] < times[1]), error + " transit");
    const view = event.views.indexOf(shot.view ?? event.views[0]);
    check(view >= 0, error + " view");
    if (event.id === CRAB_NEBULA.id && view === 1)
      check(
        times.every((t) => t === CRAB_END_MS),
        error + " requires the reference remnant for a pulsar close-up",
      );
    check(
      shot.alternate === undefined ||
        (typeof shot.alternate === "boolean" && (!shot.alternate || local?.comparison)) ||
        (typeof shot.alternate === "number" && !!local?.comparison?.options[shot.alternate]),
      error + " comparison",
    );
    check(
      Number.isFinite(shot.offset ?? 0) && Math.abs(shot.offset ?? 0) <= 0.5,
      error + " offset",
    );
    check(shot.caption === undefined || typeof shot.caption === "string", error + " caption");
    check(
      shot.from === undefined
        ? shot.to === undefined
        : validPose(shot.from) && (shot.to === undefined || validPose(shot.to)),
      error + " camera",
    );
    const start = frames;
    frames += count;
    const segment =
      shot.travel === "spline"
        ? {
            from: cameraKey(shot.from!, times[0]),
            to: cameraKey(shot.to!, times[1]),
            span: count - 1,
          }
        : undefined;
    return { shot, view, start, count, times, moon, segment, index };
  });
  // A shared key is the first frame of the next shot. Never emit it twice.
  const joins = shots.map(({ segment, view }, i) => {
    const next = shots[i + 1];
    if (
      !segment ||
      !next?.segment ||
      next.view !== view ||
      !segment.to.every((v, j) => v === next.segment!.from[j])
    )
      return false;
    segment.span++;
    return true;
  });
  return {
    event,
    frames,
    sample(index: number) {
      check(Number.isInteger(index) && index >= 0 && index < frames, "Invalid frame");
      const {
        shot,
        view,
        start,
        count,
        times,
        moon,
        segment,
        index: n,
      } = shots.find((s) => index < s.start + s.count)!;
      const u = (index - start) / Math.max(count - 1, 1);
      const move =
        segment &&
        spline(
          segment,
          joins[n - 1] ? shots[n - 1].segment : undefined,
          joins[n] ? shots[n + 1].segment : undefined,
          (index - start) / segment.span,
        );
      return {
        view,
        alternate: shot.alternate ?? false,
        timeMs: move?.timeMs ?? mix(times[0], times[1], u),
        seconds: index / fps,
        moon,
        times,
        pose:
          move?.pose ??
          (shot.from &&
            interpolate(
              shot.from,
              shot.to ?? shot.from,
              shot.travel === "linear" ? u : u * u * (3 - 2 * u),
              shot.travel === "log",
            )),
        caption: shot.caption,
        credit: movie.credit,
        offset: shot.offset ?? 0,
        opacity: Math.min(
          1,
          start === 0 ? 1 : (index - start + 1) / (fps * 0.18),
          (start + count - index) / (fps * 0.18),
        ),
      };
    },
  };
}
