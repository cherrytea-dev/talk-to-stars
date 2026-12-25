import { interpolateMercuryImpactPositions, type MercuryImpactRun } from "./mercuryImpactPhysics";
import { impactEndVelocities } from "./mercuryImpactDebrisFlight";

const EVOLUTION_START = 0.63;
const COOLING_START = 0.46;
export const MERCURY_FILM_DURATION_MS = 38_000;

export const MERCURY_EVOLUTION_PHASES = [
  { label: "Debris flight", value: 0.16, query: "debris" },
  { label: "Cooling", value: 0.59, query: "cooling" },
  { label: "Crust & clouds", value: 0.81, query: "crust" },
  { label: "Compare today", value: 1, query: "present" },
] as const;

export function impactTimeline(run: MercuryImpactRun, progress: number) {
  if (run.metadata.version < 4) return { solver: progress, evolution: 0 };
  return {
    solver: editCollision(run, progress, false),
    evolution: Math.max(0, (progress - EVOLUTION_START) / (1 - EVOLUTION_START)),
  };
}

export function impactTimelineAtSolver(run: MercuryImpactRun, progress: number) {
  return run.metadata.version >= 4 ? editCollision(run, progress, true) : progress;
}

export function impactTimelineAtEvolution(value: number) {
  return EVOLUTION_START + (1 - EVOLUTION_START) * value;
}

function editCollision(run: MercuryImpactRun, value: number, toFilm: boolean) {
  const { timeStartHours, timeEndHours } = run.metadata;
  const atHours = (hours: number) => (hours - timeStartHours) / (timeEndHours - timeStartHours);
  // Hold on the impact, then compress the longer flight of the separated remnants.
  const knots = [
    [0, 0],
    [atHours(0), 0.14],
    [atHours(0.48), 0.37],
    [atHours(3.68), 0.53],
    [1, EVOLUTION_START],
  ];
  const source = toFilm ? 0 : 1;
  const target = 1 - source;
  for (let i = 1; i < knots.length; i++) {
    const a = knots[i - 1];
    const b = knots[i];
    if (value <= b[source]) {
      const t = Math.max(0, (value - a[source]) / (b[source] - a[source]));
      return a[target] + (b[target] - a[target]) * t;
    }
  }
  return knots[knots.length - 1][target];
}

function smooth(value: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function planetEvolutionState(progress: number, venus: boolean) {
  return {
    rounding: smooth(progress, 0.1, 0.35),
    heat: 1 - smooth(progress, 0.05, venus ? 0.65 : 0.5),
    crust: smooth(progress, 0.14, 0.68),
    modernMap: venus ? smooth(progress, 0.45, 0.95) : smooth(progress, 0.42, 0.92),
  };
}

export function impactFilmShot(evolution: number) {
  const kind = evolution >= COOLING_START ? "cooling" : evolution >= 0.045 ? "debris" : "solver";
  const firstFade = Math.max(1 - smooth(evolution, 0, 0.035), smooth(evolution, 0.055, 0.09));
  const secondFade = Math.max(1 - smooth(evolution, 0.39, 0.45), smooth(evolution, 0.47, 0.53));
  const flight = Math.min(1, Math.max(0, evolution / COOLING_START));
  return {
    kind,
    opacity: firstFade * secondFade,
    debris: Math.min(1, Math.max(0, (evolution - 0.09) / (0.445 - 0.09))) ** 2,
    // Continue immediately from the last SPH frame and ease into the cooling clock.
    continuousDebris: flight * (0.25 + flight ** 2 * (3.25 - 2.5 * flight)),
    cooling: Math.min(1, Math.max(0, (evolution - COOLING_START) / (1 - COOLING_START))),
    observations: smooth(evolution, 0.92, 0.995),
  } as const;
}

export function remnantVolumeMorph(positions: Float32Array, targetRadius: number) {
  // Each triangle vertex moves linearly. Its signed tetrahedron volume is cubic,
  // so four samples give the full volume curve without scanning the mesh per frame.
  const volume = [0, 0, 0, 0];
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.subarray(i, i + 9);
    const original =
      (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
    if (original === 0) continue;
    const da = targetRadius / Math.hypot(ax, ay, az) - 1;
    const db = targetRadius / Math.hypot(bx, by, bz) - 1;
    const dc = targetRadius / Math.hypot(cx, cy, cz) - 1;
    for (let k = 0; k < 4; k++) {
      const t = k / 3;
      volume[k] += original * (1 + t * da) * (1 + t * db) * (1 + t * dc);
    }
  }
  const [v0, v1, v2, v3] = volume;
  const sphereRadius = Math.cbrt((Math.abs(v0) * 0.75) / Math.PI);
  return {
    sphereRadius,
    scaleAt(rounding: number) {
      const t = rounding * 3;
      const first = v1 - v0;
      const second = v2 - 2 * v1 + v0;
      const third = v3 - 3 * v2 + 3 * v1 - v0;
      const morphed =
        v0 + t * first + (t * (t - 1) * second) / 2 + (t * (t - 1) * (t - 2) * third) / 6;
      return Math.abs(morphed) > 1e-10 ? Math.cbrt(Math.abs(v0 / morphed)) : 1;
    },
  };
}

export function impactEvolutionSeeds(run: MercuryImpactRun) {
  const { masses, fate, material } = run;
  if (!masses) throw new Error("Missing particle masses for remnant geometry");
  const positions = new Float32Array(masses.length * 3);
  const heat = new Float32Array(masses.length);
  interpolateMercuryImpactPositions(run, 1, positions, heat);
  const velocities = impactEndVelocities(run);

  return ([0, 1] as const).map((body) => {
    const indices = Array.from(fate.keys()).filter((index) => fate[index] === body);
    const center = [0, 0, 0];
    let mass = 0;
    let warmth = 0;
    for (const index of indices) {
      const weight = masses[index];
      mass += weight;
      warmth += weight * heat[index];
      for (let axis = 0; axis < 3; axis++) center[axis] += weight * positions[3 * index + axis];
    }
    if (mass > 0) for (let axis = 0; axis < 3; axis++) center[axis] /= mass;
    const localPositions = new Float32Array(indices.length * 3);
    const localVelocities = new Float64Array(indices.length * 3);
    indices.forEach((index, i) => {
      for (let axis = 0; axis < 3; axis++) {
        localPositions[3 * i + axis] = positions[3 * index + axis] - center[axis];
        localVelocities[3 * i + axis] = velocities[3 * index + axis];
      }
    });
    return {
      mass,
      center,
      warmth: mass > 0 ? warmth / mass : 0,
      positions: localPositions,
      velocities: localVelocities,
      heat: Float32Array.from(indices, (index) => heat[index]),
      material: Uint8Array.from(indices, (index) => material[index]),
      masses: Float32Array.from(indices, (index) => masses[index]),
    };
  });
}
