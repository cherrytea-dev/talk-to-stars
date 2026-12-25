import { findEventReplay } from "../features/replay/eventReplay";

type Point = [number, number, number];
type Pose = { eye: Point; target: Point; fov: number; roll?: number };
type Shot = {
  duration: number;
  eventTime: [number, number];
  view?: string;
  alternate?: boolean;
  from?: Pose;
  to?: Pose;
  caption?: string;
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
    Number.isFinite(p.roll ?? 0) &&
    Number.isFinite(p.fov) &&
    p.fov >= 10 &&
    p.fov <= 110
  );
}
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
function interpolate(a: Pose, b: Pose, u: number) {
  const vector = (start: Point, end: Point) =>
    start.map((value, i) => mix(value, end[i], u)) as Point;
  const eye = vector(a.eye, b.eye);
  const target = vector(a.target, b.target);
  check(Math.hypot(...eye.map((x, i) => x - target[i])) > 0.005, "Camera intersects its target");
  return { eye, target, fov: mix(a.fov, b.fov, u), roll: mix(a.roll ?? 0, b.roll ?? 0, u) };
}

// Integer edit boundaries. Event seconds are presentation offsets in the shared replay.
export function compileMovie(input: unknown, fps: number) {
  const movie = input as Movie;
  const event = findEventReplay(movie?.scene);
  check(event, "Unknown local event");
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
    check(
      Array.isArray(shot.eventTime) &&
        shot.eventTime.length === 2 &&
        shot.eventTime.every((t) => Number.isFinite(t) && t >= 0 && t * 1000 <= event.endTimeMs),
      error + " eventTime",
    );
    const view = event.views.indexOf(shot.view ?? event.views[0]);
    check(view >= 0, error + " view");
    check(
      shot.alternate === undefined ||
        (typeof shot.alternate === "boolean" && (!shot.alternate || event.comparison)),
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
    return { shot, view, start, count };
  });
  return {
    event,
    frames,
    sample(index: number) {
      check(Number.isInteger(index) && index >= 0 && index < frames, "Invalid frame");
      const { shot, view, start, count } = shots.find((s) => index < s.start + s.count)!;
      const u = (index - start) / Math.max(count - 1, 1);
      return {
        view,
        alternate: shot.alternate ?? false,
        timeMs: 1000 * mix(shot.eventTime[0], shot.eventTime[1], u),
        pose: shot.from && interpolate(shot.from, shot.to ?? shot.from, u * u * (3 - 2 * u)),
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
